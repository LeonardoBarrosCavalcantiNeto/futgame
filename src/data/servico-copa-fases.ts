import { Aleatorio } from "../core/aleatorio";
import { adicionarDias, compararDatas, montarData } from "../core/calendario/datas";
import type { CalendarioTemporada } from "../core/calendario/calendario-temporada";
import type { ModeloDeCalendario } from "../core/calendario/calendario-temporada";
import { datasDaCopa } from "../core/copa/chaveamento";
import { parearRodadaSuica } from "../core/competicoes/suico";
import { gerarRodadas } from "../core/competicoes/round-robin";
import { embaralhar } from "../core/embaralhar";
import type { Competicao } from "../core/modelos/competicao";
import type { Temporada } from "../core/modelos/temporada";
import type { Banco } from "./banco";
import { jogarRodada, type EscalacaoDoClube } from "./servico-rodada";
import { gerarRodadaSeguinteDoSuico } from "./servico-suico-liga";
import {
  configuracaoDaFaseDeLiga,
  configuracaoDoSuico,
  type RepositoriosDaTemporada,
} from "./servico-temporada";

/**
 * Aberturas explícitas das copas em fase única (8.4-6): copa suíça (pareamento
 * progressivo por campanhas, como o suíço de liga) e copa com fase de liga
 * única (confrontos sorteados pré-fixados, tabela comum). Os participantes
 * são DADOS pelo chamador — de onde vêm numa copa de pack (inscrição) é
 * decisão do piloto (8.8); aqui não se inventa regra. A Copa do Brasil
 * especial (`abrirCopaDoAno`) segue intacta no caminho de mata-mata.
 * Datas: quartas-feiras semanais a partir da primeira quarta de fevereiro
 * (a âncora das datas reais da copa, `datasDaCopa`) — a copa tem calendário
 * próprio, fora das rodadas de domingo da liga.
 */
export function datasDasRodadasDaCopa(
  ano: number,
  totalDeRodadas: number,
  modelo?: ModeloDeCalendario | null,
): string[] {
  const ancora = datasDaCopa(ano, modelo).primeira[0]!;
  const datas = Array.from({ length: totalDeRodadas }, (_, indice) =>
    adicionarDias(ancora, indice * 7),
  );
  const ultima = datas[datas.length - 1];
  const fim = modelo === "europeia" ? montarData(ano + 1, 5, 31) : montarData(ano, 12, 31);
  if (ultima && compararDatas(ultima, fim) >= 0) {
    throw new Error(`${totalDeRodadas} rodadas não cabem na temporada da copa de ${ano}.`);
  }
  return datas;
}

/** Calendário sintético da copa (só as datas das rodadas interessam aos geradores). */
export function calendarioDaCopa(
  ano: number,
  totalDeRodadas: number,
  modelo?: ModeloDeCalendario | null,
): CalendarioTemporada {
  const europeia = modelo === "europeia";
  return {
    ano,
    inicio: europeia ? montarData(ano, 8, 1) : montarData(ano, 1, 1),
    fim: europeia ? montarData(ano + 1, 5, 31) : montarData(ano, 12, 31),
    datasDasRodadas: datasDasRodadasDaCopa(ano, totalDeRodadas, modelo),
    janelas: [],
  };
}

interface EtapaDeclarada {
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
}

