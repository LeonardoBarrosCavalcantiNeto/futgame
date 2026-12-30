/**
 * Critério de vagas do campeonato estadual para a Série D (9.28, decisão do
 * Leonardo em 29/12/2026): só os melhores colocados **sem divisão** de cada
 * estadual recebem vaga, e a quantidade depende do ranking nacional das
 * federações (RNF):
 * - 1º (São Paulo): 4 vagas;
 * - 2º ao 9º (RJ, MG, RS, PR, CE, GO, SC, BA): 3 vagas cada;
 * - demais estados (10º ao 27º): 2 vagas cada.
 *
 * O estadual é um campeonato, não uma divisão inferior: clube com divisão
 * joga normalmente, mas não consome vaga. No pack, cada estadual declara a
 * sua quantidade no `sobem` — esta tabela é a fonte do critério para quem
 * gera o pack (molde), não um valor lido em tempo de jogo.
 */

/** Federações do 2º ao 9º no RNF: 3 vagas cada (demais estados: 2). */
export const FEDERACOES_COM_TRES_VAGAS = ["RJ", "MG", "RS", "PR", "CE", "GO", "SC", "BA"] as const;

/** Vagas do estadual da federação (UF) para clubes sem divisão na Série D. */
export function vagasDoEstadualPorFederacao(uf: string): number {
  const sigla = uf.trim().toUpperCase();
  if (sigla === "SP") return 4;
  if ((FEDERACOES_COM_TRES_VAGAS as readonly string[]).includes(sigla)) return 3;
  return 2;
}
