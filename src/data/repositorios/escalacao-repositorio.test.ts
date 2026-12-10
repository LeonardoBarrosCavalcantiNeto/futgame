import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarEscalacaoRepositorio } from "./escalacao-repositorio";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;
  return { banco, repositorio: criarEscalacaoRepositorio(obterBanco) };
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

describe("escalacao-repositorio", () => {
  it("salva e busca de volta, e substituir troca a formação", async () => {
    const { banco, repositorio } = await preparar();
    const clubeId = await inserirClube(banco);

    expect(await repositorio.buscar(clubeId)).toBeNull();

    const titulares = Array.from({ length: 11 }, (_, i) => i + 1);
    await repositorio.salvar(clubeId, {
      clubeId,
      formacao: "4-3-3",
      titulares,
      reservas: [12, 13],
    });

    expect(await repositorio.buscar(clubeId)).toEqual({
      clubeId,
      formacao: "4-3-3",
      titulares,
      reservas: [12, 13],
    });

    await repositorio.salvar(clubeId, {
      clubeId,
      formacao: "3-5-2",
      titulares: [...titulares].reverse(),
      reservas: [],
    });

    expect(await repositorio.buscar(clubeId)).toEqual({
      clubeId,
      formacao: "3-5-2",
      titulares: [...titulares].reverse(),
      reservas: [],
    });
  });

  it("recusa formação inválida, titulares != 11 e jogador repetido", async () => {
    const { banco, repositorio } = await preparar();
    const clubeId = await inserirClube(banco);

    await expect(
      repositorio.salvar(clubeId, {
        clubeId,
        formacao: "9-9-9" as never,
        titulares: Array.from({ length: 11 }, (_, i) => i + 1),
        reservas: [],
      }),
    ).rejects.toThrow();

    await expect(
      repositorio.salvar(clubeId, {
        clubeId,
        formacao: "4-3-3",
        titulares: [1, 2, 3],
        reservas: [],
      }),
    ).rejects.toThrow();

    await expect(
      repositorio.salvar(clubeId, {
        clubeId,
        formacao: "4-3-3",
        titulares: [1, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        reservas: [],
      }),
    ).rejects.toThrow();
  });
});
