export type StatusTemporada = "NAO_INICIADA" | "EM_ANDAMENTO" | "ENCERRADA";

export interface Temporada {
  id: number;
  competicaoId: number;
  ano: number;
  status: StatusTemporada;
}
