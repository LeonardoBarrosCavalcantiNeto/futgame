import { Aleatorio } from "../core/aleatorio";
import {
  criarCalendarioDaTemporada,
  montarPartidasDaTemporada,
  type CalendarioTemporada,
} from "../core/calendario/calendario-temporada";
import { clubesNaSemifinal, quantidadeDeRodadas } from "../core/competicoes/eliminatorias";
import { gerarRodadasDeGrupos, sortearGrupos } from "../core/competicoes/grupos";
import { gerarRodadas, type Rodada } from "../core/competicoes/round-robin";
import { parearRodadaSuica } from "../core/competicoes/suico";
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
/**
 * Calendário por tipo (9.41): ligas de abril aos domingos (padrão histórico);
 * estaduais de fevereiro às quartas-feiras — os campeonatos estaduais reais
 * correm no início do ano, e as quartas não colidem com os domingos da liga
 * (o treinador nunca joga duas partidas no mesmo dia).
 */
export function criarCalendarioDaCompeticao(
  competicao: Competicao,
  ano: number,
  quantidadeDeRodadas: number,
): CalendarioTemporada {
  return criarCalendarioDaTemporada(ano, quantidadeDeRodadas, {
    // Modelo do país (9.48): europeia muda início/fim/janelas; o estadual
    // mantém fevereiro/quartas por cima (nenhum pack europeu tem estadual).
    modelo: competicao.modelo ?? "ano-civil",
    rodadasNoMeioDaSemana: competicao.rodadasMeioSemana ?? 0,
    ...(competicao.tipo === "ESTADUAL" ? { mesDaPrimeiraRodada: 2, diaDaSemana: 3 } : {}),
  });
}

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
  rodadas?: number;
  diretos?: number;
  grupos?: { id: string; nome: string }[];
}

/** Etapas declaradas no pack (`etapas_json`); [] sem JSON ou com JSON inválido. */
function etapasDoPack(competicao: Competicao): EtapaDoPack[] {
  if (!competicao.etapasJson) return [];
  try {
    const etapas = JSON.parse(competicao.etapasJson) as EtapaDoPack[];
    return [...etapas].sort((a, b) => a.sequencia - b.sequencia);
  } catch {
    return [];
  }
}

/**
 * Identidade (id do pack + nome) do grupo de índice `i` de uma etapa: a
 * declaração do pack quando existe; senão, Grupo A/B/... gerado.
 */
export function identidadeDoGrupo(
  etapa: EtapaDoPack,
  indice: number,
): { idPack: string; nome: string } {
  const declarado = etapa.grupos?.[indice];
  if (declarado) return { idPack: declarado.id, nome: declarado.nome };
  return {
    idPack: indice < 26 ? String.fromCharCode(97 + indice) : `grupo-${indice + 1}`,
    nome: indice < 26 ? `Grupo ${String.fromCharCode(65 + indice)}` : `Grupo ${indice + 1}`,
  };
}

/**
 * Materializa as etapas do pack (formato 2, guardadas em `etapas_json`) como
 * linhas de `etapas`/`grupos` desta temporada, com ids prefixados pela
 * temporada para não colidirem entre anos. Na etapa de grupos sorteada na
 * abertura (`gruposSorteados`), as linhas de grupo são as do sorteio.
 */
