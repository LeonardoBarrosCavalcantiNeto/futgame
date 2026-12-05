import { calcularClassificacao, type LinhaClassificacao } from "../core/competicoes/classificacao";
import type { CompeticaoRepositorio } from "./repositorios/competicao-repositorio";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";

/** Tabela da liga: os clubes da competição com os resultados já gravados da temporada. */
export async function classificacaoDaTemporada(
  competicoes: CompeticaoRepositorio,
  partidas: PartidaRepositorio,
  competicaoId: number,
  temporadaId: number,
): Promise<LinhaClassificacao[]> {
  const clubes = await competicoes.listarIdsDosClubes(competicaoId);
  const resultados = await partidas.listarResultados(temporadaId);
  return calcularClassificacao(clubes, resultados);
}
