import {
  janelaDeTransferenciasAberta,
  type CalendarioTemporada,
} from "../core/calendario/calendario-temporada";
import { valorDeMercado } from "../core/mercado/valor-jogador";
import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import type { TemporadaIniciada } from "./servico-temporada";

export interface ResultadoContratacao {
  jogadorId: number;
  clubeCompradorId: number;
  clubeVendedorId: number;
  valor: number;
  salario: number;
  contratoId: number;
}

/**
 * Fecha a contratação de um jogador: valida a janela de transferências e o
 * orçamento do comprador, transfere o contrato (desliga o anterior do vendedor),
 * debita quem compra, credita quem vende e registra em finanças dos dois lados.
 * Sem janela aberta ou sem saldo, lança erro antes de mexer em qualquer coisa.
 */
export async function fecharContratacao(
  banco: Banco,
  temporadas: readonly TemporadaIniciada[],
  dados: {
    jogadorId: number;
    clubeCompradorId: number;
    valor: number;
    salario: number;
    dataInicio: string;
    dataFim: string;
  },
): Promise<ResultadoContratacao> {
  const calendario = temporadas[0]?.calendario as CalendarioTemporada | undefined;
  if (!calendario) throw new Error("Não há temporada em andamento para contratar.");
  if (!janelaDeTransferenciasAberta(calendario, dados.dataInicio)) {
    throw new Error(`A janela de transferências está fechada em ${dados.dataInicio}.`);
  }
  if (dados.valor < 0 || dados.salario < 0) {
    throw new Error("Valor e salário não podem ser negativos.");
  }

  const comprador = await clubeRepositorio.buscarPorId(dados.clubeCompradorId, banco);
  if (!comprador) throw new Error("Clube comprador não encontrado.");
  if (comprador.orcamentoTransferencias < dados.valor) {
    throw new Error(
      `Orçamento insuficiente: ${comprador.nome} tem ${comprador.orcamentoTransferencias}, precisa de ${dados.valor}.`,
    );
  }

  const contratos = criarContratoRepositorio(async () => banco);
  const contratoAnterior = await contratos.buscarAtivoDoJogador(dados.jogadorId);
  if (!contratoAnterior) {
    throw new Error("Jogador sem contrato ativo para transferir.");
  }
  const vendedorId = contratoAnterior.clubeId;
  if (vendedorId === dados.clubeCompradorId) {
    throw new Error("O jogador já pertence ao seu clube.");
  }

  const contratoId = await contratos.criarContrato(
    dados.jogadorId,
    dados.clubeCompradorId,
    dados.salario,
    dados.dataInicio,
    dados.dataFim,
  );

  await clubeRepositorio.debitarOrcamento(dados.clubeCompradorId, dados.valor, banco);
  await clubeRepositorio.creditarOrcamento(vendedorId, dados.valor, banco);

  await banco.execute(
    `INSERT INTO financas (clube_id, data, tipo, categoria, valor, descricao)
     VALUES ($1, $2, 'DESPESA', 'TRANSFERENCIA', $3, $4)`,
    [
      dados.clubeCompradorId,
      dados.dataInicio,
      dados.valor,
      `Compra do jogador ${dados.jogadorId} por ${dados.valor}`,
    ],
  );
  await banco.execute(
    `INSERT INTO financas (clube_id, data, tipo, categoria, valor, descricao)
     VALUES ($1, $2, 'RECEITA', 'TRANSFERENCIA', $3, $4)`,
    [
      vendedorId,
      dados.dataInicio,
      dados.valor,
      `Venda do jogador ${dados.jogadorId} por ${dados.valor}`,
    ],
  );

  return {
    jogadorId: dados.jogadorId,
    clubeCompradorId: dados.clubeCompradorId,
    clubeVendedorId: vendedorId,
    valor: dados.valor,
    salario: dados.salario,
    contratoId,
  };
}

/** Valor atual de mercado de um jogador (pela reputação do clube dono). */
export async function valorAtualDoJogador(
  banco: Banco,
  jogadorId: number,
  dataReferencia: string,
): Promise<{ valor: number; clubeId: number } | null> {
  const contratos = criarContratoRepositorio(async () => banco);
  const contrato = await contratos.buscarAtivoDoJogador(jogadorId);
  if (!contrato) return null;
  const elenco = await jogadorRepositorio.listarPorClube(contrato.clubeId, banco);
  const jogador = elenco.find((j) => j.id === jogadorId);
  if (!jogador) return null;
  const dono = await clubeRepositorio.buscarPorId(contrato.clubeId, banco);
  return {
    valor: valorDeMercado(jogador, dono?.reputacao ?? 50, dataReferencia),
    clubeId: contrato.clubeId,
  };
}
