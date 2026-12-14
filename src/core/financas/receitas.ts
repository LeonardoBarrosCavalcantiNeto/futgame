/** Bilheteria base de um jogo em casa (unidades monetárias do jogo). */
const BILHETERIA_BASE = 80000;
/** Custo fixo de realizar uma partida (estádio, arbitragem, logística). */
export const CUSTO_FIXO_PARTIDA = 15000;
/** Premiação por resultado (vitória/empate; derrota não premia). */
export const PREMIO_VITORIA = 40000;
export const PREMIO_EMPATE = 15000;

/** Bilheteria de um jogo em casa, pela reputação do mandante (85 ≈ 148 mil, 55 ≈ 92 mil). */
export function bilheteriaDoJogo(reputacaoDoMandante: number): number {
  const fator = 1 + (reputacaoDoMandante - 50) * 0.012;
  return Math.round((BILHETERIA_BASE * Math.max(0.4, fator)) / 1000) * 1000;
}

/**
 * Meses encerrados ao avançar de `dataAnterior` para `dataNova` (YYYY-MM de cada
 * mês que terminou no intervalo). Vazio se continuou no mesmo mês.
 * Ex.: 2027-01-15 → 2027-03-02 = ["2027-01", "2027-02"].
 */
export function mesesEncerradosEntre(dataAnterior: string, dataNova: string): string[] {
  let ano = Number(dataAnterior.slice(0, 4));
  let mes = Number(dataAnterior.slice(5, 7));
  const anoFim = Number(dataNova.slice(0, 4));
  const mesFim = Number(dataNova.slice(5, 7));
  const meses: string[] = [];
  while (ano < anoFim || (ano === anoFim && mes < mesFim)) {
    meses.push(`${ano}-${String(mes).padStart(2, "0")}`);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }
  return meses;
}

/** Premiação do clube pelo resultado de um jogo (vitória/empate/derrota). */
export function premiacaoDoResultado(golsDoClube: number, golsDoAdversario: number): number {
  if (golsDoClube > golsDoAdversario) return PREMIO_VITORIA;
  if (golsDoClube === golsDoAdversario) return PREMIO_EMPATE;
  return 0;
}
