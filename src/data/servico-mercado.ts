import {
  janelaDeTransferenciasAberta,
  type CalendarioTemporada,
} from "../core/calendario/calendario-temporada";
import { compararDatas } from "../core/calendario/datas";
import type { Contrato } from "../core/modelos/jogador";
import { fatorTempoDeContrato, valorDeMercado } from "../core/mercado/valor-jogador";
import { elencoCheio, LIMITE_MAXIMO_ELENCO } from "../core/mercado/limite-elenco";
import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { criarEmprestimoRepositorio } from "./repositorios/emprestimo-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { somarMeses } from "./servico-propostas";
import type { TemporadaIniciada } from "./servico-temporada";

/**
 * Teto global de elenco (18/12/2026) no destino: cheio, a contratação nem
 * começa — o jogador precisa vender/emprestar alguém antes.
 */
export async function garantirEspacoNoElenco(
  banco: Banco,
  clubeId: number,
  nomeClube: string,
): Promise<void> {
  const quantidade = (await jogadorRepositorio.listarPorClube(clubeId, banco)).length;
  if (elencoCheio(quantidade)) {
    throw new Error(
      `Elenco cheio: ${nomeClube} já tem ${quantidade} jogadores (limite de ${LIMITE_MAXIMO_ELENCO}). Venda ou empreste antes de contratar.`,
    );
  }
}

/** Escolhe, entre os clubes informados, quem pode pagar `valor` (maior orçamento primeiro). */
export function escolherComprador(
  clubes: readonly { id: number; orcamentoTransferencias: number }[],
  valor: number,
  clubeVendedorId: number,
): number | null {
  const candidatos = clubes
    .filter((clube) => clube.id !== clubeVendedorId && clube.orcamentoTransferencias >= valor)
    .sort((a, b) => b.orcamentoTransferencias - a.orcamentoTransferencias);
  return candidatos[0]?.id ?? null;
}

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
  await garantirEspacoNoElenco(banco, dados.clubeCompradorId, comprador.nome);

  // Jogador emprestado não muda de clube no meio do empréstimo: o vínculo de
  // origem comanda (comprar dele apagaria os direitos do clube de origem).
  const emprestimos = criarEmprestimoRepositorio(async () => banco);
  if (await emprestimos.buscarAtivoDoJogador(dados.jogadorId)) {
    throw new Error("O jogador está emprestado e não pode ser transferido agora.");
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

/**
 * Vende um jogador do seu clube para a CPU: escolhe o clube com maior orçamento
 * que paga o valor pedido, transfere o contrato e movimenta orçamentos/finanças.
 * Sem comprador com saldo, lança erro sem mexer em nada.
 */
export async function venderJogador(
  banco: Banco,
  temporadas: readonly TemporadaIniciada[],
  dados: {
    jogadorId: number;
    clubeVendedorId: number;
    valor: number;
    salario: number;
    dataInicio: string;
    dataFim: string;
  },
): Promise<ResultadoContratacao> {
  const contratos = criarContratoRepositorio(async () => banco);
  const atual = await contratos.buscarAtivoDoJogador(dados.jogadorId);
  if (!atual) throw new Error("Jogador sem contrato ativo para vender.");
  if (atual.clubeId !== dados.clubeVendedorId) {
    throw new Error("O jogador não pertence ao seu clube.");
  }

  const clubes = await clubeRepositorio.listar(banco);
  const compradorId = escolherComprador(clubes, dados.valor, dados.clubeVendedorId);
  if (compradorId === null) {
    throw new Error("Nenhum clube tem orçamento para pagar esse valor.");
  }

  return fecharContratacao(banco, temporadas, {
    jogadorId: dados.jogadorId,
    clubeCompradorId: compradorId,
    valor: dados.valor,
    salario: dados.salario,
    dataInicio: dados.dataInicio,
    dataFim: dados.dataFim,
  });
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
    // Valor de mercado com o fator de tempo de contrato (9.44): fim de
    // contrato próximo barateia, vínculo longo encarece.
    valor: Math.round(
      valorDeMercado(jogador, dono?.reputacao ?? 50, dataReferencia) *
        fatorTempoDeContrato(contrato.dataFim, dataReferencia),
    ),
    clubeId: contrato.clubeId,
  };
}

