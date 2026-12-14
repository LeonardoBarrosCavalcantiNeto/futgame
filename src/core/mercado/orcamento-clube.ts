/**
 * Orçamento inicial de transferências de um clube, pela reputação:
 * clube grande (85) começa com ~8,5M; mediano (60), ~2,5M; pequeno (50), ~1M.
 */
export function orcamentoInicialDoClube(reputacao: number): number {
  const base = Math.max(0, reputacao - 40);
  return Math.round((base * base * 1000) / 1000) * 1000;
}
