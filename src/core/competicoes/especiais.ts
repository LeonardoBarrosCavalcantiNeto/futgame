import { Aleatorio } from "../aleatorio";
import { vencedorDoConfronto, type ResultadoDeJogo } from "../copa/mata-mata";
import { decidirConfrontoEliminatorio, type ConfrontoEliminatorio } from "./eliminatorias";

/**
 * Sistemas especiais documentados (task 7.3, catálogo §5.9/§6):
 * - final em série (melhor de N): primeiro a alcançar as vitórias necessárias;
 * - escada (ladder): desafiar quem está acima e trocar de posição ao vencer;
 * - desafio (challenge): defensor do topo recebe um desafiante;
 * - vantagem esportiva: regra expressa do regulamento (mando, avanço no
 *   empate, mando na final, largada com vantagem) — nunca presumida.
 */

/** Vitórias necessárias para vencer uma série de `totalPartidas` (ímpar): maioria simples. */
export function vitoriasNecessariasNaSerie(totalPartidas: number): number {
  if (!Number.isInteger(totalPartidas) || totalPartidas < 1 || totalPartidas % 2 === 0) {
    throw new Error("A série precisa de um número ímpar de partidas (melhor de 1, 3, 5, 7...).");
  }
  return Math.floor(totalPartidas / 2) + 1;
}

/**
 * Vencedor da série pelos resultados das partidas já jogadas, ou null se a
 * série ainda não terminou. Partida empatada não conta vitória para ninguém.
 */
export function resolverSerie(
  jogos: readonly ResultadoDeJogo[],
  vitoriasNecessarias: number,
): number | null {
  if (jogos.length === 0) return null;
  const vitorias = new Map<number, number>();
  for (const jogo of jogos) {
    if (jogo.golsMandante === jogo.golsVisitante) continue;
    const vencedor = jogo.golsMandante > jogo.golsVisitante ? jogo.mandanteId : jogo.visitanteId;
    vitorias.set(vencedor, (vitorias.get(vencedor) ?? 0) + 1);
  }
  for (const [clubeId, vitoriasDoClube] of vitorias) {
    if (vitoriasDoClube >= vitoriasNecessarias) return clubeId;
  }
  return null;
}

/**
 * Escada (ladder): o clube da posição `desafiante` desafia o da posição
 * `alvo` (acima na lista, índice menor). Se o desafiante vencer, os dois
 * trocam de posição; se o desafiado vencer, a escada não muda.
 * Com `alcanceMaximo`, o desafiante só pode mirar até essa distância acima.
 */
export function desafiarNaEscada(
  escada: readonly number[],
  desafianteId: number,
  alvoId: number,
  vencedorId: number,
  alcanceMaximo?: number,
): number[] {
  const iDesafiante = escada.indexOf(desafianteId);
  const iAlvo = escada.indexOf(alvoId);
  if (iDesafiante < 0 || iAlvo < 0) {
    throw new Error("Desafiante e alvo precisam estar na escada.");
  }
  if (iAlvo >= iDesafiante) {
    throw new Error("Só dá para desafiar quem está acima na escada.");
  }
  if (alcanceMaximo !== undefined && iDesafiante - iAlvo > alcanceMaximo) {
    throw new Error(
      `O desafio está ${iDesafiante - iAlvo} posições acima do alcance máximo de ${alcanceMaximo}.`,
    );
  }
  if (vencedorId !== desafianteId && vencedorId !== alvoId) {
    throw new Error("O vencedor do desafio precisa ser um dos dois clubes.");
  }
  const nova = [...escada];
  if (vencedorId === desafianteId) {
    nova[iDesafiante] = alvoId;
    nova[iAlvo] = desafianteId;
  }
  return nova;
}

/**
 * Desafio ao campeão/top: o defensor (melhor colocado/campeão) recebe o
 * desafiante num confronto eliminatório comum — decide pelos resultados,
 * com a lógica de agregado/pênaltis existente.
 */
export function vencedorDoDesafio(
  defensorId: number,
  desafianteId: number,
  jogos: readonly ResultadoDeJogo[],
  forcaDefensor: number,
  forcaDesafiante: number,
  aleatorio: Aleatorio,
): number {
  const primeiro = jogos[0];
  if (
    !primeiro ||
    ![primeiro.mandanteId, primeiro.visitanteId].includes(defensorId) ||
    ![primeiro.mandanteId, primeiro.visitanteId].includes(desafianteId)
  ) {
    throw new Error("Os jogos do desafio precisam envolver defensor e desafiante.");
  }
  return vencedorDoConfronto(jogos, forcaDefensor, forcaDesafiante, aleatorio);
}

export type TipoVantagemEsportiva =
  "mando-segunda-partida" | "avanco-em-empate" | "mando-na-final" | "comecar-com-vantagem";

/** Vantagem expressa no regulamento para um clube (nunca presumida). */
export interface VantagemEsportiva {
  tipo: TipoVantagemEsportiva;
  clubeId: number;
  /** Para "comecar-com-vantagem": vitórias de largada na série. */
  quantidade?: number;
}

/**
 * Resolve um confronto eliminatório considerando a vantagem de avanço em
 * empate: se o agregado terminar empatado e a vantagem for desse tipo para
 * um dos clubes, ele avança sem pênaltis; fora isso, a decisão é a comum.
 */
export function resolverConfrontoComVantagem(
  confronto: ConfrontoEliminatorio,
  resultados: readonly ResultadoDeJogo[],
  vantagem: VantagemEsportiva | null,
  forcaCasa: number,
  forcaFora: number,
  aleatorio: Aleatorio,
): number {
  if (confronto.bye) return confronto.casaId;
  if (vantagem?.tipo === "avanco-em-empate" && resultados.length > 0) {
    const clubeA = resultados[0]!.mandanteId;
    const clubeB = resultados[0]!.visitanteId;
    let saldoA = 0;
    for (const jogo of resultados) {
      saldoA +=
        jogo.mandanteId === clubeA
          ? jogo.golsMandante - jogo.golsVisitante
          : jogo.golsVisitante - jogo.golsMandante;
    }
    if (saldoA === 0 && (vantagem.clubeId === clubeA || vantagem.clubeId === clubeB)) {
      return vantagem.clubeId;
    }
  }
  return decidirConfrontoEliminatorio(confronto, resultados, forcaCasa, forcaFora, aleatorio);
}
