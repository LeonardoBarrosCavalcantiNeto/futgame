import { describe, expect, it } from "vitest";
import { PROPORCAO_CANVAS } from "./desenhar-campo";
import { dimensaoDoCanvas } from "./dimensao-canvas";

describe("dimensaoDoCanvas", () => {
  it("limita pela largura quando o espaço é mais largo que o campo", () => {
    const dimensao = dimensaoDoCanvas(1000, 400);
    expect(dimensao.largura).toBeCloseTo(400 * PROPORCAO_CANVAS);
    expect(dimensao.altura).toBeCloseTo(400);
  });

  it("limita pela altura quando o espaço é mais alto que o campo", () => {
    const dimensao = dimensaoDoCanvas(500, 800);
    expect(dimensao.largura).toBeCloseTo(500);
    expect(dimensao.altura).toBeCloseTo(500 / PROPORCAO_CANVAS);
  });

  it("cresce junto com o espaço disponível", () => {
    const pequena = dimensaoDoCanvas(400, 300);
    const grande = dimensaoDoCanvas(800, 600);
    expect(grande.largura).toBeCloseTo(pequena.largura * 2);
    expect(grande.altura).toBeCloseTo(pequena.altura * 2);
  });

  it("devolve 0x0 para espaço zero ou inválido", () => {
    expect(dimensaoDoCanvas(0, 100)).toEqual({ largura: 0, altura: 0 });
    expect(dimensaoDoCanvas(100, 0)).toEqual({ largura: 0, altura: 0 });
    expect(dimensaoDoCanvas(-10, 100)).toEqual({ largura: 0, altura: 0 });
    expect(dimensaoDoCanvas(Number.NaN, 100)).toEqual({ largura: 0, altura: 0 });
  });
});
