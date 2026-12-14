import { describe, expect, it } from "vitest";
import { mensagemAmigavelDeSave } from "./servico-jogo";

describe("mensagemAmigavelDeSave", () => {
  it("slot vazio e versão mais nova mantêm a mensagem clara", () => {
    expect(mensagemAmigavelDeSave(new Error("O slot 2 está vazio."))).toBe("Este slot está vazio.");
    const versao = "Este save foi criado por uma versão mais nova do jogo.";
    expect(mensagemAmigavelDeSave(new Error(versao))).toBe(versao);
  });

  it("save incompleto orienta a apagar o slot", () => {
    expect(mensagemAmigavelDeSave(new Error("O save não tem clube."))).toContain("Apague o slot");
  });

  it("erro desconhecido de banco vira orientação genérica, sem jargão", () => {
    const mensagem = mensagemAmigavelDeSave(
      new Error("error returned from database: (code: 787) FOREIGN KEY constraint failed"),
    );
    expect(mensagem).toContain("corrompido");
    expect(mensagem).not.toContain("FOREIGN KEY");
    expect(mensagemAmigavelDeSave("qualquer coisa")).toContain("corrompido");
  });
});
