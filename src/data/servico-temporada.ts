import { Aleatorio } from "../core/aleatorio";
import {
  criarCalendarioDaTemporada,
  montarPartidasDaTemporada,
  type CalendarioTemporada,
} from "../core/calendario/calendario-temporada";
import { gerarRodadas, type Rodada } from "../core/competicoes/round-robin";
import { embaralhar } from "../core/embaralhar";
import type { Competicao } from "../core/modelos/competicao";
import type { Temporada } from "../core/modelos/temporada";
import type { Banco } from "./banco";
import {
  criarCompeticaoRepositorio,
  type CompeticaoRepositorio,
} from "./repositorios/competicao-repositorio";
import {
  criarPartidaRepositorio,
  type PartidaRepositorio,
} from "./repositorios/partida-repositorio";
import { criarParticipacaoRepositorio } from "./repositorios/participacao-repositorio";
import { criarRegraAcessoRepositorio } from "./repositorios/regra-acesso-repositorio";
import {
  criarTemporadaRepositorio,
  type TemporadaRepositorio,
} from "./repositorios/temporada-repositorio";

export interface RepositoriosDaTemporada {
  competicoes: CompeticaoRepositorio;
  temporadas: TemporadaRepositorio;
  partidas: PartidaRepositorio;
  /** Participações reais da temporada (8.3). */
  participacoes: ReturnType<typeof criarParticipacaoRepositorio>;
  /** Como obter o banco (para serviços que precisam dele diretamente, como a Copa). */
  obterBanco: () => Promise<Banco>;
}

export interface TemporadaIniciada {
  competicao: Competicao;
  temporada: Temporada;
  calendario: CalendarioTemporada;
}

export function criarRepositoriosDaTemporada(
  obterBanco: () => Promise<Banco>,
): RepositoriosDaTemporada {
  return {
    competicoes: criarCompeticaoRepositorio(obterBanco),
    temporadas: criarTemporadaRepositorio(obterBanco),
    partidas: criarPartidaRepositorio(obterBanco),
    participacoes: criarParticipacaoRepositorio(obterBanco),
    obterBanco,
  };
}

/** Turnos do formato da competição (turno único = 1; demais formatos de liga = 2 por ora). */
export function turnosDoFormato(formatoId: string | null | undefined): number {
  return formatoId === "liga-turno-unico" ? 1 : 2;
}

/** Quantidade de rodadas de pontos corridos para `n` clubes num formato (par ou ímpar). */
export function quantidadeDeRodadasDoFormato(
  n: number,
  formatoId: string | null | undefined,
): number {
  const turno = n % 2 === 0 ? n - 1 : n;
  return turno * turnosDoFormato(formatoId);
}

interface EtapaDoPack {
  id: string;
  nome: string;
  tipo: string;
  sequencia: number;
  partidasPorConfronto: number;
  mandoInvertido: boolean;
  quantidadeParticipantes: number;
  pontosVitoria: number;
  pontosEmpate: number;
  pontosDerrota: number;
  grupos?: { id: string; nome: string }[];
}

/**
 * Materializa as etapas do pack (formato 2, guardadas em `etapas_json`) como
 * linhas de `etapas`/`grupos` desta temporada, com ids prefixados pela
 * temporada para não colidirem entre anos.
 */