/**
 * Fim de contrato (8.6): contratos ativos que terminaram antes de `dataJogo`
 * viram inativos — o jogador fica livre (sai do elenco/escalação, que leem
 * apenas contratos ativos). Determinístico pela data (sem relógio) e
 * retry-safe: re-executar no mesmo dia é um não-op. Contrato que vence NO dia
 * do evento ainda vale — o jogador joga a partida da data e sai depois.
 */
export async function expirarContratosVencidos(banco: Banco, dataJogo: string): Promise<number> {
  // Pré-contratos que assumem junto (9.15): quem está vencendo agora pode ter
  // um pré com início exatamente no fim do contrato atual — ativa só esse.
  const vencendo = await banco.select<{ jogador_id: number; data_fim: string }[]>(
    "SELECT jogador_id, data_fim FROM contratos WHERE ativo = 1 AND data_fim < $1",
    [dataJogo],
  );
  const resultado = await banco.execute(
    "UPDATE contratos SET ativo = 0 WHERE ativo = 1 AND data_fim < $1",
    [dataJogo],
  );
  for (const vencido of vencendo) {
    await banco.execute(
      "UPDATE contratos SET ativo = 1 WHERE jogador_id = $1 AND ativo = 0 AND data_inicio = $2",
      [vencido.jogador_id, vencido.data_fim],
    );
  }
  return resultado.rowsAffected;
}

/**
 * Pré-contrato (9.15): assina hoje, sem custo, um jogador de outro clube cujo
 * contrato vence em até 6 meses. O vínculo novo nasce inativo com início no
 * fim do atual e assume na expiração (`expirarContratosVencidos`). Duração
 * fixa de 2 anos a partir da vigência. Fora de janela é permitido por desenho
 * (é exatamente para isso que o mecanismo existe).
 */
export async function assinarPreContrato(
  banco: Banco,
  dados: { jogadorId: number; clubeId: number; salario: number; dataAtual: string },
): Promise<Contrato> {
  if (dados.salario < 0) throw new Error("O salário não pode ser negativo.");

  const clube = await clubeRepositorio.buscarPorId(dados.clubeId, banco);
  if (!clube) throw new Error("Clube de destino não encontrado.");

  const contratos = criarContratoRepositorio(async () => banco);
  const atual = await contratos.buscarAtivoDoJogador(dados.jogadorId);
  if (!atual) {
    throw new Error("O jogador está livre: contrate-o direto, sem pré-contrato.");
  }
  if (atual.clubeId === dados.clubeId) {
    throw new Error("O jogador já pertence ao seu clube.");
  }
  if (compararDatas(atual.dataFim, somarMeses(dados.dataAtual, 6)) > 0) {
    throw new Error(
      `O contrato do jogador vai até ${atual.dataFim}: pré-contrato só nos últimos 6 meses.`,
    );
  }
  if (await contratos.buscarPreContrato(dados.jogadorId, atual.dataFim)) {
    throw new Error("O jogador já tem um pré-contrato assinado.");
  }
  await garantirEspacoNoElenco(banco, dados.clubeId, clube.nome);

  const dataInicio = atual.dataFim;
  const dataFim = `${Number(dataInicio.slice(0, 4)) + 2}${dataInicio.slice(4)}`;
  const contratoId = await contratos.criarPreContrato(
    dados.jogadorId,
    dados.clubeId,
    dados.salario,
    dataInicio,
    dataFim,
  );
  return { id: contratoId, clubeId: dados.clubeId, salario: dados.salario, dataInicio, dataFim };
}

/**
 * Renovação (8.6): novo contrato no MESMO clube, sem recriar o jogador — a
 * identidade e o histórico se mantêm (o contrato antigo fica inativo como
 * histórico). A renovação estende: o novo fim precisa passar do atual, e o
 * salário novo vale de imediato (data de início = hoje). Fora de janela não
 * é exigido: renovação não é transferência.
 */
