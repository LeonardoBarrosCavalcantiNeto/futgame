import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { criarInstrucaoJogadorRepositorio } from "./repositorios/instrucao-jogador-repositorio";

describe("instruções individuais — repositório (9.17)", () => {
  it("define, troca, apaga e lista só do clube do contrato ativo", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;

    const comp = await banco.execute(
      "INSERT INTO competicoes (nome, tipo, nivel) VALUES ('Série A', 'LIGA', 1)",
    );
    const compId = comp.lastInsertId as number;
    async function clube(nome: string): Promise<number> {
      const r = await banco.execute(
        `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", 70, compId],
      );
      return r.lastInsertId as number;
    }
    const clubeA = await clube("Clube A");
    const clubeB = await clube("Clube B");

    const contratos = criarContratoRepositorio(obterBanco);
    async function jogador(nome: string, clubeId: number): Promise<number> {
      const j = await banco.execute(
        `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [nome, "2000-01-01", "Brasil", "MC", "D", 80],
      );
      const id = j.lastInsertId as number;
      await contratos.criarContrato(id, clubeId, 5000, "2027-01-01", "2029-01-01");
      return id;
    }
    const doA = await jogador("Do A", clubeA);
    const doB = await jogador("Do B", clubeB);

    const repositorio = criarInstrucaoJogadorRepositorio(obterBanco);
    await repositorio.definir(doA, "adiantado");
    await repositorio.definir(doB, "segurado");
    expect(await repositorio.buscarDoJogador(doA)).toBe("adiantado");
    expect([...(await repositorio.listarDoClube(clubeA))]).toEqual([[doA, "adiantado"]]);
    expect([...(await repositorio.listarDoClube(clubeB))]).toEqual([[doB, "segurado"]]);

    // Troca (upsert) e remoção.
    await repositorio.definir(doA, "segurado");
    expect(await repositorio.buscarDoJogador(doA)).toBe("segurado");
    await repositorio.definir(doA, null);
    expect(await repositorio.buscarDoJogador(doA)).toBeNull();
    expect((await repositorio.listarDoClube(clubeA)).size).toBe(0);
  });
});
