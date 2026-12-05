export type StatusPartida = "AGENDADA" | "FINALIZADA";

export interface Partida {
  id: number;
  temporadaId: number;
  rodada: number;
  data: string;
  mandanteId: number;
  visitanteId: number;
  golsMandante: number | null;
  golsVisitante: number | null;
  status: StatusPartida;
  seed: number | null;
}

/** Partida a agendar: o resto (gols, status, seed) nasce vazio. */
export interface NovaPartida {
  rodada: number;
  data: string;
  mandanteId: number;
  visitanteId: number;
}
