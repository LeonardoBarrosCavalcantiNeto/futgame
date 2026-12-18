export interface Clube {
  id: number;
  nome: string;
  sigla: string;
  corPrimaria: string;
  corSecundaria: string;
  reputacao: number;
  orcamentoTransferencias: number;
  /** Código externo estável do pack (8.1): club:<pais>:<slug>. Nulo em saves/packs antigos. */
  codigo?: string | null;
  /** Identidade permanente (8.2A): país (FK do catálogo), cidade e estádio. Nulos em saves/packs antigos. */
  paisId?: string | null;
  cidade?: string | null;
  estadioId?: string | null;
}

export type NovoClube = Omit<Clube, "id">;
