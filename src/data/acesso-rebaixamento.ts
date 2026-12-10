import type { LinhaClassificacao } from "../core/competicoes/classificacao";
import type { Competicao } from "../core/modelos/competicao";

/** Quantos clubes sobem e descem entre divisões vizinhas (4 na Série A/B atual). */
export const SOBEM_E_DESCEM = 4;

export interface MovimentacaoDeClube {
  clubeId: number;
  /** Competição de destino do clube na próxima temporada. */
  destinoId: number;
  /** Competição de origem do clube. */
  origemId: number;
}

/**
 * Calcula quem sobe e quem desce a partir das classificações finais das ligas,
 * ordenadas por nível (Série A nível 1, Série B nível 2...). Os 4 últimos de cada
 * divisão descem para a próxima e os 4 primeiros sobem para a anterior; a última
 * divisão só desce ninguém (não há para onde descer) e a primeira só sobe ninguém.
 * Sem ligas vizinhas ou com menos clubes que o dobro da cota, não há movimentação.
 */
export function calcularMovimentacoes(
  ligasPorNivel: readonly {
    competicao: Competicao;
    classificacao: readonly LinhaClassificacao[];
  }[],
  sobemEDescem: number = SOBEM_E_DESCEM,
): MovimentacaoDeClube[] {
  if (!Number.isInteger(sobemEDescem) || sobemEDescem < 1) {
    throw new Error("A cota de sobe/desce precisa ser um inteiro positivo.");
  }

  const movimentacoes: MovimentacaoDeClube[] = [];

  for (let indice = 0; indice < ligasPorNivel.length; indice++) {
    const liga = ligasPorNivel[indice];
    if (!liga) continue;
    const { competicao, classificacao } = liga;
    const anterior = ligasPorNivel[indice - 1];
    const proxima = ligasPorNivel[indice + 1];

    if (proxima && classificacao.length >= sobemEDescem) {
      const ultimos = classificacao.slice(-sobemEDescem);
      for (const linha of ultimos) {
        movimentacoes.push({
          clubeId: linha.clubeId,
          origemId: competicao.id,
          destinoId: proxima.competicao.id,
        });
      }
    }

    if (anterior && classificacao.length >= sobemEDescem) {
      const primeiros = classificacao.slice(0, sobemEDescem);
      for (const linha of primeiros) {
        movimentacoes.push({
          clubeId: linha.clubeId,
          origemId: competicao.id,
          destinoId: anterior.competicao.id,
        });
      }
    }
  }

  return movimentacoes;
}
