import {
  janelaDeTransferenciasAberta,
  type CalendarioTemporada,
} from "../core/calendario/calendario-temporada";
import {
  dataFimDoEmprestimo,
  validarEmprestimo,
  type DuracaoEmprestimo,
} from "../core/mercado/emprestimo";
import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { criarEmprestimoRepositorio } from "./repositorios/emprestimo-repositorio";
import { garantirEspacoNoElenco } from "./servico-mercado";
import type { TemporadaIniciada } from "./servico-temporada";

/**
 * Empresta um jogador: valida a janela, mantém o vínculo com a origem
 * (o contrato ativo passa para o destino pelo período) e registra o empréstimo
 * com meses/opção acertados. Sem taxa: só o salário combinado durante o período.
 */
export async function emprestarJogador(
  banco: Banco,
  temporadas: readonly TemporadaIniciada[],
  dados: {
    jogadorId: number;
    clubeOrigemId: number;
    clubeDestinoId: number;
    meses: DuracaoEmprestimo;
    opcaoDeCompra: boolean;
    valorOpcao: number | null;
    salario: number;
    dataInicio: string;
  },
): Promise<{ emprestimoId: number; dataFim: string }> {
  const calendario = temporadas[0]?.calendario as CalendarioTemporada | undefined;
  if (!calendario) throw new Error("Não há temporada em andamento para emprestar.");
  if (!janelaDeTransferenciasAberta(calendario, dados.dataInicio)) {
    throw new Error(`A janela de transferências está fechada em ${dados.dataInicio}.`);
  }
  if (dados.salario < 0) throw new Error("Salário não pode ser negativo.");

  const contratos = criarContratoRepositorio(async () => banco);
  const emprestimos = criarEmprestimoRepositorio(async () => banco);

  const contratoAnterior = await contratos.buscarAtivoDoJogador(dados.jogadorId);
  if (!contratoAnterior) throw new Error("Jogador sem contrato ativo para emprestar.");
  if (contratoAnterior.clubeId !== dados.clubeOrigemId) {
    throw new Error("O jogador não pertence ao clube de origem informado.");
  }
  if (await emprestimos.buscarAtivoDoJogador(dados.jogadorId)) {
    throw new Error("O jogador já está emprestado.");
  }
  validarEmprestimo(
    dados.meses,
    dados.opcaoDeCompra,
    dados.valorOpcao,
    dados.dataInicio,
    contratoAnterior.dataFim,
  );

  const destino = await clubeRepositorio.buscarPorId(dados.clubeDestinoId, banco);
  if (!destino) throw new Error("Clube de destino não encontrado.");
  await garantirEspacoNoElenco(banco, dados.clubeDestinoId, destino.nome);

  const emprestimoId = await emprestimos.criarEmprestimo({
    jogadorId: dados.jogadorId,
    clubeOrigemId: dados.clubeOrigemId,
    clubeDestinoId: dados.clubeDestinoId,
    dataInicio: dados.dataInicio,
    meses: dados.meses,
    opcaoDeCompra: dados.opcaoDeCompra,
    valorOpcao: dados.valorOpcao,
  });

  // Durante o empréstimo, o contrato ativo é o do destino (salário combinado).
  const dataFim = dataFimDoEmprestimo(dados.dataInicio, dados.meses);
  await contratos.criarContrato(
    dados.jogadorId,
    dados.clubeDestinoId,
    dados.salario,
    dados.dataInicio,
    contratoAnterior.dataFim,
  );

  return { emprestimoId, dataFim };
}

/**
 * Executa a opção de compra ao fim do empréstimo: paga o valor acertado à origem
 * (debita destino, credita origem, finanças dos dois lados) e o contrato passa
 * a ser definitivo do destino. Sem opção ou sem saldo, devolve o jogador.
 */
export async function executarOpcaoDeCompra(
  banco: Banco,
  emprestimoId: number,
  dataExecucao: string,
): Promise<"executado" | "devolvido"> {
  const emprestimos = criarEmprestimoRepositorio(async () => banco);
  const contratos = criarContratoRepositorio(async () => banco);

  const linhas = await banco.select<
    {
      jogador_id: number;
      clube_origem_id: number;
      clube_destino_id: number;
      opcao_de_compra: number;
      valor_opcao: number | null;
      status: string;
    }[]
  >(
    "SELECT jogador_id, clube_origem_id, clube_destino_id, opcao_de_compra, valor_opcao, status FROM emprestimos WHERE id = $1",
    [emprestimoId],
  );
  const emprestimo = linhas[0];
  if (!emprestimo) throw new Error(`Empréstimo ${emprestimoId} não existe.`);
  if (emprestimo.status !== "ATIVO") {
    throw new Error(`Empréstimo ${emprestimoId} já foi encerrado (${emprestimo.status}).`);
  }

  const temOpcao = emprestimo.opcao_de_compra === 1 && emprestimo.valor_opcao !== null;
  const destino = await clubeRepositorio.buscarPorId(emprestimo.clube_destino_id, banco);
  if (!destino) throw new Error("Clube de destino não encontrado.");

  if (temOpcao && destino.orcamentoTransferencias >= (emprestimo.valor_opcao as number)) {
    const valor = emprestimo.valor_opcao as number;
    await clubeRepositorio.debitarOrcamento(emprestimo.clube_destino_id, valor, banco);
    await clubeRepositorio.creditarOrcamento(emprestimo.clube_origem_id, valor, banco);
    await banco.execute(
      `INSERT INTO financas (clube_id, data, tipo, categoria, valor, descricao)
       VALUES ($1, $2, 'DESPESA', 'TRANSFERENCIA', $3, $4)`,
      [
        emprestimo.clube_destino_id,
        dataExecucao,
        valor,
        `Compra definitiva do jogador ${emprestimo.jogador_id} (opção de empréstimo) por ${valor}`,
      ],
    );
    await banco.execute(
      `INSERT INTO financas (clube_id, data, tipo, categoria, valor, descricao)
       VALUES ($1, $2, 'RECEITA', 'TRANSFERENCIA', $3, $4)`,
      [
        emprestimo.clube_origem_id,
        dataExecucao,
        valor,
        `Venda definitiva do jogador ${emprestimo.jogador_id} (opção de empréstimo) por ${valor}`,
      ],
    );
    await emprestimos.atualizarStatus(emprestimoId, "EXECUTADO");
    return "executado";
  }

  // Sem opção ou sem saldo: devolve à origem com um contrato novo dela.
  const contratoAtual = await contratos.buscarAtivoDoJogador(emprestimo.jogador_id);
  await contratos.criarContrato(
    emprestimo.jogador_id,
    emprestimo.clube_origem_id,
    contratoAtual?.salario ?? 0,
    dataExecucao,
    contratoAtual?.dataFim ?? `${dataExecucao.slice(0, 4)}-12-31`,
  );
  await emprestimos.atualizarStatus(emprestimoId, "DEVOLVIDO");
  return "devolvido";
}
