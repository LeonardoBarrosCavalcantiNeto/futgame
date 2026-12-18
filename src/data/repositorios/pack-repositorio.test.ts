import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarPackRepositorio } from "./pack-repositorio";
import type { Pack } from "../../core/pack/schema-pack";

const packComManifesto = {
  formato: 1,
  manifesto: {
    id: "pack:brasil:padrao",
    versao: "1.0.0",
    nome: "Brasil — padrão",
    dependencias: [],
  },
  nome: "Brasil",
  competicoes: [{ nome: "Série A", tipo: "LIGA", nivel: 1 }],
  clubes: [],
} as unknown as Pack;

describe("criarPackRepositorio (packs_aplicados, 8.1)", () => {
  it("registra o manifesto do pack e lê de volta", async () => {
    const banco = await criarBancoDeTeste();
    const repositorio = criarPackRepositorio(async () => banco);
    await repositorio.registrar(packComManifesto, "2026-12-18T10:00:00.000Z");

    expect(await repositorio.listar()).toEqual([
      {
        id: "pack:brasil:padrao",
        versao: "1.0.0",
        nome: "Brasil — padrão",
        checksum: null,
        aplicadoEm: "2026-12-18T10:00:00.000Z",
      },
    ]);
    expect((await repositorio.buscarPorId("pack:brasil:padrao"))?.versao).toBe("1.0.0");
    expect(await repositorio.buscarPorId("pack:brasil:outro")).toBeNull();
  });

  it("re-registrar o mesmo pack é idempotente por id (atualiza a versão)", async () => {
    const banco = await criarBancoDeTeste();
    const repositorio = criarPackRepositorio(async () => banco);
    await repositorio.registrar(packComManifesto, "2026-12-18T10:00:00.000Z");

    const atualizado = {
      ...packComManifesto,
      manifesto: { ...packComManifesto.manifesto, versao: "1.1.0" },
    } as unknown as Pack;
    await repositorio.registrar(atualizado, "2026-12-18T11:00:00.000Z");

    const aplicados = await repositorio.listar();
    expect(aplicados).toHaveLength(1);
    expect(aplicados[0]?.versao).toBe("1.1.0");
  });

  it("pack sem manifesto (formato 1/2 antigos) não registra nada", async () => {
    const banco = await criarBancoDeTeste();
    const repositorio = criarPackRepositorio(async () => banco);
    await repositorio.registrar({ formato: 1, nome: "Antigo" } as Pack, "2026-12-18T10:00:00.000Z");
    expect(await repositorio.listar()).toEqual([]);
  });
});
