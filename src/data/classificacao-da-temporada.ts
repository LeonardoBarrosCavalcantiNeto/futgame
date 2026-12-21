import { calcularClassificacao, type LinhaClassificacao } from "../core/competicoes/classificacao";
import type { CompeticaoRepositorio } from "./repositorios/competicao-repositorio";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";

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
): Promise<LinhaClassificacao[]> {
  const clubes = await competicoes.listarIdsDosClubes(competicaoId);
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
