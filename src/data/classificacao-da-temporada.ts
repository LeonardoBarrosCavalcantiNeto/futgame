import { calcularClassificacao, type LinhaClassificacao } from "../core/competicoes/classificacao";
import type { CompeticaoRepositorio } from "./repositorios/competicao-repositorio";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";
import type { criarParticipacaoRepositorio } from "./repositorios/participacao-repositorio";

type Participacoes = ReturnType<typeof criarParticipacaoRepositorio>;

/**
 * Clubes da liga na temporada: participações reais primeiro (8.2B-2 — é a
 * fonte desde a virada sem UPDATE); sem nenhuma participação (packs formato
 * 1, legado), cai no atalho `clubes.competicao_id`.
 */
export async function clubeIdsDaTemporada(
  competicoes: CompeticaoRepositorio,
  participacoes: Participacoes | undefined,
  competicaoId: number,
  temporadaId: number,
): Promise<number[]> {
  if (participacoes) {
    const porParticipacao = await participacoes.listarIdsDosClubes(temporadaId);
    if (porParticipacao.length > 0) return porParticipacao;
  }
  return competicoes.listarIdsDosClubes(competicaoId);
}

/**
 * Tabela da liga: os clubes da competição com os resultados já gravados da
 * temporada. `rodadaMaxima` limita a tabela à fase regular — nos playoffs
 * (8.4-2) os resultados eliminatórios não entram na classificação (virada/
 * premiação continuam lendo a tabela regular).
 */
export async function classificacaoDaTemporada(
  competicoes: CompeticaoRepositorio,
  partidas: PartidaRepositorio,
  competicaoId: number,
  temporadaId: number,
  rodadaMaxima?: number,
  participacoes?: Participacoes,
): Promise<LinhaClassificacao[]> {
  const clubes = await clubeIdsDaTemporada(competicoes, participacoes, competicaoId, temporadaId);
  if (rodadaMaxima === undefined) {
    const resultados = await partidas.listarResultados(temporadaId);
    return calcularClassificacao(clubes, resultados);
  }
  const resultados = (await partidas.listarDaTemporada(temporadaId))
    .filter((p) => p.status === "FINALIZADA" && p.rodada <= rodadaMaxima)
    .map((p) => ({
      casa: p.mandanteId,
      fora: p.visitanteId,
      golsCasa: p.golsMandante ?? 0,
      golsFora: p.golsVisitante ?? 0,
    }));
  return calcularClassificacao(clubes, resultados);
}
