/**
 * Estádio como entidade própria (Marco 8, 8.2A): id estável de pack (código
 * externo, ex.: `stadium:brasil:maracana`), reusável por N clubes — o vínculo
 * vive em `clubes.estadio_id`. Nulo/cidade/capacidade opcionais para packs
 * que não informam tudo.
 */
export interface Estadio {
  id: string;
  nome: string;
  cidade: string | null;
  capacidade: number | null;
}
