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

/** Preço médio do ingresso (unidades monetárias do jogo). */
export const PRECO_INGRESSO = 9;

/** Público esperado: a ocupação da casa cresce com a reputação (85 ≈ 85%). */
export function publicoEsperado(capacidade: number, reputacaoDoMandante: number): number {
  const ocupacao = Math.min(0.95, Math.max(0.25, 0.25 + reputacaoDoMandante * 0.007));
  return Math.round(capacidade * ocupacao);
}

/**
 * Bilheteria com capacidade declarada: público esperado × ingresso. Sem
 * capacidade (pack antigo ou estádio sem lotação declarada), vale a fórmula
 * histórica por reputação — comportamento e calibração ficam intactos.
 */
export function bilheteriaDoJogoComPublico(
  reputacaoDoMandante: number,
  capacidade: number | null | undefined,
): number {
  if (!capacidade || capacidade <= 0) return bilheteriaDoJogo(reputacaoDoMandante);
  return (
    Math.round((publicoEsperado(capacidade, reputacaoDoMandante) * PRECO_INGRESSO) / 1000) * 1000
  );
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

/**
 * Fator de renovação do patrocínio pela posição final na liga (9.19).
 * Valores provisórios (mesmo espírito da calibração do Marco 4): bom
 * resultado valoriza o clube para o patrocinador; fundo de tabela desvaloriza.
 */
export function fatorPatrocinioPorPosicao(posicao: number, totalClubes: number): number {
  if (posicao <= 3) return 1.2;
  if (posicao <= 6) return 1.1;
  if (totalClubes > 0 && posicao > totalClubes * 0.75) return 0.9;
  return 1.0;
}

/** Prêmios de fim de temporada. Vice = metade do campeão. */
export const PREMIO_CAMPEAO_SERIE_A = 2000000;
export const PREMIO_CAMPEAO_SERIE_B = 800000;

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

/**
 * Faixas de premiação de liga (8.2B-4, decisão do Leonardo, 21/12/2026):
 * todos os clubes recebem prêmio conforme a posição — cada faixa tem um
 * valor inicial (fração da base do nível) e decai levemente DENTRO da faixa
 * (−10% por posição, `DECAIMENTO_NA_FAIXA`). Entre faixas há um degrau.
 * Valores provisórios: a calibração fina segue o passo 10 do Marco 4 e a
 * materialização por regras da temporada é 8.5/8.8.
 */
const FAIXAS_PREMIACAO: readonly { primeira: number; ultima: number; fracao: number }[] = [
  { primeira: 1, ultima: 1, fracao: 1 },
  { primeira: 2, ultima: 2, fracao: 0.5 },
  { primeira: 3, ultima: 6, fracao: 0.4 },
  { primeira: 7, ultima: 12, fracao: 0.25 },
  { primeira: 13, ultima: 20, fracao: 0.125 },
  { primeira: 21, ultima: 40, fracao: 0.05 },
];

/** Decaimento por posição dentro de cada faixa (−10% por posição). */
const DECAIMENTO_NA_FAIXA = 0.9;

/** Premiação de liga por nível da competição e posição final (1º/2º; resto = 0). */
/**
 * Prêmio por posição final na tabela, pelas faixas acima; posição fora de
 * todas as faixas rende 0.
 */
export function premiacaoDeLiga(nivel: number, posicao: number): number {
  const base = nivel <= 1 ? PREMIO_CAMPEAO_SERIE_A : PREMIO_CAMPEAO_SERIE_B;
  const faixa = FAIXAS_PREMIACAO.find((f) => posicao >= f.primeira && posicao <= f.ultima);
  if (!faixa) return 0;
  const bruto = base * faixa.fracao * DECAIMENTO_NA_FAIXA ** (posicao - faixa.primeira);
  return Math.round(bruto / 1000) * 1000;
}

/**
 * Premiação da Copa por fase vencida (9.30, decisão de 14/12/2026): cada
 * fase ganha uma parcela que dobra (50k, 100k, 200k…) até o teto de 800k;
 * quem cai numa fase não recebe a dela. Numa chave de 5 fases o campeão soma
 * 1,55M e o vice 750k — perto dos antigos prêmio único de campeão (1,5M) e
 * metade ao vice, agora distribuídos por etapa. Valores provisórios.
 */
export const PREMIO_BASE_FASE_COPA = 50000;
export const PREMIO_MAXIMO_FASE_COPA = 800000;

export function premiacaoPorFaseDaCopa(indiceFase: number): number {
  if (!Number.isInteger(indiceFase) || indiceFase < 0) return 0;
  return Math.min(PREMIO_MAXIMO_FASE_COPA, PREMIO_BASE_FASE_COPA * 2 ** indiceFase);
}

/** Premiação do clube pelo resultado de um jogo (vitória/empate/derrota). */
export function premiacaoDoResultado(golsDoClube: number, golsDoAdversario: number): number {
  if (golsDoClube > golsDoAdversario) return PREMIO_VITORIA;
  if (golsDoClube === golsDoAdversario) return PREMIO_EMPATE;
  return 0;
}
