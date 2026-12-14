import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarEmprestimoRepositorio } from "./emprestimo-repositorio";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;

  async function clube(nome: string): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", 50, null],
    );
    return r.lastInsertId as number;
  }
  const origemId = await clube("Origem FC");
  const destinoId = await clube("Destino FC");
  const jogador = await banco.execute(
    `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Emprestado", "2000-01-01", "Brasil", "ATA", "D", 80],
  );
  return {
    banco,
    repositorio: criarEmprestimoRepositorio(obterBanco),
    origemId,
    destinoId,
    jogadorId: jogador.lastInsertId as number,
  };
}

describe("emprestimo-repositorio", () => {
  it("cria, busca o ativo e recusa segundo empréstimo simultâneo", async () => {
    const { repositorio, origemId, destinoId, jogadorId } = await preparar();

    const id = await repositorio.criarEmprestimo({
      jogadorId,
      clubeOrigemId: origemId,
      clubeDestinoId: destinoId,
      dataInicio: "2027-01-01",
      meses: 12,
      opcaoDeCompra: true,
      valorOpcao: 500000,
    });

    expect(await repositorio.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      id,
      meses: 12,
      opcaoDeCompra: true,
      valorOpcao: 500000,
      status: "ATIVO",
    });

    await expect(
      repositorio.criarEmprestimo({
        jogadorId,
        clubeOrigemId: origemId,
        clubeDestinoId: destinoId,
        dataInicio: "2027-02-01",
        meses: 6,
        opcaoDeCompra: false,
        valorOpcao: null,
      }),
    ).rejects.toThrow();

    await repositorio.atualizarStatus(id, "DEVOLVIDO");
    expect(await repositorio.buscarAtivoDoJogador(jogadorId)).toBeNull();
  });
});
