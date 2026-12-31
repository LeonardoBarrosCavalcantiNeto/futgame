import type { ModeloDeCalendario } from "../calendario/calendario-temporada";

export type TipoCompeticao = "LIGA" | "COPA" | "ESTADUAL";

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
  /**
   * Regulamento de acesso/rebaixamento da liga (8.3, migração 013): vem do
   * pack/molde e é congelado por temporada na abertura. Nulo nos packs
   * legados — o acesso usa as quantidades fixas do caminho legado.
   */
  sobem?: number | null;
  descem?: number | null;
  /**
   * Estadual (9.27): nome da liga de destino das vagas para clubes sem
   * divisão (quantidade no `sobem`). Nulo fora dos estaduais declarados.
   */
  classificaPara?: string | null;
  /**
   * Modelo de calendário (9.48): vem do país da competição no pack
   * (`pais.modelo`), persistido na importação. Ausente/nulo = `ano-civil`.
   */
  modelo?: ModeloDeCalendario | null;
  /**
   * Rodadas no meio de semana (9.60): declaradas no pack por competição e
   * persistidas na importação. Ausente/0 = ritmo semanal puro.
   */
  rodadasMeioSemana?: number | null;
}
