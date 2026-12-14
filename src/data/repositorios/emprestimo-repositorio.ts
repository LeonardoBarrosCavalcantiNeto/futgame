import {
  dataFimDoEmprestimo,
  validarEmprestimo,
  type DuracaoEmprestimo,
  type Emprestimo,
} from "../../core/mercado/emprestimo";
import type { Banco } from "../banco";
import { getDb } from "../db";

interface LinhaEmprestimo {
  id: number;
  jogador_id: number;
  clube_origem_id: number;
  clube_destino_id: number;
  data_inicio: string;
  data_fim: string;
  meses: DuracaoEmprestimo;
  opcao_de_compra: number;
  valor_opcao: number | null;
  status: Emprestimo["status"];
}

function paraEmprestimo(linha: LinhaEmprestimo): Emprestimo {
  return {
    id: linha.id,
    jogadorId: linha.jogador_id,
    clubeOrigemId: linha.clube_origem_id,
    clubeDestinoId: linha.clube_destino_id,
    dataInicio: linha.data_inicio,
    dataFim: linha.data_fim,
    meses: linha.meses,
    opcaoDeCompra: linha.opcao_de_compra === 1,
    valorOpcao: linha.valor_opcao,
    status: linha.status,
  };
}

/** Repositório de empréstimos. */
export function criarEmprestimoRepositorio(obterBanco: () => Promise<Banco>) {
  const colunas =
    "id, jogador_id, clube_origem_id, clube_destino_id, data_inicio, data_fim, meses, opcao_de_compra, valor_opcao, status";

  async function buscarAtivoDoJogador(jogadorId: number): Promise<Emprestimo | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaEmprestimo[]>(
      `SELECT ${colunas} FROM emprestimos WHERE jogador_id = $1 AND status = 'ATIVO' ORDER BY id DESC LIMIT 1`,
      [jogadorId],
    );
    return linhas[0] ? paraEmprestimo(linhas[0]) : null;
  }

  async function listarAtivosDoClube(clubeId: number): Promise<Emprestimo[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaEmprestimo[]>(
      `SELECT ${colunas} FROM emprestimos
       WHERE status = 'ATIVO' AND (clube_origem_id = $1 OR clube_destino_id = $1)
       ORDER BY jogador_id`,
      [clubeId],
    );
    return linhas.map(paraEmprestimo);
  }

  async function criarEmprestimo(dados: {
    jogadorId: number;
    clubeOrigemId: number;
    clubeDestinoId: number;
    dataInicio: string;
    meses: DuracaoEmprestimo;
    opcaoDeCompra: boolean;
    valorOpcao: number | null;
    /** Fim do contrato de origem (para exigir sobra mínima). Opcional nos testes antigos. */
    dataFimContratoOrigem?: string;
  }): Promise<number> {
    validarEmprestimo(
      dados.meses,
      dados.opcaoDeCompra,
      dados.valorOpcao,
      dados.dataInicio,
      dados.dataFimContratoOrigem ?? "9999-12-31",
    );
    if (dados.clubeOrigemId === dados.clubeDestinoId) {
      throw new Error("Não dá para emprestar para o próprio clube.");
    }
    const banco = await obterBanco();
    const ativo = await buscarAtivoDoJogador(dados.jogadorId);
    if (ativo) throw new Error("O jogador já está emprestado.");
    const dataFim = dataFimDoEmprestimo(dados.dataInicio, dados.meses);
    const resultado = await banco.execute(
      `INSERT INTO emprestimos
         (jogador_id, clube_origem_id, clube_destino_id, data_inicio, data_fim, meses, opcao_de_compra, valor_opcao, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ATIVO')`,
      [
        dados.jogadorId,
        dados.clubeOrigemId,
        dados.clubeDestinoId,
        dados.dataInicio,
        dataFim,
        dados.meses,
        dados.opcaoDeCompra ? 1 : 0,
        dados.valorOpcao,
      ],
    );
    return resultado.lastInsertId as number;
  }

  async function atualizarStatus(id: number, status: Emprestimo["status"]): Promise<void> {
    const banco = await obterBanco();
    await banco.execute("UPDATE emprestimos SET status = $1 WHERE id = $2", [status, id]);
  }

  return { buscarAtivoDoJogador, listarAtivosDoClube, criarEmprestimo, atualizarStatus };
}

export type EmprestimoRepositorio = ReturnType<typeof criarEmprestimoRepositorio>;

/** Empréstimos do slot ativo. */
export const emprestimoDoJogo = criarEmprestimoRepositorio(getDb);
