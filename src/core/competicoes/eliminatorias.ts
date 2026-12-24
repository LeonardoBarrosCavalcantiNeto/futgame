import { Aleatorio } from "../aleatorio";
import { vencedorDoConfronto, type ResultadoDeJogo } from "../copa/mata-mata";

/**
 * Eliminatórias genéricas configuráveis (task 7.3): chaveamento semeado
 * (seed 1 enfrenta a última, como nas chaves reais), entrada escalonada por
 * byes quando o total não é potência de dois, jogo único ou ida e volta e
 * final em campo neutro opcional. Nada aqui conhece o nome da copa — só a
 * configuração. A decisão do confronto reaproveita o agregado/pênaltis de
 * `core/copa/mata-mata.ts`.
 */
export type FormatoEliminatoria = "jogo-unico" | "ida-volta";

export interface JogoDoConfronto {
  casaId: number;
  foraId: number;
}

export interface ConfrontoEliminatorio {
  id: string;
  casaId: number;
  /** Null quando o confronto é um bye (o outro lado avança sem jogar). */
  foraId: number | null;
  bye: boolean;
  jogos: readonly JogoDoConfronto[];
}

export interface FaseEliminatoria {
  indice: number;
  nome: string;
  confrontos: readonly ConfrontoEliminatorio[];
}

export interface OpcoesEliminatoria {
  /** Final em campo neutro: partida única na decisão (independente do formato). */
  campoNeutroNaFinal?: boolean;
}

function menorPotenciaDeDois(n: number): number {
  let tamanho = 1;
  while (tamanho < n) tamanho *= 2;
  return tamanho;
}

/**
 * Clubes que disputam as semifinais de uma chave de `participantes`
 * (com byes, a conta é sobre a chave fechada na potência de dois acima).
 */
export function clubesNaSemifinal(participantes: number): number {
  return participantes / 2 ** (quantidadeDeRodadas(participantes) - 2);
}

/** Rodadas eliminatórias necessárias para `participantes` clubes (com byes). */
export function quantidadeDeRodadas(participantes: number): number {
  if (participantes < 2) throw new Error("Eliminatória precisa de ao menos 2 participantes.");
  return Math.log2(menorPotenciaDeDois(participantes));
}

/** Ordem de pareamento da chave semeada: [1,8,4,5,2,7,3,6] para 8, análogo para 16/32... */
export function ordemDeSemeadura(tamanho: number): number[] {
  if (tamanho === 1) return [1];
  let ordem = [1, 2];
  let atual = 2;
  while (atual < tamanho) {
    const soma = 2 * atual + 1;
    const proxima: number[] = [];
    for (const semente of ordem) {
      proxima.push(semente, soma - semente);
    }
    ordem = proxima;
    atual *= 2;
  }
  return ordem.slice(0, tamanho);
}

export function nomeDaFase(indice: number, totalDeFases: number): string {
  const restantes = totalDeFases - indice;
  if (restantes === 1) return "Final";
  if (restantes === 2) return "Semifinais";
  if (restantes === 3) return "Quartas de final";
  if (restantes === 4) return "Oitavas de final";
  return `Rodada de ${2 ** restantes}`;
}

function jogosDoConfronto(
  casaId: number,
  foraId: number,
  formato: FormatoEliminatoria,
  ehFinal: boolean,
  opcoes: OpcoesEliminatoria,
): readonly JogoDoConfronto[] {
  if (ehFinal && opcoes.campoNeutroNaFinal) return [{ casaId, foraId }];
  if (formato === "ida-volta") {
    return [
      { casaId, foraId },
      { casaId: foraId, foraId: casaId },
    ];
  }
  return [{ casaId, foraId }];
}

function confrontosDe(
  pares: readonly (readonly [number, number])[],
  formato: FormatoEliminatoria,
  indiceFase: number,
  totalDeFases: number,
  opcoes: OpcoesEliminatoria,
): ConfrontoEliminatorio[] {
  const ehFinal = indiceFase === totalDeFases - 1;
  return pares.map(([casaId, foraId], indice) => ({
    id: `f${indiceFase}-c${indice}`,
    casaId,
    foraId,
    bye: false,
    jogos: jogosDoConfronto(casaId, foraId, formato, ehFinal, opcoes),
  }));
}

/**
 * Primeira fase da chave a partir da lista ordenada por mérito (seed 1
 * primeiro). Clubes sem adversário (total não é potência de dois) entram
 * como bye no confronto do seu lugar na chave e avançam sem jogar.
 */
export function montarPrimeiraFase(
  participantesOrdenados: readonly number[],
  formato: FormatoEliminatoria,
  opcoes: OpcoesEliminatoria = {},
): { fase: FaseEliminatoria; totalDeFases: number } {
  if (new Set(participantesOrdenados).size !== participantesOrdenados.length) {
    throw new Error("A chave eliminatória não aceita clubes repetidos.");
  }
  const totalDeFases = quantidadeDeRodadas(participantesOrdenados.length);
  const tamanho = menorPotenciaDeDois(participantesOrdenados.length);
  const porSemente = ordemDeSemeadura(tamanho).map(
    (semente) => participantesOrdenados[semente - 1] ?? null,
  );

  const confrontos: ConfrontoEliminatorio[] = [];
  for (let i = 0; i < porSemente.length; i += 2) {
    const a = porSemente[i] ?? null;
    const b = porSemente[i + 1] ?? null;
    const indice = confrontos.length;
    if (a !== null && b !== null) {
      confrontos.push(
        ...confrontosDe([[a, b]], formato, 0, totalDeFases, opcoes).map((c) => ({
          ...c,
          id: `f0-c${indice}`,
        })),
      );
    } else {
      const clube = (a ?? b) as number;
      confrontos.push({ id: `f0-c${indice}`, casaId: clube, foraId: null, bye: true, jogos: [] });
    }
  }

  return { fase: { indice: 0, nome: nomeDaFase(0, totalDeFases), confrontos }, totalDeFases };
}

/** Decide um confronto pelos resultados, com pênaltis por força relativa na igualdade. */
export function decidirConfrontoEliminatorio(
  confronto: ConfrontoEliminatorio,
  resultados: readonly ResultadoDeJogo[],
  forcaCasa: number,
  forcaFora: number,
  aleatorio: Aleatorio,
): number {
  if (confronto.bye) return confronto.casaId;
  return vencedorDoConfronto(resultados, forcaCasa, forcaFora, aleatorio);
}

/**
 * Fase seguinte a partir dos vencedores na ordem da chave (pareando
 * vencedor 0×1, 2×3...). Devolve null quando a fase atual era a final.
 */
export function montarFaseSeguinte(
  vencedoresEmOrdem: readonly number[],
  formato: FormatoEliminatoria,
  indiceAtual: number,
  totalDeFases: number,
  opcoes: OpcoesEliminatoria = {},
): FaseEliminatoria | null {
  if (indiceAtual >= totalDeFases - 1) return null;
  if (vencedoresEmOrdem.length % 2 !== 0) {
    throw new Error("A fase seguinte precisa de um número par de vencedores.");
  }
  const pares: [number, number][] = [];
  for (let i = 0; i < vencedoresEmOrdem.length; i += 2) {
    pares.push([vencedoresEmOrdem[i]!, vencedoresEmOrdem[i + 1]!]);
  }
  const indice = indiceAtual + 1;
  return {
    indice,
    nome: nomeDaFase(indice, totalDeFases),
    confrontos: confrontosDe(pares, formato, indice, totalDeFases, opcoes),
  };
}
