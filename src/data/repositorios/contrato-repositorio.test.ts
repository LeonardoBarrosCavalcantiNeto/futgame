import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarContratoRepositorio } from "./contrato-repositorio";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;
  return { banco, repositorio: criarContratoRepositorio(obterBanco) };
}

async function inserirClubeJogador(
  banco: Awaited<ReturnType<typeof criarBancoDeTeste>>,
): Promise<{ clubeId: number; jogadorId: number }> {
  const clube = await banco.execute(
    `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Casa FC", "CAS", "#ff0000", "#ffffff", 50, null],
  );
  const jogador = await banco.execute(
    `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Teste", "2000-01-01", "Brasil", "ATA", "D", 80],
  );
  return {
    clubeId: clube.lastInsertId as number,
    jogadorId: jogador.lastInsertId as number,
  };
}

describe("contrato-repositorio", () => {
  it("cria, busca o ativo e desliga o anterior ao transferir", async () => {
    const { banco, repositorio } = await preparar();
    const { clubeId, jogadorId } = await inserirClubeJogador(banco);

    expect(await repositorio.buscarAtivoDoJogador(jogadorId)).toBeNull();

    const id1 = await repositorio.criarContrato(
      jogadorId,
      clubeId,
      1000,
      "2027-01-01",
      "2028-01-01",
    );
    expect(await repositorio.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      id: id1,
      clubeId,
      salario: 1000,
    });
    expect(await repositorio.listarAtivosDoClube(clubeId)).toHaveLength(1);

    // Novo contrato desliga o anterior.
    const id2 = await repositorio.criarContrato(
      jogadorId,
      clubeId,
      2000,
      "2027-06-01",
      "2029-06-01",
    );
    expect(await repositorio.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      id: id2,
      salario: 2000,
    });
    expect(await repositorio.listarAtivosDoClube(clubeId)).toHaveLength(1);

    await repositorio.encerrarContrato(jogadorId);
    expect(await repositorio.buscarAtivoDoJogador(jogadorId)).toBeNull();
    expect(await repositorio.listarAtivosDoClube(clubeId)).toEqual([]);
  });
});
