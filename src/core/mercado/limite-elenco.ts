/**
 * Limite global de elenco (decisão de 18/12/2026): um único teto/piso por
 * clube, valendo para qualquer competição — sem lista A/B nem inscrição por
 * campeonato. Ponto único de verdade: schema do pack e mercado leem daqui.
 */
export const LIMITE_MINIMO_ELENCO = 18;
export const LIMITE_MAXIMO_ELENCO = 30;

/** O clube já atingiu o teto e não pode receber mais ninguém. */
export function elencoCheio(quantidadeAtual: number): boolean {
  return quantidadeAtual >= LIMITE_MAXIMO_ELENCO;
}
