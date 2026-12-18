/**
 * Convenções de código externo estável do pack (Marco 8, 8.1a): ver
 * `Documentação/CONTRATO_DE_DADOS_PACK.md`. O código identifica a entidade no
 * mundo do pack — nunca é o nome de exibição nem depende do vínculo atual
 * (clube/contrato do jogador).
 */

const SEGMENTO = "[a-z0-9]+(?:-[a-z0-9]+)*";

/** Slug canônico: minúsculas, `[a-z0-9]`, palavras separadas por um hífen. */
export const SLUG_REGEX = new RegExp(`^${SEGMENTO}$`);

/** Clube: `club:<pais>:<slug>` (ex.: `club:brasil:flamengo`). */
export const CODIGO_CLUBE_REGEX = new RegExp(`^club:${SEGMENTO}:${SEGMENTO}$`);

/**
 * Jogador: `player:<slug>`, com identidade própria — sem clube nem
 * nacionalidade no código, para sobreviver a transferências (ex.:
 * `player:carlos-almeida-2004`, `player:gerado-000123`).
 */
export const CODIGO_JOGADOR_REGEX = new RegExp(`^player:${SEGMENTO}$`);

/** Manifesto do pack: `pack:<pais>:<slug>` (ex.: `pack:brasil:padrao`). */
export const CODIGO_PACK_REGEX = new RegExp(`^pack:${SEGMENTO}:${SEGMENTO}$`);

/**
 * Estádio: `stadium:<pais>:<slug>` (ex.: `stadium:brasil:maracana`). Entidade
 * própria (8.2A), reusável por N clubes — o vínculo vive em `clubes.estadio_id`.
 */
export const CODIGO_ESTADIO_REGEX = new RegExp(`^stadium:${SEGMENTO}:${SEGMENTO}$`);

/**
 * Converte texto livre para a forma canônica de slug: minúsculas, sem acentos
 * (NFC + NFD sem sinais diacríticos), trechos fora de `[a-z0-9]` viram um
 * único hífen e hífens das bordas são removidos. Ex.: `"São Paulo FC!"` →
 * `"sao-paulo-fc"`. Não valida: o resultado pode ficar vazio para texto sem
 * letras/números — quem monta o código confere com as regexes acima.
 */
export function normalizarSlug(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Código externo de clube a partir do país e do nome/slug de exibição. */
export function montarCodigoClube(pais: string, nome: string): string {
  return `club:${normalizarSlug(pais)}:${normalizarSlug(nome)}`;
}

/** Código externo de jogador a partir do seu slug/sequencial próprio. */
export function montarCodigoJogador(slug: string): string {
  return `player:${normalizarSlug(slug)}`;
}

/** Código (id) do manifesto a partir do país e do slug do pack. */
export function montarCodigoPack(pais: string, slug: string): string {
  return `pack:${normalizarSlug(pais)}:${normalizarSlug(slug)}`;
}

/** Código externo de estádio a partir do país e do nome do estádio. */
export function montarCodigoEstadio(pais: string, nome: string): string {
  return `stadium:${normalizarSlug(pais)}:${normalizarSlug(nome)}`;
}

export function ehSlugValido(slug: string): boolean {
  return SLUG_REGEX.test(slug);
}

export function ehCodigoClubeValido(codigo: string): boolean {
  return CODIGO_CLUBE_REGEX.test(codigo);
}

export function ehCodigoJogadorValido(codigo: string): boolean {
  return CODIGO_JOGADOR_REGEX.test(codigo);
}

export function ehCodigoPackValido(codigo: string): boolean {
  return CODIGO_PACK_REGEX.test(codigo);
}

export function ehCodigoEstadioValido(codigo: string): boolean {
  return CODIGO_ESTADIO_REGEX.test(codigo);
}
