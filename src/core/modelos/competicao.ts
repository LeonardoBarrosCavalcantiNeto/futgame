export type TipoCompeticao = "LIGA" | "COPA";

export interface Competicao {
  id: number;
  nome: string;
  tipo: TipoCompeticao;
  nivel: number | null;
}
