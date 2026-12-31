import { Aleatorio } from "../aleatorio";
import type { Jogador } from "../modelos/jogador";
import { calcularOvr } from "../ovr/calcular-ovr";

/** Base monetária por ponto de OVR² (escala dos valores do pack). */
export const BASE_POR_OVR_QUADRADO = 120;
/** Reputação do clube vendedor multiplica o preço (50 → neutro). */
const FATOR_REPUTACAO = 0.01;
/** Jogador mais velho vale menos; pico aos 27 anos. */
const IDADE_DE_PICO = 27;
/** Amplitude da oscilação semestral do valor (9.25): o fator fica em [0,9; 1,1]. */
export const AMPLITUDE_VOLATILIDADE = 0.1;

/**
 * Fator pelo tempo de contrato restante (9.44, item 3.2 do Marco 4): quem
 * está no fim do contrato vale menos (o vendedor pode perdê-lo de graça) e
 * quem tem contrato longo vale mais (reposição custa caro). Monotônico:
 * ≤6 meses = 0,9; ≥24 meses = 1,1; linear no meio. Provisório.
 */
export function fatorTempoDeContrato(
  dataFimDoContrato: string | null,
  dataReferencia: string,
): number {
  if (dataFimDoContrato === null) return 0.9;
  const mesesRestantes =
    (Number(dataFimDoContrato.slice(0, 4)) - Number(dataReferencia.slice(0, 4))) * 12 +
    (Number(dataFimDoContrato.slice(5, 7)) - Number(dataReferencia.slice(5, 7)));
  const mesesNoIntervalo = Math.min(24, Math.max(6, mesesRestantes));
  return 0.9 + ((mesesNoIntervalo - 6) / 18) * 0.2;
}

/** djb2 da chave texto → seed do mulberry32 (mesma família do seed de propostas). */
function seedDe(chave: string): number {
  let hash = 5381;
  for (const caractere of chave) hash = ((hash << 5) + hash + caractere.codePointAt(0)!) >>> 0;
  return hash;
}

/**
 * Fator volátil do valor de mercado (9.25, item 3.2 do Marco 4): oscilação
 * determinística por jogador+semestre — mesma janela/semestre, mesmo fator
 * em qualquer tela ou serviço; vira no semestre seguinte (as janelas de
 * mercado jan–mar e jul–ago caem cada uma num semestre). Sem Math.random.
 */
export function fatorVolatilidadeDoValor(jogadorId: number, dataReferencia: string): number {
  const ano = dataReferencia.slice(0, 4);
  const semestre = Number(dataReferencia.slice(5, 7)) <= 6 ? 1 : 2;
  const aleatorio = new Aleatorio(seedDe(`${jogadorId}:${ano}:${semestre}`));
  return 1 - AMPLITUDE_VOLATILIDADE + aleatorio.proximo() * (2 * AMPLITUDE_VOLATILIDADE);
}

/** Idade em anos completos na data de referência. */
export function idadeNaData(dataNascimento: string, dataReferencia: string): number {
  const anos = Number(dataReferencia.slice(0, 4)) - Number(dataNascimento.slice(0, 4));
  const antesDoAniversario = dataReferencia.slice(5) < dataNascimento.slice(5) ? 1 : 0;
  return anos - antesDoAniversario;
}

/**
 * Valor de mercado (em unidades monetárias do jogo) de um jogador:
 * cresce com o quadrado do OVR, com o potencial acima do OVR, cai com a idade
 * depois do pico, sobe com a reputação do clube vendedor e oscila ±10% por
 * semestre, de forma determinística por jogador (9.25).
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
    Math.max(0.5, fatorReputacao) *
    fatorVolatilidadeDoValor(jogador.id, dataReferencia);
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
