/**
 * Orçamento inicial de transferências de um clube, pela reputação (calibrado
 * contra os valores de mercado do pack): grande (85) ≈ 3,75M (2 estrelas);
 * mediano (68) ≈ 1,63M; pequeno (54) ≈ 542 mil (compra o melhor do próprio
 * elenco). Piso de 150 mil para reputações baixas não travarem o mercado.
 */
export function orcamentoInicialDoClube(reputacao: number): number {
  const base = Math.max(0, reputacao - 35);
  const bruto = base * base * 1500;
  return Math.max(150000, Math.round(bruto / 1000) * 1000);
}
