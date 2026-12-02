import { describe, it, expect } from "vitest";
import { packSchema } from "./schema-pack";
import packMinimo from "../../packs/pack-minimo.json";
import { FORMACOES } from "../../engine/formacoes";

describe("pack mínimo de teste", () => {
  it("é válido segundo o schema", () => {
    const resultado = packSchema.safeParse(packMinimo);
    if (!resultado.success) console.log(resultado.error.issues);
    expect(resultado.success).toBe(true);
  });

  it("tem ao menos 2 clubes com elenco completo para todas as formações", () => {
    const completos = packMinimo.clubes.filter((clube) => {
      const posicoes: string[] = clube.jogadores.map((j) => j.posicao);
      const contar = (p: string) => posicoes.filter((x) => x === p).length;
      if (posicoes.length < 18 || contar("GOL") < 2) return false;
      return Object.values(FORMACOES).every((vagas) => {
        const exigidas = new Map<string, number>();
        for (const vaga of vagas) {
          exigidas.set(vaga.posicao, (exigidas.get(vaga.posicao) ?? 0) + 1);
        }
        return [...exigidas].every(([posicao, qtd]) => contar(posicao) >= qtd);
      });
    });
    expect(completos.length).toBeGreaterThanOrEqual(2);
  });
});
