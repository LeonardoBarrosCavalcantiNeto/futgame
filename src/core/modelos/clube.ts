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
}

export type NovoClube = Omit<Clube, "id">;
