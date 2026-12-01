export const VELOCIDADES = [1, 2, 4, 8] as const;
export type Velocidade = (typeof VELOCIDADES)[number];

/** Maior intervalo real (ms) que conta de um quadro para o outro. */
export const SALTO_MAXIMO_MS = 100;

/** Novo tempo da partida (ms no 1x) depois de passar `deltaRealMs` de tempo real. */
export function avancarTempo(
  tempoMs: number,
  deltaRealMs: number,
  velocidade: number,
  pausado: boolean,
  duracaoMs: number,
): number {
  if (pausado) return tempoMs;
  const delta = Math.min(Math.max(deltaRealMs, 0), SALTO_MAXIMO_MS);
  return Math.min(duracaoMs, tempoMs + delta * velocidade);
}

export interface EstadoDoRelogio {
  tempoMs: number;
  /** Quanto falta do intervalo, em ms de partida (zero quando não há intervalo em andamento). */
  esperaMs: number;
  intervaloFeito: boolean;
}

export const RELOGIO_INICIAL: EstadoDoRelogio = { tempoMs: 0, esperaMs: 0, intervaloFeito: false };

export interface ParadaDoRelogio {
  /** Instante da partida (ms no 1x) em que o relógio para. */
  tempoMs: number;
  /** Duração da parada, em ms de partida. */
  esperaMs: number;
}

/** Como `avancarTempo`, mas parando uma vez na `parada` (o intervalo) pelo tempo combinado. */
export function avancarRelogio(
  estado: EstadoDoRelogio,
  deltaRealMs: number,
  velocidade: number,
  pausado: boolean,
  duracaoMs: number,
  parada: ParadaDoRelogio | null,
): EstadoDoRelogio {
  if (pausado) return estado;

  if (estado.esperaMs > 0) {
    const delta = Math.min(Math.max(deltaRealMs, 0), SALTO_MAXIMO_MS) * velocidade;
    return { ...estado, esperaMs: Math.max(0, estado.esperaMs - delta) };
  }

  const novoTempo = avancarTempo(estado.tempoMs, deltaRealMs, velocidade, false, duracaoMs);
  if (
    parada &&
    !estado.intervaloFeito &&
    estado.tempoMs < parada.tempoMs &&
    novoTempo >= parada.tempoMs
  ) {
    return { tempoMs: parada.tempoMs, esperaMs: parada.esperaMs, intervaloFeito: true };
  }
  return { ...estado, tempoMs: novoTempo };
}
