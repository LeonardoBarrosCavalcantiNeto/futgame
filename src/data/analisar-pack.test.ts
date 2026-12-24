import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import type { Pack } from "../core/pack/schema-pack";
import { analisarPack } from "./analisar-pack";

/** Pack de desenvolvimento com manifesto, como um arquivo .json enviado pelo usuário. */
function packComManifesto(): Pack {
  const pack = structuredClone(gerarPackDesenvolvimento(1)) as Pack;
  pack.manifesto = { id: "pack:teste:dev", versao: "1.0.0", nome: "Pack Dev" };
  return pack;
}

describe("analisarPack (pack do disco, 9.3)", () => {
  it("pack válido devolve preview (nome/versão/competições/contagens) sem escrever nada", async () => {
    const pack = packComManifesto();
    const resultado = await analisarPack(JSON.stringify(pack));

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.nome).toBe("Pack Dev");
    expect(resultado.versao).toBe("1.0.0");
    expect(resultado.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(resultado.competicoes).toEqual(pack.competicoes.map((c) => c.nome));
    expect(resultado.clubes).toBe(pack.clubes.length);
    expect(resultado.jogadores).toBe(pack.clubes.reduce((soma, c) => soma + c.jogadores.length, 0));
    expect(resultado.pack.clubes.length).toBe(pack.clubes.length);
  });

  it("JSON quebrado é recusado na estrutura, com detalhe legível", async () => {
    const resultado = await analisarPack("{isto não é json");

    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.estagio).toBe("estrutura");
    expect(resultado.detalhes[0]?.mensagem).toContain("JSON válido");
  });

  it("manifesto inválido é recusado no estágio manifesto", async () => {
    const pack = packComManifesto();
    pack.manifesto = { id: "pack-errado", versao: "1.0", nome: "Pack Dev" };

    const resultado = await analisarPack(JSON.stringify(pack));

    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.estagio).toBe("manifesto");
    expect(resultado.detalhes.length).toBeGreaterThan(0);
  });

  it("checksum divergente é recusado no manifesto, sem preview utilizável", async () => {
    const pack = packComManifesto();
    pack.manifesto = { ...pack.manifesto!, checksum: "0".repeat(64) };

    const resultado = await analisarPack(JSON.stringify(pack));

    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.estagio).toBe("manifesto");
    expect(resultado.detalhes[0]?.campo).toBe("manifesto.checksum");
  });

  it("referência quebrada (clube em competição inexistente) cai na estrutura", async () => {
    const pack = packComManifesto();
    pack.clubes[0]!.competicao = "Competição Que Não Existe";

    const resultado = await analisarPack(JSON.stringify(pack));

    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.estagio).toBe("estrutura");
  });
});
