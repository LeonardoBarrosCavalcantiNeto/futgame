import type { Contrato } from "../../core/modelos/jogador";
import type { Banco } from "../banco";
import { getDb } from "../db";

interface LinhaContrato {
  id: number;
  jogador_id: number;
  clube_id: number;
  salario: number;
  data_inicio: string;
  data_fim: string;
}

function paraContrato(linha: LinhaContrato): Contrato {
  return {
    id: linha.id,
    clubeId: linha.clube_id,
    salario: linha.salario,
    dataInicio: linha.data_inicio,
    dataFim: linha.data_fim,
  };
}

/** Uma passagem do jogador por um clube (contrato inativo), para o histórico (8.6). */
export interface EntradaDeHistoricoContrato {
  contratoId: number;
  jogadorId: number;
  clubeId: number;
  clubeNome: string;
  salario: number;
  dataInicio: string;
  dataFim: string;
}

/** Repositório de contratos (um ativo por jogador). */
export function criarContratoRepositorio(obterBanco: () => Promise<Banco>) {
  async function buscarAtivoDoJogador(jogadorId: number): Promise<Contrato | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaContrato[]>(
      `SELECT id, jogador_id, clube_id, salario, data_inicio, data_fim
       FROM contratos WHERE jogador_id = $1 AND ativo = 1 ORDER BY id DESC LIMIT 1`,
      [jogadorId],
    );
    const linha = linhas[0];
    return linha ? paraContrato(linha) : null;
  }

  async function listarAtivosDoClube(clubeId: number): Promise<Contrato[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaContrato[]>(
      `SELECT id, jogador_id, clube_id, salario, data_inicio, data_fim
       FROM contratos WHERE clube_id = $1 AND ativo = 1 ORDER BY jogador_id`,
      [clubeId],
    );
    return linhas.map(paraContrato);
  }

  /** Cria um contrato novo (desliga o ativo anterior do jogador, se houver). */
  async function criarContrato(
    jogadorId: number,
    clubeId: number,
    salario: number,
    dataInicio: string,
    dataFim: string,
  ): Promise<number> {
    const banco = await obterBanco();
    await banco.execute("UPDATE contratos SET ativo = 0 WHERE jogador_id = $1 AND ativo = 1", [
      jogadorId,
    ]);
    const resultado = await banco.execute(
      `INSERT INTO contratos (jogador_id, clube_id, salario, data_inicio, data_fim, ativo)
       VALUES ($1, $2, $3, $4, $5, 1)`,
      [jogadorId, clubeId, salario, dataInicio, dataFim],
    );
    return resultado.lastInsertId as number;
  }

  /**
   * Pré-contrato (9.15): contrato FUTURO inativo (ativo = 0) que assume quando
   * o atual expira — não desliga nada agora. Nota: por ser inativo, ele aparece
   * no histórico antes da vigência (aceito na v1; a ativação é em
   * `expirarContratosVencidos`).
   */
  async function criarPreContrato(
    jogadorId: number,
    clubeId: number,
    salario: number,
    dataInicio: string,
    dataFim: string,
  ): Promise<number> {
    const banco = await obterBanco();
    const resultado = await banco.execute(
      `INSERT INTO contratos (jogador_id, clube_id, salario, data_inicio, data_fim, ativo)
       VALUES ($1, $2, $3, $4, $5, 0)`,
      [jogadorId, clubeId, salario, dataInicio, dataFim],
    );
    return resultado.lastInsertId as number;
  }

  /** Pré-contrato pendente do jogador a partir de `aPartirDe` (início futuro), ou null. */
  async function buscarPreContrato(jogadorId: number, aPartirDe: string): Promise<Contrato | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaContrato[]>(
      `SELECT id, jogador_id, clube_id, salario, data_inicio, data_fim
       FROM contratos
       WHERE jogador_id = $1 AND ativo = 0 AND data_inicio >= $2
       ORDER BY data_inicio, id LIMIT 1`,
      [jogadorId, aPartirDe],
    );
    return linhas[0] ? paraContrato(linhas[0]) : null;
  }

  /** Encerra o contrato ativo do jogador (ativo = 0), sem criar outro. */
  async function encerrarContrato(jogadorId: number): Promise<void> {
    const banco = await obterBanco();
    await banco.execute("UPDATE contratos SET ativo = 0 WHERE jogador_id = $1 AND ativo = 1", [
      jogadorId,
    ]);
  }

  /**
   * Histórico de vínculos do jogador a partir dos contratos inativos (8.6):
   * cada contrato antigo é uma passagem por um clube, ordenada por data.
   * Sem tabela nova — os contratos inativos JÁ são o histórico.
   */
  async function listarHistoricoDoJogador(
    jogadorId: number,
    bancoInjetado?: Banco,
  ): Promise<EntradaDeHistoricoContrato[]> {
    const banco = bancoInjetado ?? (await obterBanco());
    return banco.select<EntradaDeHistoricoContrato[]>(
      `SELECT c.id AS contratoId, c.jogador_id AS jogadorId, c.clube_id AS clubeId,
              cl.nome AS clubeNome, c.salario, c.data_inicio AS dataInicio, c.data_fim AS dataFim
       FROM contratos c
       JOIN clubes cl ON cl.id = c.clube_id
       WHERE c.jogador_id = $1 AND c.ativo = 0
       ORDER BY c.data_inicio, c.id`,
      [jogadorId],
    );
  }

  return {
    buscarAtivoDoJogador,
    listarAtivosDoClube,
    criarContrato,
    criarPreContrato,
    buscarPreContrato,
    encerrarContrato,
    listarHistoricoDoJogador,
  };
}

export type ContratoRepositorio = ReturnType<typeof criarContratoRepositorio>;

/** Contratos do slot ativo. */
export const contratoDoJogo = criarContratoRepositorio(getDb);
