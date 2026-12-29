import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { TABELAS_PARA_LIMPAR } from "./save-repositorio";

/**
 * Regressão: apagar o conteúdo do slot (recomeçar o jogo) com empréstimo
 * gravado estourava FK ao apagar jogadores/clubes — `emprestimos` não estava
 * na lista de limpeza. Aqui executamos a mesma ordem de DELETEs da lista.
 */
describe("limpeza do slot", () => {
  it("apaga tudo respeitando as FKs, inclusive com empréstimo gravado", async () => {
    const banco = await criarBancoDeTeste();

    async function clube(nome: string): Promise<number> {
      const r = await banco.execute(
        `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", 60, null],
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
    const jogadorId = jogador.lastInsertId as number;

    await banco.execute(
      `INSERT INTO emprestimos
         (jogador_id, clube_origem_id, clube_destino_id, data_inicio, data_fim, meses, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'ATIVO')`,
      [jogadorId, origemId, destinoId, "2027-01-01", "2028-01-01", 12],
    );
    await banco.execute(
      "INSERT INTO escalacoes (clube_id, formacao, titulares, reservas) VALUES ($1, $2, $3, $4)",
      [origemId, "4-3-3", "[]", "[]"],
    );
    await banco.execute("INSERT INTO taticas (clube_id, mentalidade, linhas) VALUES ($1, $2, $3)", [
      destinoId,
      "equilibrada",
      "normais",
    ]);

    // Regressão (FK 787 ao recomeçar): regra de acesso congelada por temporada
    // referencia `temporadas` — precisa sair da limpeza antes dela.
    const competicao = await banco.execute(
      "INSERT INTO competicoes (nome, tipo, nivel) VALUES ('Liga Teste', 'LIGA', 1)",
    );
    const temporada = await banco.execute(
      "INSERT INTO temporadas (competicao_id, ano) VALUES ($1, 2027)",
      [competicao.lastInsertId as number],
    );
    await banco.execute("INSERT INTO regras_acesso_rebaixamento (temporada_id) VALUES ($1)", [
      temporada.lastInsertId as number,
    ]);

    for (const tabela of TABELAS_PARA_LIMPAR) {
      await banco.execute(`DELETE FROM ${tabela}`);
    }

    for (const tabela of ["emprestimos", "jogadores", "clubes", "escalacoes", "taticas"]) {
      const linhas = await banco.select<{ total: number }[]>(
        `SELECT COUNT(*) AS total FROM ${tabela}`,
      );
      expect(linhas[0]?.total).toBe(0);
    }
  });
});
