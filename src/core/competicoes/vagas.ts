/**
 * Resolução de vagas com redistribuição (task 7.5, fluxo do documento §8.3):
 * um clube pode conquistar a mesma vaga por dois caminhos (posição na liga
 * e título de copa, por exemplo). Os direitos são agrupados por clube e
 * destino, o de maior prioridade (menor número) é o que vale, os demais são
 * absorvidos — e a vaga liberada é preenchida pelo próximo direito na
 * ordem, nunca simplesmente perdida.
 */
export interface DireitoAClassificacao {
  clubeId: number;
  /** Identificador do destino (competição/etapa), ex.: "libertadores-fase-grupos". */
  destinoId: string;
  /** Origem do direito, ex.: "liga-1", "campeao-copa". */
  origem: string;
  /** Menor = mais prioritário (ordem oficial de resolução). */
  prioridade: number;
}

export interface ResolucaoDeVagas {
  /** Clubes classificados para o destino, em ordem de prioridade resolvida. */
  classificados: number[];
  /** Direitos absorvidos porque o mesmo clube já ocupava a vaga por outra origem. */
  absorvIds: DireitoAClassificacao[];
  /** Vagas que sobraram sem direito suficiente. */
  naoPreenchidas: number;
}

/** Resolve as vagas de UM destino a partir de todos os direitos conquistados para ele. */
export function resolverVagas(
  direitos: readonly DireitoAClassificacao[],
  destinoId: string,
  quantidadeDeVagas: number,
): ResolucaoDeVagas {
  if (quantidadeDeVagas < 0) throw new Error("A quantidade de vagas não pode ser negativa.");

  const doDestino = direitos
    .filter((direito) => direito.destinoId === destinoId)
    .sort((a, b) => a.prioridade - b.prioridade || a.clubeId - b.clubeId);

  const classificados: number[] = [];
  const absorvIds: DireitoAClassificacao[] = [];
  const jaClassificados = new Set<number>();
  for (const direito of doDestino) {
    if (jaClassificados.has(direito.clubeId)) {
      absorvIds.push(direito);
      continue;
    }
    if (classificados.length >= quantidadeDeVagas) continue;
    jaClassificados.add(direito.clubeId);
    classificados.push(direito.clubeId);
  }

  return {
    classificados,
    absorvIds,
    naoPreenchidas: quantidadeDeVagas - classificados.length,
  };
}
