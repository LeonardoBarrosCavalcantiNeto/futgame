import { Aleatorio } from "../aleatorio";
import type { ResultadoDeJogo } from "../copa/mata-mata";
import {
  decidirConfrontoEliminatorio,
  montarPrimeiraFase,
  type ConfrontoEliminatorio,
  type FaseEliminatoria,
  type FormatoEliminatoria,
  type OpcoesEliminatoria,
} from "./eliminatorias";

/**
 * Playoffs e play-in configuráveis (task 7.3): os primeiros colocados vão
 * direto à chave principal; os seguintes disputam o play-in em jogo único
 * (semente mais alta manda), cujos vencedores entram como últimas sementes
 * da chave — o desenho de MLS (8º×9º por conferência) e Liga MX (7º–10º).
 * O mesmo pareamento serve ao playoff de vagas (ex.: 3º×6º e 4º×5º da
 * Série B brasileira, valendo dois acessos).
 */

/** Pareia sementes: melhor com o pior, segundo com o penúltimo, e assim por diante. */
export function parearSementes(participantesOrdenados: readonly number[]): [number, number][] {
  if (participantesOrdenados.length % 2 !== 0) {
    throw new Error(
      "O pareamento de sementes precisa de número par de participantes (ímpar exigiria bye definido pelo regulamento).",
    );
  }
  const pares: [number, number][] = [];
  for (let i = 0; i < participantesOrdenados.length / 2; i++) {
    pares.push([
      participantesOrdenados[i]!,
      participantesOrdenados[participantesOrdenados.length - 1 - i]!,
    ]);
  }
  return pares;
}

/**
 * Rodada de play-in: os `quantidade` próximos colocados após os diretos,
 * em jogo único com mando da melhor semente. Devolve os confrontos.
 */
export function montarPlayIn(
  classificacaoOrdenada: readonly number[],
  classificadosDiretos: number,
  quantidade: number,
): ConfrontoEliminatorio[] {
  if (quantidade < 2 || quantidade % 2 !== 0) {
    throw new Error("O play-in precisa de número par de participantes (≥ 2).");
  }
  if (
    classificadosDiretos < 0 ||
    classificadosDiretos + quantidade > classificacaoOrdenada.length
  ) {
    throw new Error("Diretos + participantes do play-in ultrapassam a classificação informada.");
  }
  const participantes = classificacaoOrdenada.slice(
    classificadosDiretos,
    classificadosDiretos + quantidade,
  );
  return parearSementes(participantes).map(([casaId, foraId], indice) => ({
    id: `playin-c${indice}`,
    casaId,
    foraId,
    bye: false,
    jogos: [{ casaId, foraId }],
  }));
}

/** Resolve confrontos (play-in/playoff) pelos resultados, com a força de cada clube. */
export function vencedoresDosConfrontos(
  confrontos: readonly ConfrontoEliminatorio[],
  resultadosPorConfronto: ReadonlyMap<string, readonly ResultadoDeJogo[]>,
  forcaPorClube: ReadonlyMap<number, number>,
  aleatorio: Aleatorio,
): number[] {
  return confrontos.map((confronto) => {
    const resultados = resultadosPorConfronto.get(confronto.id) ?? [];
    return decidirConfrontoEliminatorio(
      confronto,
      resultados,
      forcaPorClube.get(confronto.casaId) ?? 50,
      confronto.foraId !== null ? (forcaPorClube.get(confronto.foraId) ?? 50) : 50,
      aleatorio,
    );
  });
}

/**
 * Chave principal dos playoffs: diretos primeiro (na ordem da classificação),
 * vencedores do play-in como últimas sementes. Reaproveita a chave semeada
 * genérica (com byes quando o total não é potência de dois).
 */
export function montarChaveDePlayoffs(
  classificacaoOrdenada: readonly number[],
  classificadosDiretos: number,
  vencedoresDoPlayIn: readonly number[],
  formato: FormatoEliminatoria,
  opcoes: OpcoesEliminatoria = {},
): { fase: FaseEliminatoria; totalDeFases: number } {
  const participantes = [
    ...classificacaoOrdenada.slice(0, classificadosDiretos),
    ...vencedoresDoPlayIn,
  ];
  if (participantes.length < 2) {
    throw new Error("Os playoffs precisam de ao menos 2 participantes na chave principal.");
  }
  return montarPrimeiraFase(participantes, formato, opcoes);
}

/**
 * Playoff de vagas (acesso/permanência): `participantes` disputam confrontos
 * eliminatórios até restarem `vagas` vencedores — ex.: 4 clubes (3º–6º) por
 * 2 acessos na Série B brasileira. A primeira rodada pareia melhor×pior.
 */
export function montarPlayoffDeVagas(
  participantesOrdenados: readonly number[],
  vagas: number,
  formato: FormatoEliminatoria,
): ConfrontoEliminatorio[] {
  if (vagas < 1 || vagas * 2 !== participantesOrdenados.length) {
    throw new Error(
      "No playoff de vagas, os participantes precisam ser exatamente o dobro das vagas (uma única rodada decide).",
    );
  }
  return parearSementes(participantesOrdenados).map(([casaId, foraId], indice) => {
    const jogos =
      formato === "ida-volta"
        ? [
            { casaId, foraId },
            { casaId: foraId, foraId: casaId },
          ]
        : [{ casaId, foraId }];
    return { id: `vagas-c${indice}`, casaId, foraId, bye: false, jogos };
  });
}
