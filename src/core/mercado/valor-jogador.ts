import type { Jogador } from "../modelos/jogador";
import { calcularOvr } from "../ovr/calcular-ovr";

/** Base monetária por ponto de OVR² (escala dos valores do pack). */
export const BASE_POR_OVR_QUADRADO = 120;
/** Reputação do clube vendedor multiplica o preço (50 → neutro). */
const FATOR_REPUTACAO = 0.01;
/** Jogador mais velho vale menos; pico aos 27 anos. */
const IDADE_DE_PICO = 27;

/** Idade em anos completos na data de referência. */
export function idadeNaData(dataNascimento: string, dataReferencia: string): number {
  const anos = Number(dataReferencia.slice(0, 4)) - Number(dataNascimento.slice(0, 4));
  const antesDoAniversario = dataReferencia.slice(5) < dataNascimento.slice(5) ? 1 : 0;
  return anos - antesDoAniversario;
}

/**
 * Valor de mercado (em unidades monetárias do jogo) de um jogador:
 * cresce com o quadrado do OVR, com o potencial acima do OVR, cai com a idade
 * depois do pico e sobe com a reputação do clube vendedor.
 */
export function valorDeMercado(
  jogador: Jogador,
  reputacaoDoClube: number,
  dataReferencia: string,
): number {
  const ovr = calcularOvr(jogador);
  const idade = idadeNaData(jogador.dataNascimento, dataReferencia);
  const anosAlemDoPico = Math.max(0, idade - IDADE_DE_PICO);
  const fatorIdade = Math.max(0.3, 1 - anosAlemDoPico * 0.03);
  const fatorReputacao = 1 + (reputacaoDoClube - 50) * FATOR_REPUTACAO;
  const potencialExtra = Math.max(0, jogador.potencial - ovr);

  const bruto =
    ovr *
    ovr *
    BASE_POR_OVR_QUADRADO *
    (1 + potencialExtra * 0.02) *
    fatorIdade *
    Math.max(0.5, fatorReputacao);
  return Math.max(0, Math.round(bruto / 1000) * 1000);
}

/**
 * Salário mensal sugerido a partir do valor de mercado (~0,5% ao mês).
 * Calibrado (passo 10): com 1,2%, a folha sugerida de um elenco grande
 * superava a receita anual (bilheteria + patrocínio); a 0,5%, cabe com folga.
 */
export function salarioSugerido(valor: number): number {
  return Math.max(0, Math.round((valor * 0.005) / 100) * 100);
}