/** Materializa a etapa declarada como linha de `etapas` desta temporada (idempotente). */
async function materializarEtapa(
  banco: Banco,
  etapa: EtapaDeclarada,
  temporadaId: number,
): Promise<string> {
  const etapaId = `${etapa.id}@${temporadaId}`;
  await banco.execute(
    `INSERT OR IGNORE INTO etapas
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
  return etapaId;
}

/**
 * Abre a copa suíça do ano: cria a temporada, materializa a etapa suíça,
 * registra a participação de cada clube e agenda só a rodada 1 (pareamento
 * inicial embaralhado pela seed, como no suíço de liga) — as seguintes são
 * geradas progressivamente no avanço conforme as campanhas. Idempotente:
 * reabrir o ano devolve a temporada existente sem duplicar nada.
 */
export async function abrirCopaSuica(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  ano: number,
  participantes: readonly number[],
  seed: number,
): Promise<Temporada> {
  const config = configuracaoDoSuico(competicao, participantes.length);
  if (!config) {
    throw new Error(
      `A competição ${competicao.nome} não declara uma etapa suíça como primeira etapa.`,
    );
  }
  const existente = await repositorios.temporadas.buscar(competicao.id, ano);
  if (existente) return existente;

  const temporada = await repositorios.temporadas.criar(competicao.id, ano);
  const banco = await repositorios.obterBanco();
  const etapaId = await materializarEtapa(banco, config.etapa, temporada.id);
  for (const clubeId of participantes) {
    await repositorios.participacoes.registrar(clubeId, temporada.id, etapaId);
  }
  const ordem = embaralhar(participantes, new Aleatorio(seed + competicao.id));
  const data = datasDasRodadasDaCopa(ano, config.rodadas, competicao.modelo)[0]!;
  await repositorios.partidas.inserirCalendario(
    temporada.id,
    parearRodadaSuica(ordem, new Set()).map((confronto) => ({
      rodada: 1,
      data,
      mandanteId: confronto.casa,
      visitanteId: confronto.fora,
    })),
  );
  return temporada;
}

/**
 * Abre a copa com fase de liga única do ano: cria a temporada, materializa a
 * etapa de liga, registra as participações e agenda TODAS as rodadas da fase
 * — as primeiras rodadas de um round-robin sobre a ordem sorteada (cada
 * rodada é um pareamento perfeito, logo ninguém repete adversário dentro do
 * recorte). Idempotente como a suíça.
 */
export async function abrirCopaFaseDeLiga(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  ano: number,
  participantes: readonly number[],
  seed: number,
): Promise<Temporada> {
  const config = configuracaoDaFaseDeLiga(competicao, participantes.length);
  if (!config) {
    throw new Error(
      `A competição ${competicao.nome} não declara uma fase de liga como primeira etapa.`,
    );
  }
  const existente = await repositorios.temporadas.buscar(competicao.id, ano);
  if (existente) return existente;

  const temporada = await repositorios.temporadas.criar(competicao.id, ano);
  const banco = await repositorios.obterBanco();
  const etapaId = await materializarEtapa(banco, config.etapa, temporada.id);
  for (const clubeId of participantes) {
    await repositorios.participacoes.registrar(clubeId, temporada.id, etapaId);
  }
  const ordem = embaralhar(participantes, new Aleatorio(seed + competicao.id));
  const rodadas = gerarRodadas(ordem, 1).slice(0, config.rodadas);
  const datas = datasDasRodadasDaCopa(ano, config.rodadas, competicao.modelo);
  await repositorios.partidas.inserirCalendario(
    temporada.id,
    rodadas.flatMap((rodada, indice) =>
      rodada
        .filter((confronto) => confronto.casa !== confronto.fora)
        .map((confronto) => ({
          rodada: indice + 1,
          data: datas[indice]!,
          mandanteId: confronto.casa,
          visitanteId: confronto.fora,
        })),
    ),
  );
  return temporada;
}

/**
 * Joga as rodadas vencidas da copa de fase única (8.4-6), chamado pelo
 * `avancar` até `dataLimite` (a data do próximo evento da liga): rodada a
 * rodada em modo rápido via `jogarRodada`, exceto a partida do clube do
 * treinador — que fica agendada para a 2D e trava as rodadas seguintes até
 * ser jogada, como no resto do jogo. Na suíça, a rodada seguinte é gerada
 * (pareamento novo) assim que a anterior fecha — inclusive na retomada em
 * que a partida 2D do treinador fechou a rodada anterior. Na fase de liga
 * todas as rodadas já nasceram na abertura; aqui só se jogam.
 */
export async function jogarRodadasVencidasDaCopaDeFase(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporada: Temporada,
  dataLimite: string,
  clubeId: number,
  escalacaoDoClube: EscalacaoDoClube,
): Promise<void> {
  const clubes = await repositorios.participacoes.listarIdsDosClubes(temporada.id);
  if (clubes.length === 0) return;
  const configSuica = configuracaoDoSuico(competicao, clubes.length);
  const configFase = configSuica ? null : configuracaoDaFaseDeLiga(competicao, clubes.length);
  const totalRodadas = configSuica?.rodadas ?? configFase?.rodadas;
  if (totalRodadas === undefined) return;
  const calendario = calendarioDaCopa(temporada.ano, totalRodadas, competicao.modelo);

  for (let rodada = 1; rodada <= totalRodadas; rodada++) {
    let daRodada = (await repositorios.partidas.listarDaTemporada(temporada.id)).filter(
      (p) => p.rodada === rodada,
    );
    if (daRodada.length === 0) {
      if (!configSuica) break;
      const gerada = await gerarRodadaSeguinteDoSuico(
        repositorios,
        competicao,
        temporada.id,
        calendario,
      );
      if (gerada === null) break;
      daRodada = (await repositorios.partidas.listarDaTemporada(temporada.id)).filter(
        (p) => p.rodada === rodada,
      );
      if (daRodada.length === 0) break;
    }
    if (compararDatas(daRodada[0]!.data, dataLimite) > 0) break;
    if (!daRodada.some((p) => p.status === "AGENDADA")) continue;
    const temPendenteDoTreinador = daRodada.some(
      (p) => p.status === "AGENDADA" && (p.mandanteId === clubeId || p.visitanteId === clubeId),
    );
    await jogarRodada(repositorios, escalacaoDoClube, temporada.id, rodada, { exceto: clubeId });
    if (temPendenteDoTreinador) break;
  }
}
