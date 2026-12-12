import { describe, expect, it } from "vitest";
import { aplicarTatica, fatoresDaTatica, TATICA_PADRAO } from "./tatica";

describe("tatica", () => {
  it("sem tática (padrão), os fatores são todos 1 e a força não muda", () => {
    expect(fatoresDaTatica(TATICA_PADRAO)).toEqual({ goleiro: 1, defesa: 1, meio: 1, ataque: 1 });

    const forca = { goleiro: 70, defesa: 65, meio: 68, ataque: 72 };
    expect(aplicarTatica(forca, TATICA_PADRAO)).toEqual(forca);
  });

  it("defensiva sobe defesa/meio e cai ataque; ofensiva faz o contrário", () => {
    const defensiva = fatoresDaTatica({ mentalidade: "defensiva", linhas: "normais" });
    expect(defensiva.defesa).toBeGreaterThan(1);
    expect(defensiva.ataque).toBeLessThan(1);

    const ofensiva = fatoresDaTatica({ mentalidade: "ofensiva", linhas: "normais" });
    expect(ofensiva.ataque).toBeGreaterThan(1);
    expect(ofensiva.defesa).toBeLessThan(1);
  });

  it("linhas adiantadas sobem meio/ataque; recuadas sobem defesa", () => {
    const adiantadas = fatoresDaTatica({ mentalidade: "equilibrada", linhas: "adiantadas" });
    expect(adiantadas.ataque).toBeGreaterThan(1);
    expect(adiantadas.defesa).toBeLessThan(1);

    const recuadas = fatoresDaTatica({ mentalidade: "equilibrada", linhas: "recuadas" });
    expect(recuadas.defesa).toBeGreaterThan(1);
    expect(recuadas.ataque).toBeLessThan(1);
  });
});
