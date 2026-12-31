/**
 * Instruções individuais (9.17): poucas, com efeito real e visível na cena 2D.
 * Desvio de linha individual (para cima/baixo no próprio campo) somado ao
 * deslocamento coletivo da tática — não altera a matemática de eventos/placar.
 */
export type InstrucaoIndividual = "adiantado" | "segurado";

/** Desvio de linha que cada instrução aplica (0.08 ≈ o passo das linhas da tática). */
export const DESVIO_DA_INSTRUCAO = 0.08;

export function desvioDaInstrucao(instrucao: InstrucaoIndividual | undefined): number {
  if (instrucao === "adiantado") return DESVIO_DA_INSTRUCAO;
  if (instrucao === "segurado") return -DESVIO_DA_INSTRUCAO;
  return 0;
}