export async function renovarContrato(
  banco: Banco,
  dados: { jogadorId: number; salario: number; dataFim: string; dataAtual: string },
): Promise<Contrato> {
  if (dados.salario < 0) throw new Error("O salário não pode ser negativo.");
  const contratos = criarContratoRepositorio(async () => banco);
  const atual = await contratos.buscarAtivoDoJogador(dados.jogadorId);
  if (!atual) {
    throw new Error("O jogador está livre: não há contrato para renovar.");
  }
  if (compararDatas(dados.dataFim, atual.dataFim) <= 0) {
    throw new Error(`A renovação precisa estender o contrato além de ${atual.dataFim}.`);
  }
  const contratoId = await contratos.criarContrato(
    dados.jogadorId,
    atual.clubeId,
    dados.salario,
    dados.dataAtual,
    dados.dataFim,
  );
  return {
    id: contratoId,
    clubeId: atual.clubeId,
    salario: dados.salario,
    dataInicio: dados.dataAtual,
    dataFim: dados.dataFim,
  };
}

export interface ResultadoContratacaoLivre {
  jogadorId: number;
  clubeId: number;
  valor: number;
  salario: number;
  contratoId: number;
}

/**
 * Contratação de jogador livre (8.6): sem vendedor — débito e lançamento de
 * finanças só no comprador. Valida janela e orçamento como a transferência;
 * o jogador precisa estar livre (sem contrato ativo).
 */
export async function contratarJogadorLivre(
  banco: Banco,
  temporadas: readonly TemporadaIniciada[],
  dados: {
    jogadorId: number;
    clubeId: number;
    valor: number;
    salario: number;
    dataInicio: string;
    dataFim: string;
  },
): Promise<ResultadoContratacaoLivre> {
  const calendario = temporadas[0]?.calendario as CalendarioTemporada | undefined;
  if (!calendario) throw new Error("Não há temporada em andamento para contratar.");
  if (!janelaDeTransferenciasAberta(calendario, dados.dataInicio)) {
    throw new Error(`A janela de transferências está fechada em ${dados.dataInicio}.`);
  }
  if (dados.valor < 0 || dados.salario < 0) {
    throw new Error("Valor e salário não podem ser negativos.");
  }

  const comprador = await clubeRepositorio.buscarPorId(dados.clubeId, banco);
  if (!comprador) throw new Error("Clube comprador não encontrado.");
  if (comprador.orcamentoTransferencias < dados.valor) {
    throw new Error(
      `Orçamento insuficiente: ${comprador.nome} tem ${comprador.orcamentoTransferencias}, precisa de ${dados.valor}.`,
    );
  }

  await garantirEspacoNoElenco(banco, dados.clubeId, comprador.nome);

  const contratos = criarContratoRepositorio(async () => banco);
  const ativo = await contratos.buscarAtivoDoJogador(dados.jogadorId);
  if (ativo) {
    throw new Error(
      "O jogador tem contrato ativo: use a transferência, não a contratação de livre.",
    );
  }

  const contratoId = await contratos.criarContrato(
    dados.jogadorId,
    dados.clubeId,
    dados.salario,
    dados.dataInicio,
    dados.dataFim,
  );

  await clubeRepositorio.debitarOrcamento(dados.clubeId, dados.valor, banco);
  await banco.execute(
    `INSERT INTO financas (clube_id, data, tipo, categoria, valor, descricao)
     VALUES ($1, $2, 'DESPESA', 'TRANSFERENCIA', $3, $4)`,
    [
      dados.clubeId,
      dados.dataInicio,
      dados.valor,
      `Contratação livre do jogador ${dados.jogadorId} por ${dados.valor}`,
    ],
  );

  return {
    jogadorId: dados.jogadorId,
    clubeId: dados.clubeId,
    valor: dados.valor,
    salario: dados.salario,
    contratoId,
  };
}
