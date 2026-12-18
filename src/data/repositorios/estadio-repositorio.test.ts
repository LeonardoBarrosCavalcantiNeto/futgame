import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { clubeRepositorio } from "./clube-repositorio";
import { criarEstadioRepositorio } from "./estadio-repositorio";
import type { NovoClube } from "../../core/modelos/clube";

describe("criarEstadioRepositorio (8.2A)", () => {
  it("insere, busca por id e lê o estádio do clube", async () => {
    const banco = await criarBancoDeTeste();
    const estadios = criarEstadioRepositorio(async () => banco);

    await estadios.inserir({
      id: "stadium:brasil:arena-a",
      nome: "Arena A",
      cidade: "Cidade A",
      capacidade: 40000,
    });
    expect((await estadios.buscarPorId("stadium:brasil:arena-a"))?.nome).toBe("Arena A");
    expect(await estadios.buscarPorId("stadium:brasil:inexistente")).toBeNull();

    const clube: NovoClube = {
      nome: "Clube A",
      sigla: "CLA",
      corPrimaria: "#ff0000",
      corSecundaria: "#ffffff",
      reputacao: 70,
      orcamentoTransferencias: 0,
      paisId: null,
      cidade: "Cidade A",
      estadioId: "stadium:brasil:arena-a",
    };
    const clubeId = await clubeRepositorio.inserir(clube, banco);

    const doClube = await estadios.buscarDoClube(clubeId);
    expect(doClube).toEqual({
      id: "stadium:brasil:arena-a",
      nome: "Arena A",
      cidade: "Cidade A",
      capacidade: 40000,
    });
    // Clube sem estádio não estoura: devolve null.
    const semEstadio = await clubeRepositorio.inserir(
      {
        ...clube,
        nome: "Clube B",
        sigla: "CLB",
        cidade: null,
        estadioId: null,
      },
      banco,
    );
    expect(await estadios.buscarDoClube(semEstadio)).toBeNull();
  });

  it("re-insere o mesmo id sem duplicar (idempotente por código de pack)", async () => {
    const banco = await criarBancoDeTeste();
    const estadios = criarEstadioRepositorio(async () => banco);

    await estadios.inserir({
      id: "stadium:brasil:arena-a",
      nome: "Arena A",
      cidade: null,
      capacidade: null,
    });
    await estadios.inserir({
      id: "stadium:brasil:arena-a",
      nome: "Arena A Renomeada",
      cidade: "Cidade A",
      capacidade: 41000,
    });

    expect(await estadios.listar()).toEqual([
      {
        id: "stadium:brasil:arena-a",
        nome: "Arena A Renomeada",
        cidade: "Cidade A",
        capacidade: 41000,
      },
    ]);
  });

  it("clube lido do banco carrega a identidade permanente (país, cidade, estádio)", async () => {
    const banco = await criarBancoDeTeste();
    await banco.execute("INSERT INTO paises (id, nome) VALUES ('brasil', 'Brasil')");
    await banco.execute(
      "INSERT INTO estadios (id, nome, cidade, capacidade) VALUES ('stadium:brasil:arena-a', 'Arena A', 'Cidade A', 40000)",
    );

    const clubeId = await clubeRepositorio.inserir(
      {
        nome: "Clube A",
        sigla: "CLA",
        corPrimaria: "#ff0000",
        corSecundaria: "#ffffff",
        reputacao: 70,
        orcamentoTransferencias: 0,
        paisId: "brasil",
        cidade: "Cidade A",
        estadioId: "stadium:brasil:arena-a",
      },
      banco,
    );

    const clube = await clubeRepositorio.buscarPorId(clubeId, banco);
    expect(clube).toMatchObject({
      paisId: "brasil",
      cidade: "Cidade A",
      estadioId: "stadium:brasil:arena-a",
    });
  });
});
