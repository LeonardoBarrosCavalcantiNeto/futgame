import { adicionarDias, compararDatas } from "./calendario/datas";
import type { Aleatorio } from "./aleatorio";

export type GravidadeLesao = "leve" | "moderada" | "grave";

/** Faixa de dias fora por gravidade (a duração exata é sorteada dentro da faixa). */
export const FAIXAS_DE_LESAO: Record<GravidadeLesao, { min: number; max: number }> = {
  leve: { min: 3, max: 7 },
  moderada: { min: 10, max: 21 },
  grave: { min: 28, max: 60 },
};

/** Chance de cada gravidade quando a lesão acontece (a maioria é leve). */
export const CHANCE_POR_GRAVIDADE: Record<GravidadeLesao, number> = {
  leve: 0.6,
  moderada: 0.3,
  grave: 0.1,
};

/** Sorteia a gravidade e a duração (dias) de uma lesão. */
export function sortearGravidade(aleatorio: Aleatorio): {
  gravidade: GravidadeLesao;
  dias: number;
} {
  const sorteio = aleatorio.proximo();
  const gravidade: GravidadeLesao =
    sorteio < CHANCE_POR_GRAVIDADE.leve
      ? "leve"
      : sorteio < CHANCE_POR_GRAVIDADE.leve + CHANCE_POR_GRAVIDADE.moderada
        ? "moderada"
        : "grave";
  const faixa = FAIXAS_DE_LESAO[gravidade];
  const dias = faixa.min + Math.floor(aleatorio.proximo() * (faixa.max - faixa.min + 1));
  return { gravidade, dias: Math.min(faixa.max, dias) };
}

export interface LesaoRegistrada {
  jogadorId: number;
  clubeId: number;
  /** Data da partida em que se lesionou (AAAA-MM-DD). */
  data: string;
  gravidade: GravidadeLesao;
  /** Duração sorteada na hora da lesão (dias fora). */
  dias: number;
}

export interface LesionadoAtual {
  jogadorId: number;
  clubeId: number;
  gravidade: GravidadeLesao;
  /** Primeiro dia em que volta a ficar disponível (data da lesão + duração). */
  voltaEm: string;
  /** Dias que ainda faltam na data de referência (0 = volta hoje). */
  diasRestantes: number;
}

/**
 * Quem está lesionado agora: a última lesão de cada jogador, se a data de
 * referência ainda está dentro da janela de recuperação.
 */
export function lesionadosAtuais(
  lesoes: readonly LesaoRegistrada[],
  dataReferencia: string,
): LesionadoAtual[] {
  const ultimaPorJogador = new Map<number, LesaoRegistrada>();
  for (const lesao of lesoes) {
    const atual = ultimaPorJogador.get(lesao.jogadorId);
    if (!atual || compararDatas(lesao.data, atual.data) > 0) {
      ultimaPorJogador.set(lesao.jogadorId, lesao);
    }
  }

  const lesionados: LesionadoAtual[] = [];
  for (const [jogadorId, lesao] of ultimaPorJogador) {
    const voltaEm = adicionarDias(lesao.data, lesao.dias);
    if (compararDatas(dataReferencia, voltaEm) >= 0) continue;
    // Dias restantes até a volta (diferença em dias entre referência e volta).
    const diasRestantes = Math.max(
      0,
      Math.floor(
        (Date.parse(`${voltaEm}T00:00:00Z`) - Date.parse(`${dataReferencia}T00:00:00Z`)) /
          (24 * 60 * 60 * 1000),
      ),
    );
    lesionados.push({
      jogadorId,
      clubeId: lesao.clubeId,
      gravidade: lesao.gravidade,
      voltaEm,
      diasRestantes,
    });
  }
  return lesionados.sort((a, b) => b.diasRestantes - a.diasRestantes || a.jogadorId - b.jogadorId);
}

/** Está lesionado agora (dentro da janela de recuperação)? */
export function estaLesionado(
  lesoes: readonly LesaoRegistrada[],
  dataReferencia: string,
  jogadorId: number,
): boolean {
  return lesionadosAtuais(lesoes, dataReferencia).some((l) => l.jogadorId === jogadorId);
}
