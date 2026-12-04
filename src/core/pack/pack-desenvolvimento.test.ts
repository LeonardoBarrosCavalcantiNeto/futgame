import { describe, expect, it } from "vitest";
import packDesenvolvimento from "../../packs/pack-desenvolvimento.json";
import { packSchema } from "./schema-pack";

describe("pack de desenvolvimento", () => {
  it("é válido segundo o schema", () => {
    const resultado = packSchema.safeParse(packDesenvolvimento);
    if (!resultado.success) console.log(resultado.error.issues);
    expect(resultado.success).toBe(true);
  });

  it("tem a Série A e a Série B com 20 clubes cada, 20 jogadores por clube", () => {
    for (const competicao of ["Série A", "Série B"]) {
      const clubes = packDesenvolvimento.clubes.filter((c) => c.competicao === competicao);
      expect(clubes).toHaveLength(20);
      for (const clube of clubes) {
        expect(clube.jogadores).toHaveLength(20);
      }
    }
  });
});
