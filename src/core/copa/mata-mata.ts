import { Aleatorio } from "../aleatorio";
import type { FaseDaCopa } from "./chaveamento";

export interface ResultadoDeJogo {
  mandanteId: number;
  visitanteId: number;
  golsMandante: number;
  golsVisitante: number;
}

/**
 * Decide o vencedor de um confronto:
 * - jogo único: quem fez mais gols; empate → pênaltis;
 * - ida e volta: maior saldo nos dois jogos; empate → pênaltis.
 * Pênaltis são sorteados pela força relativa (quem tem mais chance de marcar).
 */
export function vencedorDoConfronto(
  jogos: readonly ResultadoDeJogo[],
  forcaMandante: number,
  forcaVisitante: number,
  aleatorio: Aleatorio,
): number {
  if (jogos.length === 0) throw new Error("Confronto sem jogos.");
  // Quem é quem: o mandante do primeiro jogo é "A".
  const clubeA = jogos[0]!.mandanteId;
  const clubeB = jogos[0]!.visitanteId;
  let saldoMandante = 0;
  for (const jogo of jogos) {
    // Cada jogo: gols do mandante da partida contam para o seu clube.
    if (jogo.mandanteId === clubeA) saldoMandante += jogo.golsMandante - jogo.golsVisitante;
    else saldoMandante -= jogo.golsMandante - jogo.golsVisitante;
  }

  if (saldoMandante > 0) return clubeA;
  if (saldoMandante < 0) return clubeB;

  // Pênaltis: 5 cobranças, alternadas, pela força de cada lado.
  const chanceA = Math.min(
    0.85,
    Math.max(0.15, forcaMandante / Math.max(1, forcaMandante + forcaVisitante)),
  );
  let golsA = 0;
  let golsB = 0;
  for (let rodada = 0; rodada < 5; rodada++) {
    if (aleatorio.chance(chanceA)) golsA += 1;
    if (aleatorio.chance(1 - chanceA)) golsB += 1;
  }
  if (golsA !== golsB) return golsA > golsB ? clubeA : clubeB;

  // Morte súbita.
  for (;;) {
    const aMarcou = aleatorio.chance(chanceA);
    const bMarcou = aleatorio.chance(1 - chanceA);
    if (aMarcou && !bMarcou) return clubeA;
    if (!aMarcou && bMarcou) return clubeB;
  }
}

export type FaseSeguinte = FaseDaCopa | "campeao";

const ORDEM: readonly FaseDaCopa[] = ["primeira", "oitavas", "quartas", "semis", "final"];

/** Próxima fase depois de `fase` ("campeao" após a final). */
export function proximaFase(fase: FaseDaCopa): FaseSeguinte {
  const indice = ORDEM.indexOf(fase);
  if (indice < 0 || indice === ORDEM.length - 1) return "campeao";
  return ORDEM[indice + 1]!;
}

/**
 * Confrontos da próxima fase a partir dos vencedores da fase atual:
 * vencedor i enfrenta vencedor N-1-i (embaralhado antes, deterministicamente).
 */
export function confrontosDaProximaFase(
  vencedores: readonly number[],
  proxima: FaseDaCopa,
  seed: number,
): { mandanteId: number; visitanteId: number; idaEVolta: boolean }[] {
  const idaEVolta = proxima !== "final";
  const ordem = [...vencedores];
  const aleatorio = new Aleatorio(seed);
  // Fisher-Yates determinístico (mesmo embaralhar do motor).
  for (let i = ordem.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio.proximo() * (i + 1));
    const troca = ordem[i]!;
    ordem[i] = ordem[j]!;
    ordem[j] = troca;
  }
  const confrontos: { mandanteId: number; visitanteId: number; idaEVolta: boolean }[] = [];
  for (let i = 0; i < ordem.length / 2; i++) {
    confrontos.push({
      mandanteId: ordem[i]!,
      visitanteId: ordem[ordem.length - 1 - i]!,
      idaEVolta,
    });
  }
  return confrontos;
}
