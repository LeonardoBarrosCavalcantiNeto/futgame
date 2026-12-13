import { describe, expect, it } from "vitest";
import { calcularFadiga, fatorDaFadiga } from "./fadiga";

describe("fadiga", () => {
  it("quem joga tudo fica exausto; quem descansa, recupera", () => {
    const titular = calcularFadiga([
      { rodada: 1, minutos: 90 },
      { rodada: 2, minutos: 90 },
      { rodada: 3, minutos: 90 },
      { rodada: 4, minutos: 90 },
    ]);
    const descansado = calcularFadiga([
      { rodada: 1, minutos: 90 },
      { rodada: 2, minutos: 0 },
      { rodada: 3, minutos: 0 },
      { rodada: 4, minutos: 0 },
    ]);

    expect(titular).toBeGreaterThan(80);
    expect(descansado).toBeLessThan(25);
    expect(descansado).toBeLessThan(titular);
    expect(fatorDaFadiga(titular)).toBeLessThan(fatorDaFadiga(descansado));
    expect(fatorDaFadiga(0)).toBe(1);
  });

  it("sem partidas, fadiga zero", () => {
    expect(calcularFadiga([])).toBe(0);
  });
});
