/** Eventos que viram linhas no banco: servem para a artilharia e para as suspensões. */
export type TipoEventoGravado = "GOL" | "CARTAO_AMARELO" | "CARTAO_VERMELHO" | "SUBSTITUICAO";

export interface EventoGravado {
  minuto: number;
  tipo: TipoEventoGravado;
  jogadorId: number | null;
  clubeId: number;
}

export interface ResultadoParaGravar {
  golsMandante: number;
  golsVisitante: number;
  seed: number;
  eventos: readonly EventoGravado[];
}
