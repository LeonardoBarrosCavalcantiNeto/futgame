import { describe, expect, it } from "vitest";
import { TATICA_PADRAO } from "../../engine/tatica";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarTaticaRepositorio } from "./tatica-repositorio";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;
  return { banco, repositorio: criarTaticaRepositorio(obterBanco) };
}

async function inserirClube(banco: Awaited<ReturnType<typeof criarBancoDeTeste>>): Promise<number> {
  const { lastInsertId } = await banco.execute(
    `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Casa FC", "CAS", "#ff0000", "#ffffff", 50, null],
  );
  if (lastInsertId === undefined) throw new Error("Sem id inserido.");
  return lastInsertId;
}

describe("tatica-repositorio", () => {
  it("sem tática salva devolve a padrão; salva e troca", async () => {
    const { banco, repositorio } = await preparar();
    const clubeId = await inserirClube(banco);

    expect(await repositorio.buscar(clubeId)).toEqual(TATICA_PADRAO);

    await repositorio.salvar(clubeId, { mentalidade: "ofensiva", linhas: "adiantadas" });
    expect(await repositorio.buscar(clubeId)).toEqual({
      mentalidade: "ofensiva",
      linhas: "adiantadas",
    });

    await repositorio.salvar(clubeId, { mentalidade: "defensiva", linhas: "recuadas" });
    expect(await repositorio.buscar(clubeId)).toEqual({
      mentalidade: "defensiva",
      linhas: "recuadas",
    });
  });

  it("recusa tática inválida", async () => {
    const { banco, repositorio } = await preparar();
    const clubeId = await inserirClube(banco);

    await expect(
      repositorio.salvar(clubeId, {
        mentalidade: "maluca" as never,
        linhas: "normais",
      }),
    ).rejects.toThrow();
  });
});
