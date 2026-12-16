export type TipoCompeticao = "LIGA" | "COPA";

export interface Competicao {
  id: number;
  nome: string;
  tipo: TipoCompeticao;
  nivel: number | null;
  /** Campos do sistema mundial (pack formato 2); null nos packs legados. */
  formatoId?: string | null;
  paisId?: string | null;
  confederacaoId?: string | null;
  organizadorId?: string | null;
  /** JSON das etapas do pack (materializadas por temporada na abertura). */
  etapasJson?: string | null;
}
