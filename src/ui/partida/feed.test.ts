import { describe, expect, it } from "vitest";
import { estiloDoEvento } from "./feed";

describe("estiloDoEvento", () => {
  it("tem cor e ícone para os tipos principais", () => {
    expect(estiloDoEvento("GOL")).toMatchObject({ icone: "●", destaque: true });
    expect(estiloDoEvento("FALTA").icone).toBe("●");
    expect(estiloDoEvento("ESCANTEIO").icone).toBe("●");
    expect(estiloDoEvento("SUBSTITUICAO").icone).toBe("●");
    expect(estiloDoEvento("CARTAO_AMARELO").icone).toBe("■");
    expect(estiloDoEvento("CARTAO_AMARELO").cor).toBe("#facc15");
  });
});