async function materializarEtapas(
  banco: Banco,
  competicao: Competicao,
  temporadaId: number,
): Promise<void> {
  if (!competicao.etapasJson) return;
  let etapas: EtapaDoPack[];
  try {
    etapas = JSON.parse(competicao.etapasJson) as EtapaDoPack[];
  } catch {
    return;
  }
  for (const etapa of etapas) {
    const etapaId = `${etapa.id}@${temporadaId}`;
    await banco.execute(
      `INSERT INTO etapas
         (id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, mando_invertido,
          quantidade_participantes, pontos_vitoria, pontos_empate, pontos_derrota)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        etapaId,
        temporadaId,
        etapa.nome,
        etapa.tipo,
        etapa.sequencia,
        etapa.partidasPorConfronto,
        etapa.mandoInvertido ? 1 : 0,
        etapa.quantidadeParticipantes,
        etapa.pontosVitoria,
        etapa.pontosEmpate,
        etapa.pontosDerrota,
      ],
    );
    for (const grupo of etapa.grupos ?? []) {
      await banco.execute("INSERT INTO grupos (id, etapa_id, nome) VALUES ($1, $2, $3)", [
        `${grupo.id}@${temporadaId}`,
        etapaId,
        grupo.nome,
      ]);
    }
  }
}

/**
 * Congela a regra de acesso/rebaixamento da temporada (8.3): a partir do
 * regulamento declarado da competição (`sobem`/`descem` do pack). Competições
 * sem regulamento declarado (formato 1, legado) não materializam regra — o
 * acesso usa as quantidades fixas do caminho legado (fallback documentado).
 */
async function materializarRegraDeAcesso(
  banco: Banco,
  competicao: Competicao,
  temporadaId: number,
): Promise<void> {
  if (competicao.sobem === null && competicao.descem === null) return;
  const regras = criarRegraAcessoRepositorio(async () => banco);
  await regras.materializar({
    temporadaId,
    promovidosDiretos: competicao.sobem ?? 0,
    rebaixadosDiretos: competicao.descem ?? 0,
    participantesPlayoffAcesso: 0,
    participantesPlayoffPermanencia: 0,
  });
}

/**
 * Escreve as participações reais da temporada (8.3): cada clube entra na
 * primeira etapa materializada (a fase regular). Idempotente por PK — reabrir
 * a temporada não duplica. Competições sem etapas (packs formato 1, legado)
 * não registram participação: o vínculo segue sendo `clubes.competicao_id`
 * (fallback documentado até a 8.2B).
 */
async function registrarParticipacoes(
  banco: Banco,
  temporadaId: number,
  clubes: readonly number[],
): Promise<void> {
  const etapas = await banco.select<{ id: string; sequencia: number }[]>(
    "SELECT id, sequencia FROM etapas WHERE temporada_id = $1 ORDER BY sequencia",
    [temporadaId],
  );
  const regular = etapas[0];
  if (!regular) return;
  const participacoes = criarParticipacaoRepositorio(async () => banco);
  for (const clubeId of clubes) {
    await participacoes.registrar(clubeId, temporadaId, regular.id);
  }
}

/**
 * Cria a temporada de cada liga do banco: ordem dos clubes sorteada pela seed, rodadas
 * conforme o formato da competição (turno único ou turno e returno), datas do calendário
 * e as partidas agendadas. Recusa tudo se alguma temporada do ano já existe.
 */
export async function iniciarTemporada(
  repositorios: RepositoriosDaTemporada,
  ano: number,
  seed: number,
): Promise<TemporadaIniciada[]> {
  const { competicoes, temporadas, partidas } = repositorios;

  const ligas = (await competicoes.listar()).filter((competicao) => competicao.tipo === "LIGA");
  if (ligas.length === 0) throw new Error("Não há ligas para iniciar a temporada.");

  for (const liga of ligas) {
    if (await temporadas.buscar(liga.id, ano)) {
      throw new Error(`A temporada ${ano} de ${liga.nome} já foi iniciada.`);
    }
  }

  const iniciadas: TemporadaIniciada[] = [];
  for (const competicao of ligas) {
    const clubes = await competicoes.listarIdsDosClubes(competicao.id);
    const ordem = embaralhar(clubes, new Aleatorio(seed + competicao.id));
    const rodadas: Rodada[] = gerarRodadas(ordem, turnosDoFormato(competicao.formatoId));
    const calendario = criarCalendarioDaTemporada(ano, rodadas.length);

    const temporada = await temporadas.criar(competicao.id, ano);
    await materializarEtapas(await repositorios.obterBanco(), competicao, temporada.id);
    await materializarRegraDeAcesso(await repositorios.obterBanco(), competicao, temporada.id);
    await registrarParticipacoes(await repositorios.obterBanco(), temporada.id, clubes);
    await partidas.inserirCalendario(temporada.id, montarPartidasDaTemporada(rodadas, calendario));
    iniciadas.push({ competicao, temporada, calendario });
  }
  return iniciadas;
}
