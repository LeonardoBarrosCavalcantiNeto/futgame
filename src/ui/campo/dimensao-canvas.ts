import { PROPORCAO_CANVAS } from "./desenhar-campo";

export interface DimensaoCanvas {
  largura: number;
  altura: number;
}

/**
 * Maior tamanho que cabe no espaço disponível mantendo a proporção do campo
 * (largura não maior que o espaço, altura não maior que o espaço).
 * Espaço zero ou inválido devolve 0x0: nesse caso nada é desenhado.
 */
export function dimensaoDoCanvas(
  larguraDisponivel: number,
  alturaDisponivel: number,
): DimensaoCanvas {
  if (
    !Number.isFinite(larguraDisponivel) ||
    !Number.isFinite(alturaDisponivel) ||
    larguraDisponivel <= 0 ||
    alturaDisponivel <= 0
  ) {
    return { largura: 0, altura: 0 };
  }
  const largura = Math.min(larguraDisponivel, alturaDisponivel * PROPORCAO_CANVAS);
  return { largura, altura: largura / PROPORCAO_CANVAS };
}
