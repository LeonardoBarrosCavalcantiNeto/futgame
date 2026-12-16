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

/** Patrocínio mensal base (reputação 50 ≈ 50 mil/mês). */
const PATROCINIO_BASE = 50000;

/** Patrocínio mensal de um clube, pela reputação (85 ≈ 71 mil, 50 = 50 mil). */
export function patrocinioMensal(reputacao: number): number {
  const fator = 1 + (reputacao - 50) * 0.012;
  return Math.round((PATROCINIO_BASE * Math.max(0.4, fator)) / 1000) * 1000;
}

/** Prêmios de fim de temporada. Vice = metade do campeão. */
export const PREMIO_CAMPEAO_SERIE_A = 2000000;
export const PREMIO_CAMPEAO_SERIE_B = 800000;
export const PREMIO_CAMPEAO_COPA = 1500000;

/** Premiação de liga por nível da competição e posição final (1º/2º; resto = 0). */
/**
 * Prêmio por posição final na tabela (task 7.5): a tabela de valores é da
 * regra da competição — posição fora da tabela (ou além dela) rende 0.
 */
export function premiacaoPorPosicao(tabelaPorPosicao: readonly number[], posicao: number): number {
  return tabelaPorPosicao[posicao - 1] ?? 0;
}

/**
 * Prêmio acumulado por fases avançadas numa copa (task 7.5): eliminados
 * recebem só até a fase anterior à queda — soma dos valores das fases
 * efetivamente superadas (e da fase de entrada, quando houver valor nela).
 */
export function premiacaoAcumuladaPorFases(
  valoresPorFase: readonly number[],
  fasesSuperadas: number,
): number {
  let total = 0;
  for (let fase = 0; fase < Math.min(fasesSuperadas, valoresPorFase.length); fase++) {
    total += valoresPorFase[fase] ?? 0;
  }
  return total;
}

export function premiacaoDeLiga(nivel: number, posicao: number): number {
  const base = nivel <= 1 ? PREMIO_CAMPEAO_SERIE_A : PREMIO_CAMPEAO_SERIE_B;
  if (posicao === 1) return base;
  if (posicao === 2) return Math.round(base / 2);
  return 0;
}

/** Premiação da Copa: campeão cheio, vice metade. */
export function premiacaoDaCopa(ehCampeao: boolean): number {
  return ehCampeao ? PREMIO_CAMPEAO_COPA : Math.round(PREMIO_CAMPEAO_COPA / 2);
}

/** Premiação do clube pelo resultado de um jogo (vitória/empate/derrota). */
export function premiacaoDoResultado(golsDoClube: number, golsDoAdversario: number): number {
  if (golsDoClube > golsDoAdversario) return PREMIO_VITORIA;
  if (golsDoClube === golsDoAdversario) return PREMIO_EMPATE;
  return 0;
}
