import type { Jogador } from "../modelos/jogador";
import { BASE_POR_OVR_QUADRADO, salarioSugerido } from "../mercado/valor-jogador";
import { calcularOvr } from "../ovr/calcular-ovr";

/** Moral neutra (sem fator nenhum). */
export const MORAL_NEUTRA = 50;
/** Faixa da moral (0–100). */
export const MORAL_MINIMA = 0;
export const MORAL_MAXIMA = 100;

export interface EntradasDeMoral {
  jogador: Jogador;
  /** Minutos aproximados na temporada (derivado dos eventos gravados). */
  minutosNaTemporada: number;
  /** Último resultado do clube: "V" | "E" | "D" | null (ainda não jogou). */
  ultimoResultado: "V" | "E" | "D" | null;
  /** Salário esperado para o OVR do jogador (referência do pack/motor). */
  salarioEsperado: number;
}

/**
 * Moral/satisfação do jogador (0–100), derivada de:
 * - minutagem: quem joga muito fica contente; reserva esquecido fica triste;
 * - último resultado do clube: vitória anima, derrota derruba;
 * - salário vs esperado pelo OVR: muito abaixo do esperado derruba.
 */
export function calcularMoral(entradas: EntradasDeMoral): number {
  let moral = MORAL_NEUTRA;

  // Minutagem: 900+ minutos na temporada é titular contente; <100 é reserva esquecido.
  if (entradas.minutosNaTemporada >= 900) moral += 15;
  else if (entradas.minutosNaTemporada >= 300) moral += 5;
  else if (entradas.minutosNaTemporada === 0) moral -= 10;

  // Último resultado.
  if (entradas.ultimoResultado === "V") moral += 8;
  else if (entradas.ultimoResultado === "D") moral -= 8;

  // Salário vs esperado pelo OVR.
  const salario = entradas.jogador.contrato?.salario ?? 0;
  const esperado = Math.max(1, entradas.salarioEsperado);
  const razao = salario / esperado;
  if (razao < 0.5) moral -= 12;
  else if (razao < 0.8) moral -= 5;
  else if (razao >= 1.5) moral += 5;

  return Math.min(MORAL_MAXIMA, Math.max(MORAL_MINIMA, Math.round(moral)));
}

/**
 * Salário de referência pelo OVR: o sugerido para um jogador de mesmo OVR
 * num clube de reputação neutra (valor-base ovr² × 120 × taxa do sugerido) —
 * fonte única em `salarioSugerido`, sem constante duplicada.
 */
export function salarioEsperadoPeloOvr(jogador: Jogador): number {
  const ovr = calcularOvr(jogador);
  return Math.max(100, salarioSugerido(ovr * ovr * BASE_POR_OVR_QUADRADO));
}

/**
 * Fator de rendimento da moral: moral alta ajuda pouco, baixa atrapalha pouco.
 * Neutro (50) = 1. Faixa: 0,85 (moral 0) a 1,10 (moral 100).
 */
export function fatorDeRendimento(moral: number): number {
  const limitada = Math.min(MORAL_MAXIMA, Math.max(MORAL_MINIMA, moral));
  return 0.85 + (limitada / MORAL_MAXIMA) * 0.25;
}
