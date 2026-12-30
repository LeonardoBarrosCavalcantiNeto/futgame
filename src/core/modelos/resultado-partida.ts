/** Eventos que viram linhas no banco: servem para a artilharia, suspensões e lesões. */
export type TipoEventoGravado =
  "GOL" | "ASSISTENCIA" | "CARTAO_AMARELO" | "CARTAO_VERMELHO" | "SUBSTITUICAO" | "LESAO";

export interface EventoGravado {
  minuto: number;
  tipo: TipoEventoGravado;
  jogadorId: number | null;
  clubeId: number;
  /** Só nas lesões: gravidade e duração sorteadas (dias fora). */
  gravidadeLesao?: "leve" | "moderada" | "grave";
  diasLesao?: number;
}

export interface ResultadoParaGravar {
  golsMandante: number;
  golsVisitante: number;
  seed: number;
  eventos: readonly EventoGravado[];
}
