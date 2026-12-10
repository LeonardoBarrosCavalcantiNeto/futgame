export type FormacaoSalva = "4-3-3" | "4-4-2" | "4-2-3-1" | "3-5-2";

/** Escalação gravada no banco: formação + ids dos jogadores (titulares na ordem das vagas). */
export interface EscalacaoSalva {
  clubeId: number;
  formacao: FormacaoSalva;
  titulares: number[];
  reservas: number[];
}
