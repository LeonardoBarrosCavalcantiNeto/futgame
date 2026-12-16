import {
  calcularClassificacao,
  type LinhaClassificacao,
  type ResultadoJogo,
} from "./classificacao";
import type { Confronto } from "./round-robin";

/** Chave estável de um par já enfrentado (independente de mando). */
export function chaveDeEnfrentamento(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export interface MandosDoClube {
  casa: number;
  fora: number;
}

/**
 * Pareamento de uma rodada suíça: percorre a classificação atual em ordem e
 * casa cada clube com o próximo que ainda não enfrentou (campanhas
 * semelhantes se enfrentam; ninguém repete adversário enquanto houver
 * opção). O mando vai para quem menos jogou em casa (desempate: o melhor
 * colocado). Exige número par de participantes.
 */
export function parearRodadaSuica(
  classificacaoOrdenada: readonly number[],
  jaEnfrentados: ReadonlySet<string>,
  mandos?: ReadonlyMap<number, MandosDoClube>,
): Confronto[] {
  if (classificacaoOrdenada.length % 2 !== 0) {
    throw new Error(
      `O sistema suíço precisa de número par de participantes por rodada (recebeu ${classificacaoOrdenada.length}).`,
    );
  }
  const restantes = [...classificacaoOrdenada];
  const confrontos: Confronto[] = [];

  while (restantes.length > 0) {
    const primeiro = restantes.shift()!;
    const indiceAdversario = restantes.findIndex(
      (outro) => !jaEnfrentados.has(chaveDeEnfrentamento(primeiro, outro)),
    );
    const adversario = indiceAdversario >= 0 ? restantes[indiceAdversario]! : restantes.shift()!;
    if (indiceAdversario >= 0) restantes.splice(indiceAdversario, 1);

    const mandosPrimeiro = mandos?.get(primeiro) ?? { casa: 0, fora: 0 };
    const mandosAdversario = mandos?.get(adversario) ?? { casa: 0, fora: 0 };
    // Quem menos mandou joga em casa; no empate, o melhor colocado.
    const primeiroEmCasa = mandosPrimeiro.casa <= mandosAdversario.casa;
    confrontos.push(
      primeiroEmCasa ? { casa: primeiro, fora: adversario } : { casa: adversario, fora: primeiro },
    );
  }
  return confrontos;
}

/** Classificação única do suíço: a tabela comum de pontos corridos sobre todos os jogos. */
export function classificacaoSuica(
  participantes: readonly number[],
  jogos: readonly ResultadoJogo[],
): LinhaClassificacao[] {
  return calcularClassificacao(participantes, jogos);
}

/** Conjunto de pares já enfrentados a partir dos resultados (para a próxima rodada). */
export function enfrentadosDosJogos(jogos: readonly ResultadoJogo[]): Set<string> {
  return new Set(jogos.map((jogo) => chaveDeEnfrentamento(jogo.casa, jogo.fora)));
}