async function materializarEtapas(
  banco: Banco,
  competicao: Competicao,
  temporadaId: number,
  gruposSorteados?: readonly (readonly number[])[] | null,
): Promise<void> {
  const etapas = etapasDoPack(competicao);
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
    const ehEtapaSorteada =
      etapa.tipo === "grupo" && gruposSorteados !== null && gruposSorteados !== undefined;
    const quantidadeDeGrupos = ehEtapaSorteada
      ? gruposSorteados.length
      : (etapa.grupos?.length ?? 0);
    for (let indice = 0; indice < quantidadeDeGrupos; indice++) {
      const identidade = identidadeDoGrupo(etapa, indice);
      await banco.execute("INSERT INTO grupos (id, etapa_id, nome) VALUES ($1, $2, $3)", [
        `${identidade.idPack}@${temporadaId}`,
        etapaId,
        identidade.nome,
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
 *
 * Na abertura por grupos (8.4), cada clube é registrado com o `grupo_id`
 * sorteado — é a atribuição persistida que a tela lê (nunca reconstituída
 * por seed).
 */
async function registrarParticipacoes(
  banco: Banco,
  temporadaId: number,
  clubes: readonly number[],
  gruposSorteados?: readonly (readonly number[])[] | null,
  etapaRegular?: EtapaDoPack | null,
): Promise<void> {
  const etapas = await banco.select<{ id: string; sequencia: number }[]>(
    "SELECT id, sequencia FROM etapas WHERE temporada_id = $1 ORDER BY sequencia",
    [temporadaId],
  );
  const regular = etapas[0];
  if (!regular) return;
  const participacoes = criarParticipacaoRepositorio(async () => banco);
  const grupoDoClube = new Map<number, string | null>();
  if (gruposSorteados && etapaRegular) {
    gruposSorteados.forEach((grupo, indice) => {
      for (const clubeId of grupo) {
        grupoDoClube.set(
          clubeId,
          `${identidadeDoGrupo(etapaRegular, indice).idPack}@${temporadaId}`,
        );
      }
    });
  }
  for (const clubeId of clubes) {
    await participacoes.registrar(
      clubeId,
      temporadaId,
      regular.id,
      grupoDoClube.get(clubeId) ?? null,
    );
  }
}

/**
 * Backfill de participações de liga para saves antigos formato 2 (8.2B-3):
 * criados antes da 8.3-1, têm etapas materializadas mas zero participações —
 * tudo neles cai no atalho `clubes.competicao_id`. Ao abrir/recarregar a
 * temporada, os clubes do atalho entram na primeira etapa (a fase regular),
 * pelo mesmo `registrar` idempotente da abertura — reabrir não duplica e, com
 * participações, vira no-op. Formato 1 (temporada sem etapas) segue no
 * fallback do atalho — participação nunca é forçada lá. O grupo fica null:
 * save antigo não tem atribuição persistida (a tela tem fallback legado) e a
 * seed da abertura original não é reconstrutível. Temporadas passadas do save
 * antigo ficam sem participação — a divisão delas não é reconstrutível pelo
 * atalho (a virada antiga o sobrescrevia); histórico pré-backfill = null.
 */
export async function repararParticipacoesDeLiga(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporada: Temporada,
): Promise<void> {
  const banco = await repositorios.obterBanco();
  const etapas = await banco.select<{ id: string }[]>(
    "SELECT id FROM etapas WHERE temporada_id = $1 ORDER BY sequencia LIMIT 1",
    [temporada.id],
  );
  const regular = etapas[0];
  if (!regular) return; // Formato 1 (sem etapas): fallback do atalho segue.
  const existentes = await banco.select<{ total: number }[]>(
    "SELECT COUNT(*) AS total FROM participacoes WHERE temporada_id = $1",
    [temporada.id],
  );
  if ((existentes[0]?.total ?? 0) > 0) return; // Já tem participações: nada a fazer.
  const clubes = await repositorios.competicoes.listarIdsDosClubes(competicao.id);
  for (const clubeId of clubes) {
    await repositorios.participacoes.registrar(clubeId, temporada.id, regular.id);
  }
}

export interface ConfiguracaoDePlayoffs {
  etapa: EtapaDoPack;
  /** Como a fase regular classifica: tabela única (liga) ou por grupos (8.4-3). */
  faseRegular: "liga" | "grupo";
  /** Rodadas da fase regular (1..rodadasRegular); a eliminatória vem depois. */
  rodadasRegular: number;
  /** Clubes que disputam a eliminatória (quantidadeParticipantes da etapa). */
  participantes: number;
  /** Fases eliminatórias até a final (com byes, se não for potência de dois). */
  totalDeFases: number;
  /**
   * Pernas por confronto na eliminatória (8.4-5): 1 = jogo único em todas as
   * fases; 2 = ida e volta em todas (final inclusa) — cada perna ocupa uma
   * rodada própria do calendário, com mando invertido na volta.
   */
  partidasPorConfronto: number;
  /** Rodadas eliminatórias no calendário: totalDeFases × pernas. */
  rodadasEliminatorias: number;
  /**
   * Play-in (8.4-7): primeiros colocados que vão direto à chave. Os demais
   * classificados disputam o play-in em jogo único (rodada própria antes da
   * chave, mando da melhor semente), cujos vencedores entram como últimas
   * sementes. Sem declaração, todos vão direto (`diretos = participantes`).
   */
  diretos: number;
  /** Clubes no play-in: o dobro das vagas restantes (0 sem play-in). */
  quantidadePlayIn: number;
  /** Rodadas do play-in no calendário (0 ou 1 — sempre jogo único). */
  rodadasDoPlayIn: number;
  /** Só na fase de grupos: grupos declarados e classificados por grupo. */
  quantidadeGrupos: number;
  classificadosPorGrupo: number;
}

/**
 * Etapa eliminatória pós-liga declarada no pack (playoffs de liga em 8.4-2;
 * mata-mata pós-grupos em 8.4-3), ou null quando a competição não tem
 * eliminatória. Fase regular de liga classifica pelo topo da tabela; a de
 * grupos, pelos primeiros de cada grupo. As pernas da eliminatória são
 * uniformes pela etapa (8.4-5): 1 = jogo único, 2 = ida e volta em todas as
 * fases (final inclusa), cada perna em rodada própria; qualquer outro valor
 * é erro explícito, nunca degradação silenciosa.
 */
export function configuracaoDePlayoffs(
  competicao: Competicao,
  quantidadeDeClubes: number,
): ConfiguracaoDePlayoffs | null {
  const etapas = etapasDoPack(competicao);
  const etapa = etapas.find((e) => e.tipo === "playoff" || e.tipo === "mata-mata");
  if (!etapa) return null;
  if (![1, 2].includes(etapa.partidasPorConfronto)) {
    throw new Error(
      `Os playoffs de ${competicao.nome} precisam de 1 ou 2 partidas por confronto (recebeu ${etapa.partidasPorConfronto}).`,
    );
  }
  if (etapa.quantidadeParticipantes < 2 || etapa.quantidadeParticipantes > quantidadeDeClubes) {
    throw new Error(
      `Os playoffs de ${competicao.nome} precisam de 2 a ${quantidadeDeClubes} participantes (a etapa declara ${etapa.quantidadeParticipantes}).`,
    );
  }
  const diretos = etapa.diretos ?? etapa.quantidadeParticipantes;
  if (diretos < 0 || diretos > etapa.quantidadeParticipantes) {
    throw new Error(
      `Os diretos dos playoffs de ${competicao.nome} precisam estar entre 0 e ${etapa.quantidadeParticipantes} (recebeu ${diretos}).`,
    );
  }
  const quantidadePlayIn = 2 * (etapa.quantidadeParticipantes - diretos);
  if (diretos + quantidadePlayIn > quantidadeDeClubes) {
    throw new Error(
      `Diretos + play-in de ${competicao.nome} ultrapassam a classificação (${diretos} + ${quantidadePlayIn} > ${quantidadeDeClubes} clubes).`,
    );
  }
  const rodadasDoPlayIn = quantidadePlayIn > 0 ? 1 : 0;
  const regular = etapas[0];
  if (regular?.tipo === "grupo") {
    if (quantidadePlayIn > 0) {
      throw new Error(
        `O play-in após a fase de grupos de ${competicao.nome} ainda não está ligado (diretos do play-in só na liga única).`,
      );
    }
    const quantidadeGrupos = regular.grupos?.length ?? 0;
    if (quantidadeGrupos < 2) {
      throw new Error(
        `A competição ${competicao.nome} é de grupos, mas não declara grupos na etapa "${regular.nome}".`,
      );
    }
    if (etapa.quantidadeParticipantes % quantidadeGrupos !== 0) {
      throw new Error(
        `Os classificados de ${competicao.nome} precisam ser múltiplos dos ${quantidadeGrupos} grupos (a etapa declara ${etapa.quantidadeParticipantes}).`,
      );
    }
    const classificadosPorGrupo = etapa.quantidadeParticipantes / quantidadeGrupos;
    const menorGrupo = Math.floor(quantidadeDeClubes / quantidadeGrupos);
    if (classificadosPorGrupo > menorGrupo) {
      throw new Error(
        `Os classificados por grupo de ${competicao.nome} (${classificadosPorGrupo}) ultrapassam o menor grupo (${menorGrupo} clubes).`,
      );
    }
    // Rodadas sincronizadas: manda o maior grupo (distribuição difere em ≤1).
    const maiorGrupo = Math.ceil(quantidadeDeClubes / quantidadeGrupos);
    const turno = maiorGrupo % 2 === 0 ? maiorGrupo - 1 : maiorGrupo;
    const totalDeFases = quantidadeDeRodadas(etapa.quantidadeParticipantes);
    return {
      etapa,
      faseRegular: "grupo",
      rodadasRegular: turno * regular.partidasPorConfronto,
      participantes: etapa.quantidadeParticipantes,
      totalDeFases,
      partidasPorConfronto: etapa.partidasPorConfronto,
      rodadasEliminatorias: totalDeFases * etapa.partidasPorConfronto,
      diretos,
      quantidadePlayIn,
      rodadasDoPlayIn,
      quantidadeGrupos,
      classificadosPorGrupo,
    };
  }
  const turnos =
    regular?.tipo === "liga" ? regular.partidasPorConfronto : turnosDoFormato(competicao.formatoId);
  const turno = quantidadeDeClubes % 2 === 0 ? quantidadeDeClubes - 1 : quantidadeDeClubes;
  const totalDeFases = quantidadeDeRodadas(etapa.quantidadeParticipantes);
  return {
    etapa,
    faseRegular: "liga",
    rodadasRegular: turno * turnos,
    participantes: etapa.quantidadeParticipantes,
    totalDeFases,
    partidasPorConfronto: etapa.partidasPorConfronto,
    rodadasEliminatorias: totalDeFases * etapa.partidasPorConfronto + rodadasDoPlayIn,
    diretos,
    quantidadePlayIn,
    rodadasDoPlayIn,
    quantidadeGrupos: 0,
    classificadosPorGrupo: 0,
  };
}

export interface ConfiguracaoDoSuico {
  etapa: EtapaDoPack;
  /** Rodadas pareadas progressivamente (a abertura agenda só a primeira). */
  rodadas: number;
}

/**
 * Etapa suíça declarada na primeira etapa (8.4-4), ou null quando a
 * competição não é suíça. Exige clubes pares inscritos = participantes
 * declarados, jogo único e rodadas sem repetir adversário — tudo erro
 * explícito, nunca degradação para round-robin.
 */
export function configuracaoDoSuico(
  competicao: Competicao,
  quantidadeDeClubes: number,
): ConfiguracaoDoSuico | null {
  const etapas = etapasDoPack(competicao);
  const etapa = etapas[0];
  if (etapa?.tipo !== "suico") return null;
  if (etapas.length > 1) {
    throw new Error(
      `A competição ${competicao.nome} declara a etapa "${etapas[1]!.nome}" após a fase suíça, mas eliminatória após a fase única ainda não está ligada.`,
    );
  }
  if (quantidadeDeClubes % 2 !== 0) {
    throw new Error(
      `O sistema suíço de ${competicao.nome} precisa de número par de clubes (recebeu ${quantidadeDeClubes}).`,
    );
  }
  if (etapa.quantidadeParticipantes !== quantidadeDeClubes) {
    throw new Error(
      `A etapa suíça de ${competicao.nome} declara ${etapa.quantidadeParticipantes} participantes, mas a competição tem ${quantidadeDeClubes} clubes.`,
    );
  }
  if (etapa.partidasPorConfronto !== 1) {
    throw new Error(
      `O sistema suíço de ${competicao.nome} é em jogo único por rodada (recebeu ${etapa.partidasPorConfronto} partidas por confronto).`,
    );
  }
  if (!etapa.rodadas || etapa.rodadas < 1) {
    throw new Error(
      `A etapa suíça de ${competicao.nome} precisa declarar quantas rodadas tem (campo rodadas).`,
    );
  }
  if (etapa.rodadas > quantidadeDeClubes - 1) {
    throw new Error(
      `O sistema suíço de ${competicao.nome} tem no máximo ${quantidadeDeClubes - 1} rodadas sem repetir adversário (declara ${etapa.rodadas}).`,
    );
  }
  return { etapa, rodadas: etapa.rodadas };
}

export interface ConfiguracaoDaFaseDeLiga {
  etapa: EtapaDoPack;
  /** Rodadas da fase de liga única (calendário parcial de adversários). */
  rodadas: number;
}

/**
 * Fase de liga única declarada na primeira etapa (8.4-6): etapa `liga` com
 * `rodadas` declaradas — cada clube enfrenta só uma parte dos adversários
 * (confrontos sorteados na abertura), numa tabela comum. Exige participantes
 * declarados = clubes inscritos e rodadas sem repetir adversário — tudo erro
 * explícito, nunca degradação para todos-contra-todos.
 */
export function configuracaoDaFaseDeLiga(
  competicao: Competicao,
  quantidadeDeClubes: number,
): ConfiguracaoDaFaseDeLiga | null {
  const etapas = etapasDoPack(competicao);
  const etapa = etapas[0];
  if (etapa?.tipo !== "liga") return null;
  if (etapas.length > 1) {
    throw new Error(
      `A competição ${competicao.nome} declara a etapa "${etapas[1]!.nome}" após a fase de liga, mas eliminatória após a fase única ainda não está ligada.`,
    );
  }
  if (etapa.quantidadeParticipantes !== quantidadeDeClubes) {
    throw new Error(
      `A fase de liga de ${competicao.nome} declara ${etapa.quantidadeParticipantes} participantes, mas a competição tem ${quantidadeDeClubes} clubes.`,
    );
  }
  if (!etapa.rodadas || etapa.rodadas < 1) {
    throw new Error(
      `A fase de liga de ${competicao.nome} precisa declarar quantas rodadas tem (campo rodadas).`,
    );
  }
  const maxRodadas = quantidadeDeClubes % 2 === 0 ? quantidadeDeClubes - 1 : quantidadeDeClubes;
  if (etapa.rodadas > maxRodadas) {
    throw new Error(
      `A fase de liga de ${competicao.nome} tem no máximo ${maxRodadas} rodadas sem repetir adversário (declara ${etapa.rodadas}).`,
    );
  }
  return { etapa, rodadas: etapa.rodadas };
}

export interface ConfiguracaoDaSegundaFaseDeGrupos {
  etapa1: EtapaDoPack;
  etapa2: EtapaDoPack;
  /** Rodadas da primeira fase de grupos (sincronizadas pelo maior grupo). */
  rodadas1: number;
  /** Rodadas da segunda fase de grupos. */
  rodadas2: number;
  /** Melhores de cada grupo da fase 1 que disputam a segunda fase. */
  classificadosPorGrupo: number;
  quantidadeDeGrupos: number;
}

/**
 * Duas fases de grupos declaradas (8.8-2, modelo 2028 da Série C): a primeira
 * etapa `grupo` classifica os melhores de cada grupo para uma segunda etapa
 * também de grupos (quadrangulares), um grupo novo por grupo da primeira
 * fase. Sem segunda etapa de grupos, devolve null (grupos puro ou
 * grupos+mata-mata seguem seus caminhos). Combinação inválida é erro
 * explícito — nunca degradação para tabela única.
 */
export function configuracaoDaSegundaFaseDeGrupos(
  competicao: Competicao,
  quantidadeDeClubes: number,
): ConfiguracaoDaSegundaFaseDeGrupos | null {
  const etapas = etapasDoPack(competicao);
  const etapa1 = etapas[0];
  const etapa2 = etapas[1];
  if (etapa1?.tipo !== "grupo" || etapa2?.tipo !== "grupo") return null;
  const quantidadeDeGrupos = etapa1.grupos?.length ?? 0;
  if (quantidadeDeGrupos < 2) {
    throw new Error(
      `A competição ${competicao.nome} é de grupos, mas não declara grupos na etapa "${etapa1.nome}".`,
    );
  }
  if (
    ![1, 2].includes(etapa1.partidasPorConfronto) ||
    ![1, 2].includes(etapa2.partidasPorConfronto)
  ) {
    throw new Error(
      `As etapas de grupos de ${competicao.nome} precisam de 1 ou 2 partidas por confronto.`,
    );
  }
  const grupos2 = etapa2.grupos?.length ?? 0;
  if (grupos2 !== quantidadeDeGrupos) {
    throw new Error(
      `A segunda fase de ${competicao.nome} precisa de um grupo por grupo da primeira fase (${quantidadeDeGrupos} declarados na primeira, ${grupos2} na segunda).`,
    );
  }
  const classificadosPorGrupo = etapa2.quantidadeParticipantes / quantidadeDeGrupos;
  const menorGrupo = Math.floor(quantidadeDeClubes / quantidadeDeGrupos);
  if (
    !Number.isInteger(classificadosPorGrupo) ||
    classificadosPorGrupo < 1 ||
    classificadosPorGrupo > menorGrupo
  ) {
    throw new Error(
      `Os classificados por grupo de ${competicao.nome} precisam dividir os ${etapa2.quantidadeParticipantes} participantes da segunda fase pelos ${quantidadeDeGrupos} grupos e caber no menor grupo (${menorGrupo}).`,
    );
  }
  const rodadasDe = (clubesPorGrupo: number, partidasPorConfronto: number): number => {
    const turno = clubesPorGrupo % 2 === 0 ? clubesPorGrupo - 1 : clubesPorGrupo;
    return turno * partidasPorConfronto;
  };
  return {
    etapa1,
    etapa2,
    rodadas1: rodadasDe(
      Math.ceil(quantidadeDeClubes / quantidadeDeGrupos),
      etapa1.partidasPorConfronto,
    ),
    rodadas2: rodadasDe(
      Math.ceil(etapa2.quantidadeParticipantes / grupos2),
      etapa2.partidasPorConfronto,
    ),
    classificadosPorGrupo,
    quantidadeDeGrupos,
  };
}

export interface ConfiguracaoDoPlayoffDeVagas {
  etapa: EtapaDoPack;
  /** Vagas de acesso decididas no playoff (metade dos participantes dele). */
  vagas: number;
  participantes: number;
  /** Formato dos confrontos do playoff (pelas pernas da etapa). */
  formato: "jogo-unico" | "ida-volta";
  /** Rodadas do playoff no calendário (as pernas, uma rodada cada). */
  rodadas: number;
  /** Primeira rodada do playoff: logo após a final do mata-mata. */
  rodadaBase: number;
}

/**
 * Playoff de vagas após o mata-mata (8.8-3, Série D): etapa `playoff`
 * declarada DEPOIS da etapa de mata-mata/playoffs — os perdedores das
 * quartas decidem vagas de acesso (semifinalistas já sobem). Sem etapa
 * seguinte desse tipo, null. Exige chave com semifinalistas definidos —
 * combinação inválida é erro explícito.
 */
export function configuracaoDoPlayoffDeVagas(
  competicao: Competicao,
  quantidadeDeClubes: number,
): ConfiguracaoDoPlayoffDeVagas | null {
  const mata = configuracaoDePlayoffs(competicao, quantidadeDeClubes);
  if (!mata) return null;
  const etapas = etapasDoPack(competicao);
  const indiceMata = etapas.findIndex((e) => e.tipo === "playoff" || e.tipo === "mata-mata");
  const etapa = etapas[indiceMata + 1];
  if (etapa?.tipo !== "playoff") return null;
  if (etapa.quantidadeParticipantes < 2 || etapa.quantidadeParticipantes % 2 !== 0) {
    throw new Error(
      `O playoff de vagas de ${competicao.nome} precisa de número par de participantes (≥ 2).`,
    );
  }
  if (![1, 2].includes(etapa.partidasPorConfronto)) {
    throw new Error(
      `O playoff de vagas de ${competicao.nome} precisa de 1 ou 2 partidas por confronto (recebeu ${etapa.partidasPorConfronto}).`,
    );
  }
  const semifinalistas = clubesNaSemifinal(mata.participantes);
  if (!Number.isInteger(semifinalistas) || semifinalistas < 2) {
    throw new Error(
      `O playoff de vagas de ${competicao.nome} exige um mata-mata com semifinalistas definidos.`,
    );
  }
  return {
    etapa,
    vagas: etapa.quantidadeParticipantes / 2,
    participantes: etapa.quantidadeParticipantes,
    formato: etapa.partidasPorConfronto === 2 ? "ida-volta" : "jogo-unico",
    rodadas: etapa.partidasPorConfronto,
    rodadaBase: mata.rodadasRegular + mata.rodadasEliminatorias,
  };
}

/**
 * Total de rodadas declaradas (regular + fases dos playoffs; rodadas do
 * suíço) quando a competição as declara; null nos demais formatos (aí vale a
 * conta por partidas persistidas dos caminhos existentes).
 */
export function totalRodadasDeclaradas(
  competicao: Competicao,
  quantidadeDeClubes: number,
): number | null {
  const suico = configuracaoDoSuico(competicao, quantidadeDeClubes);
  if (suico) return suico.rodadas;
  const segundaFase = configuracaoDaSegundaFaseDeGrupos(competicao, quantidadeDeClubes);
  if (segundaFase) return segundaFase.rodadas1 + segundaFase.rodadas2;
  const config = configuracaoDePlayoffs(competicao, quantidadeDeClubes);
  if (!config) return null;
  const vagas = configuracaoDoPlayoffDeVagas(competicao, quantidadeDeClubes);
  return config.rodadasRegular + config.rodadasEliminatorias + (vagas?.rodadas ?? 0);
}

/**
 * Grupos fixos declarados no pack (9.6): cada clube cai no grupo declarado,
 * na ordem em que a etapa declara os grupos — sem aleatoriedade. Erro
 * explícito se sobrar declaração inválida (o schema do pack já recusa; a
 * defesa aqui é da fronteira da abertura). Grupos com menos de 2 clubes caem
 * na mesma régua do sorteio (chamador valida).
 */
function atribuirGruposFixos(
  clubes: readonly number[],
  declarados: readonly { id: string; nome: string }[],
  gruposFixos: ReadonlyMap<number, string>,
  nomeDaCompeticao: string,
): number[][] {
  const indiceDoGrupo = new Map(declarados.map((grupo, indice) => [grupo.id, indice]));
  const grupos = declarados.map(() => [] as number[]);
  for (const clubeId of clubes) {
    const indice = indiceDoGrupo.get(gruposFixos.get(clubeId) ?? "");
    if (indice === undefined) {
      throw new Error(
        `A competição ${nomeDaCompeticao} tem clube com grupo fixo fora dos grupos da etapa.`,
      );
    }
    grupos[indice]!.push(clubeId);
  }
  return grupos;
}

/**
 * Plano de rodadas da liga conforme o formato (8.4): a primeira etapa declarada
 * decide — `grupo` sorteia os clubes nos grupos declarados e gera só
 * confrontos intra-grupo (rodadas sincronizadas do motor de grupos); qualquer
 * outra etapa (ou nenhuma) segue no round-robin global atual. Formato de
 * grupos sem grupos declarados é erro explícito, nunca degradação silenciosa
 * para tabela única.
 */
function planoDeRodadas(
  competicao: Competicao,
  clubes: readonly number[],
  seed: number,
  /** Grupo fixo por clube declarado no pack (9.6); null/ausente = sorteio. */
  gruposFixos?: ReadonlyMap<number, string> | null,
): {
  rodadas: Rodada[];
  gruposSorteados: (readonly number[])[] | null;
  etapaRegular: EtapaDoPack | null;
  /** Rodadas do calendário: regulares + fases dos playoffs, quando declarados. */
  rodadasTotais: number;
} {
  const etapas = etapasDoPack(competicao);
  const etapaRegular = etapas[0] ?? null;
  if (etapaRegular?.tipo !== "grupo") {
    // Suíço (8.4-4): pareamento depende dos resultados — a abertura agenda só
    // a rodada 1 (ordem embaralhada pela seed); as demais são geradas
    // progressivamente (servico-suico-liga). Calendário tem todas as rodadas.
    const suico = configuracaoDoSuico(competicao, clubes.length);
    if (suico) {
      const ordemSuica = embaralhar(clubes, new Aleatorio(seed + competicao.id));
      return {
        rodadas: [parearRodadaSuica(ordemSuica, new Set())],
        gruposSorteados: null,
        etapaRegular,
        rodadasTotais: suico.rodadas,
      };
    }
    // Playoffs (8.4-2): o calendário reserva as rodadas eliminatórias, mas a
    // chave só é gerada quando a fase regular acaba (servico-playoffs-liga) —
    // os participantes dependem da classificação final.
    const playoffs = configuracaoDePlayoffs(competicao, clubes.length);
    const ordem = embaralhar(clubes, new Aleatorio(seed + competicao.id));
    const turnos =
      etapaRegular?.tipo === "liga"
        ? etapaRegular.partidasPorConfronto
        : turnosDoFormato(competicao.formatoId);
    const rodadas = gerarRodadas(ordem, turnos);
    return {
      rodadas,
      gruposSorteados: null,
      etapaRegular,
      rodadasTotais: playoffs
        ? playoffs.rodadasRegular + playoffs.rodadasEliminatorias
        : rodadas.length,
    };
  }

  const declarados = etapaRegular.grupos ?? [];
  if (declarados.length < 2) {
    throw new Error(
      `A competição ${competicao.nome} é de grupos, mas não declara grupos na etapa "${etapaRegular.nome}".`,
    );
  }
  if (![1, 2].includes(etapaRegular.partidasPorConfronto)) {
    throw new Error(
      `A etapa de grupos de ${competicao.nome} precisa de 1 ou 2 partidas por confronto (recebeu ${etapaRegular.partidasPorConfronto}).`,
    );
  }
  // Mata-mata pós-grupos (8.4-3) ou segunda fase de grupos (8.8-2): valida a
  // combinação já na abertura; as rodadas seguintes são reservadas no
  // calendário e geradas progressivamente depois da fase de grupos.
  const eliminatoria = configuracaoDePlayoffs(competicao, clubes.length);
  const segundaFase = configuracaoDaSegundaFaseDeGrupos(competicao, clubes.length);
  const playoffVagas = configuracaoDoPlayoffDeVagas(competicao, clubes.length);
  const gruposSorteados =
    gruposFixos !== null &&
    gruposFixos !== undefined &&
    clubes.length > 0 &&
    clubes.every((clubeId) => gruposFixos.has(clubeId))
      ? atribuirGruposFixos(clubes, declarados, gruposFixos, competicao.nome)
      : sortearGrupos(clubes, declarados.length, seed + competicao.id);
  if (gruposSorteados.some((grupo) => grupo.length < 2)) {
    throw new Error(
      `A competição ${competicao.nome} tem clubes demais para ${declarados.length} grupos de ao menos 2.`,
    );
  }
  const rodadas = gerarRodadasDeGrupos(gruposSorteados, etapaRegular.partidasPorConfronto);
  return {
    rodadas,
    gruposSorteados,
    etapaRegular,
    rodadasTotais: eliminatoria
      ? rodadas.length + eliminatoria.rodadasEliminatorias + (playoffVagas?.rodadas ?? 0)
      : segundaFase
        ? rodadas.length + segundaFase.rodadas2
        : rodadas.length,
  };
}

/**
 * Cria a temporada de cada liga do banco: ordem dos clubes sorteada pela seed, rodadas
 * conforme o formato da competição (turno único, turno e returno ou fase de grupos),
 * datas do calendário e as partidas agendadas. Recusa tudo se alguma temporada do ano já existe.
 */
export async function iniciarTemporada(
  repositorios: RepositoriosDaTemporada,
  ano: number,
  seed: number,
  opcoes?: {
    clubesPorCompeticao?: ReadonlyMap<number, readonly number[]>;
    /** Só estas competições (9.49): abertura/virada por país em save misto. */
    apenasCompeticaoIds?: ReadonlySet<number>;
  },
): Promise<TemporadaIniciada[]> {
  const { competicoes, temporadas, partidas } = repositorios;

  // Estaduais (9.27) abrem como campeonato anual junto das ligas (rodadas por
  // formato/etapas do pack); a escada de acesso segue só entre LIGA.
  const ligas = (await competicoes.listar()).filter(
    (competicao) =>
      (competicao.tipo === "LIGA" || competicao.tipo === "ESTADUAL") &&
      (!opcoes?.apenasCompeticaoIds || opcoes.apenasCompeticaoIds.has(competicao.id)),
  );
  if (ligas.length === 0) throw new Error("Não há ligas para iniciar a temporada.");

  for (const liga of ligas) {
    if (await temporadas.buscar(liga.id, ano)) {
      throw new Error(`A temporada ${ano} de ${liga.nome} já foi iniciada.`);
    }
  }

  const iniciadas: TemporadaIniciada[] = [];
  for (const competicao of ligas) {
    // Virada (8.2B-2) passa os clubes por competição já movimentados — as
    // participações novas nascem deles, sem UPDATE no atalho; sem override
    // (criação de carreira), vale o elenco importado do pack. Para o
    // estadual (9.40), o atalho resolve pela inscrição `clubes.estadual`.
    const clubes =
      opcoes?.clubesPorCompeticao?.get(competicao.id) ??
      (await competicoes.listarIdsDosClubes(competicao.id));
    // Grupos fixos (9.6): na criação (sem override da virada), os declarados
    // no pack vencem quando TODOS os clubes da competição têm grupo; na
    // virada a composição mudou (acessos/rebaixados), então vale o sorteio.
    let gruposFixos: ReadonlyMap<number, string> | null = null;
    if (!opcoes?.clubesPorCompeticao?.has(competicao.id)) {
      const linhas = await (
        await repositorios.obterBanco()
      ).select<{ id: number; grupo_fixo: string | null }[]>(
        "SELECT id, grupo_fixo FROM clubes WHERE competicao_id = $1 AND grupo_fixo IS NOT NULL",
        [competicao.id],
      );
      if (clubes.length > 0 && linhas.length === clubes.length) {
        gruposFixos = new Map(linhas.map((linha) => [linha.id, linha.grupo_fixo!]));
      }
    }
    const plano = planoDeRodadas(competicao, clubes, seed, gruposFixos);
    // Com playoffs o calendário é maior que as rodadas regulares já agendadas:
    // as eliminatórias são geradas progressivamente (servico-playoffs-liga).
    const calendario = criarCalendarioDaCompeticao(competicao, ano, plano.rodadasTotais);

    const temporada = await temporadas.criar(competicao.id, ano);
    await materializarEtapas(
      await repositorios.obterBanco(),
      competicao,
      temporada.id,
      plano.gruposSorteados,
    );
    // Estadual não entra na escada: a vaga dele é a regra própria da virada (9.27).
    if (competicao.tipo === "LIGA") {
      await materializarRegraDeAcesso(await repositorios.obterBanco(), competicao, temporada.id);
    }
    await registrarParticipacoes(
      await repositorios.obterBanco(),
      temporada.id,
      clubes,
      plano.gruposSorteados,
      plano.etapaRegular,
    );
    await partidas.inserirCalendario(
      temporada.id,
      montarPartidasDaTemporada(plano.rodadas, {
        ...calendario,
        datasDasRodadas: calendario.datasDasRodadas.slice(0, plano.rodadas.length),
      }),
    );
    iniciadas.push({ competicao, temporada, calendario });
  }
  return iniciadas;
}
