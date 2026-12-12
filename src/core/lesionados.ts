import { adicionarDias, compararDatas } from "./calendario/datas";

/** Dias que o jogador fica fora após uma lesão (fixo por enquanto). */
export const DIAS_DE_LESAO = 14;

export interface LesaoRegistrada {
  jogadorId: number;
  clubeId: number;
  /** Data da partida em que se lesionou (AAAA-MM-DD). */
  data: string;
}

export interface LesionadoAtual {
  jogadorId: number;
  clubeId: number;
  /** Primeiro dia em que volta a ficar disponível (data da lesão + DIAS_DE_LESAO). */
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
    const voltaEm = adicionarDias(lesao.data, DIAS_DE_LESAO);
    if (compararDatas(dataReferencia, voltaEm) >= 0) continue;
    // Dias restantes até a volta (diferença em dias entre referência e volta).
    const diasRestantes = Math.max(
      0,
      Math.floor(
        (Date.parse(`${voltaEm}T00:00:00Z`) - Date.parse(`${dataReferencia}T00:00:00Z`)) /
          (24 * 60 * 60 * 1000),
      ),
    );
    lesionados.push({ jogadorId, clubeId: lesao.clubeId, voltaEm, diasRestantes });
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
