import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import type { Pack } from "../core/pack/schema-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import type { Banco } from "./banco";
import {
  ErroDeImportacao,
  importarPackOrquestrado,
  validarPackOrquestrado,
} from "./orquestrador-de-pack";

/** Pack de desenvolvimento com manifesto e códigos externos estáveis. */
function packComManifesto(): Pack {
  const pack = structuredClone(gerarPackDesenvolvimento(1)) as Pack;
  pack.manifesto = { id: "pack:teste:dev", versao: "1.0.0", nome: "Pack Dev" };
  let jogador = 0;
  pack.clubes.forEach((clube, i) => {
    clube.codigo = `club:teste:c${i}`;
    for (const j of clube.jogadores) j.codigo = `player:j${jogador++}`;
  });
  return pack;
}

async function contar(banco: Banco, tabela: string): Promise<number> {
  const linhas = await banco.select<{ total: number }[]>(`SELECT COUNT(*) AS total FROM ${tabela}`);
  return linhas[0]?.total ?? 0;
}

describe("orquestrador de pack (8.5-1)", () => {
  it("importa válido e devolve relatório com manifesto, checksum e contagens", async () => {
    const banco = await criarBancoDeTeste();
    const relatorio = await importarPackOrquestrado(banco, packComManifesto());

    expect(relatorio.manifesto).toEqual({ id: "pack:teste:dev", versao: "1.0.0" });
    expect(relatorio.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(relatorio.competicoes).toBe(2);
    expect(relatorio.clubes).toBe(40);
    expect(relatorio.jogadores).toBeGreaterThan(0);
    expect(await contar(banco, "clubes")).toBe(40);
    expect(await contar(banco, "packs_aplicados")).toBe(1);
  });

  it("checksum calculado é reproduzível: declará-lo importa; divergir, recusa sem escrever", async () => {
    const banco1 = await criarBancoDeTeste();
    const primeiro = await importarPackOrquestrado(banco1, packComManifesto());

    const comChecksum = packComManifesto();
    comChecksum.manifesto = { ...comChecksum.manifesto!, checksum: primeiro.checksum };
    // Mesma ordem embaralhada das chaves não muda o checksum (JSON estável).
    const banco2 = await criarBancoDeTeste();
    await expect(importarPackOrquestrado(banco2, comChecksum)).resolves.toMatchObject({
      checksum: primeiro.checksum,
    });

    const divergente = packComManifesto();
    divergente.manifesto = { ...divergente.manifesto!, checksum: "0".repeat(64) };
    const banco3 = await criarBancoDeTeste();
    const erro = await importarPackOrquestrado(banco3, divergente).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    expect((erro as ErroDeImportacao).estagio).toBe("manifesto");
    expect((erro as ErroDeImportacao).detalhes[0]).toMatchObject({
      arquivo: "manifesto",
      campo: "manifesto.checksum",
    });
    expect(await contar(banco3, "clubes")).toBe(0);
  });

  it("manifesto inválido recusa no estágio manifesto, com arquivo/campo, sem tocar o banco", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComManifesto();
    pack.manifesto = { id: "manifesto-sem-namespace", versao: "1.0", nome: "X" };

    const erro = await importarPackOrquestrado(banco, pack).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    const falha = erro as ErroDeImportacao;
    expect(falha.estagio).toBe("manifesto");
    expect(falha.detalhes.length).toBeGreaterThan(0);
    expect(falha.detalhes[0]).toMatchObject({ arquivo: "manifesto" });
    expect(await contar(banco, "clubes")).toBe(0);
    expect(await contar(banco, "competicoes")).toBe(0);
  });

  it("estrutura inválida no meio do pack recusa com campo e não deixa dado parcial", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComManifesto();
    // Erro longe do início do arquivo: se validasse escrevendo, sobraria dado.
    pack.clubes[39]!.corPrimaria = "azul";

    const erro = await importarPackOrquestrado(banco, pack).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    const falha = erro as ErroDeImportacao;
    expect(falha.estagio).toBe("estrutura");
    expect(falha.detalhes.some((d) => d.campo === "clubes.39.corPrimaria")).toBe(true);
    expect(falha.detalhes[0]).toMatchObject({ arquivo: "pack.json" });
    expect(await contar(banco, "clubes")).toBe(0);
    expect(await contar(banco, "competicoes")).toBe(0);
    expect(await contar(banco, "packs_aplicados")).toBe(0);
  });

  it("código externo já existente no banco é detectado e nada novo entra", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackOrquestrado(banco, packComManifesto());
    const clubesAntes = await contar(banco, "clubes");

    const erro = await importarPackOrquestrado(banco, packComManifesto()).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    expect((erro as ErroDeImportacao).estagio).toBe("aplicacao");
    expect((erro as ErroDeImportacao).message).toMatch(/club:teste:c0|Já existem competições/);
    expect(await contar(banco, "clubes")).toBe(clubesAntes);
  });

  it("pack sem manifesto (legado) importa e o relatório o declara nulo", async () => {
    const banco = await criarBancoDeTeste();
    const relatorio = await importarPackOrquestrado(banco, gerarPackDesenvolvimento(1));
    expect(relatorio.manifesto).toBeNull();
    expect(relatorio.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(await contar(banco, "packs_aplicados")).toBe(0);
  });

  it("validação pura separa estágios sem banco", async () => {
    await expect(validarPackOrquestrado("não é um objeto")).rejects.toBeInstanceOf(
      ErroDeImportacao,
    );
    await expect(validarPackOrquestrado(packComManifesto())).resolves.toMatchObject({
      pack: { formato: 1 },
    });
  });
});
