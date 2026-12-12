import { jogadoresEmCampo } from "./em-campo";
import type { Escalacao } from "./tipos-partida";
import { sortearGravidade, type GravidadeLesao } from "../core/lesionados";
import type { Aleatorio } from "../core/aleatorio";

/** Chance de lesão por tick (540 ticks → ~0,11 lesões por partida, ~1 a cada 9 jogos). */
export const CHANCE_LESAO_POR_TICK = 0.0002;

export interface LesaoSorteada {
  jogadorId: number;
  gravidade: GravidadeLesao;
  dias: number;
}

/**
 * Sorteia se há uma lesão neste tick; se houver, escolhe um jogador em campo
 * (lesionado não volta nesta partida) e sorteia a gravidade/duração.
 */
export function sortearLesao(
  escalacoes: Record<"CASA" | "FORA", Escalacao>,
  foraDeCampo: ReadonlySet<number>,
  aleatorio: Aleatorio,
  lado: "CASA" | "FORA",
): LesaoSorteada | null {
  if (!aleatorio.chance(CHANCE_LESAO_POR_TICK)) return null;
  const emCampo = jogadoresEmCampo(escalacoes[lado], foraDeCampo);
  if (emCampo.length === 0) return null;
  const jogadorId = aleatorio.escolher(emCampo).jogador.id;
  const { gravidade, dias } = sortearGravidade(aleatorio);
  return { jogadorId, gravidade, dias };
}
