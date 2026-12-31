import { Aleatorio } from "../core/aleatorio";
import { compararDatas } from "../core/calendario/datas";
import { DURACOES_DE_EMPRESTIMO, type DuracaoEmprestimo } from "../core/mercado/emprestimo";
import {
  fatorTempoDeContrato,
  salarioSugerido,
  valorDeMercado,
} from "../core/mercado/valor-jogador";
import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarEmprestimoRepositorio } from "./repositorios/emprestimo-repositorio";
import { criarNegociacaoRepositorio, type Negociacao } from "./repositorios/negociacao-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { emprestarJogador } from "./servico-emprestimo";
import { fecharContratacao } from "./servico-mercado";
import type { TemporadaIniciada } from "./servico-temporada";

/**
 * Propostas da CPU na janela (9.14, Marco 4 item 3.1): clubes rivais propõem
 * comprar/emprestar jogadores do treinador. Geração determinística por seed
 * derivada da janela+jogador (nada de Math.random — mesma janela reaberta
 * gera o mesmo resultado, e jogador já proposto na janela não repete).
 * Aceitar executa pelos serviços de mercado/empréstimo existentes; proposta
 * vale até o fim da janela em que nasceu.
 */

export interface PropostaParaMostrar {
  id: number;
  jogadorId: number;
  jogadorNome: string;
  clubeProponenteId: number;
  clubeProponenteNome: string;
  tipo: "TRANSFERENCIA" | "EMPRESTIMO";
  valor: number;
  salario: number;
  meses: DuracaoEmprestimo | null;
  comOpcao: boolean;
  valorOpcao: number | null;
  dataExpiracao: string;
  /** Histórico da negociação (9.46): mensagens do treinador e da CPU. */
  mensagens: Negociacao[];
}

interface LinhaProposta {
  id: number;
  jogador_id: number;
  clube_proponente_id: number;
  clube_destinatario_id: number;
  tipo: "TRANSFERENCIA" | "EMPRESTIMO";
  valor: number;
  salario: number;
  meses: number | null;
  com_opcao: number;
  valor_opcao: number | null;
  status: string;
  data_janela: string;
  data_expiracao: string;
}

function janelaAtual(dataJogo: string): { inicio: string; fim: string } | null {
  const ano = dataJogo.slice(0, 4);
  const janelas = [
    { inicio: `${ano}-01-01`, fim: `${ano}-03-31` },
    { inicio: `${ano}-07-01`, fim: `${ano}-08-31` },
  ];
  return (
    janelas.find(
      (janela) =>
        compararDatas(dataJogo, janela.inicio) >= 0 && compararDatas(dataJogo, janela.fim) <= 0,
    ) ?? null
  );
}

export function somarMeses(data: string, meses: number): string {
  const ano = Number(data.slice(0, 4));
  const mesTotal = Number(data.slice(5, 7)) + meses;
  const anoAlvo = ano + Math.floor((mesTotal - 1) / 12);
  const mesAlvo = ((mesTotal - 1) % 12) + 1;
  return `${anoAlvo}-${String(mesAlvo).padStart(2, "0")}-01`;
}

function seedDe(chave: string): number {
  let hash = 5381;
  for (const caractere of chave) hash = ((hash << 5) + hash + caractere.codePointAt(0)!) >>> 0;
  return hash;
}

function arredondarMilhar(valor: number): number {
  return Math.round(valor / 1000) * 1000;
}

/**
 * Gera as propostas desta janela para o clube do treinador e devolve quantas
 * nasceram. Idempotente por jogador+janela: reabrir o mercado não duplica
 * nem redesenha valores já sorteados.
 */
export async function gerarPropostasDaJanela(
  banco: Banco,
  clubeId: number,
  dataJogo: string,
): Promise<number> {
  const janela = janelaAtual(dataJogo);
  if (!janela) return 0;

  const clubes = await clubeRepositorio.listar(banco);
  const meuClube = clubes.find((c) => c.id === clubeId);
  if (!meuClube) throw new Error("Clube do treinador não encontrado.");
  const elenco = await jogadorRepositorio.listarPorClube(clubeId, banco);
  const emprestimos = criarEmprestimoRepositorio(async () => banco);

  const jaPropostos = new Set(
    (
      await banco.select<{ jogador_id: number }[]>(
        "SELECT jogador_id FROM propostas WHERE data_janela = $1 AND clube_destinatario_id = $2",
        [janela.inicio, clubeId],
      )
    ).map((linha) => linha.jogador_id),
  );

  const rivais = clubes
    .filter((c) => c.id !== clubeId)
    .sort((a, b) => b.orcamentoTransferencias - a.orcamentoTransferencias);

  let criadas = 0;
  for (const jogador of elenco) {
    const contrato = jogador.contrato;
    if (!contrato || jaPropostos.has(jogador.id)) continue;
    // Contrato acabando em até 6 meses: não é alvo de proposta (sai de graça).
    if (compararDatas(contrato.dataFim, somarMeses(dataJogo, 6)) <= 0) continue;
    if (await emprestimos.buscarAtivoDoJogador(jogador.id)) continue;

    const aleatorio = new Aleatorio(seedDe(`${janela.inicio}:${jogador.id}`));
    const chance = jogador.sinalizadoVenda ? 0.85 : 0.3;
    if (!aleatorio.chance(chance)) continue;

    const valorMercado =
      valorDeMercado(jogador, meuClube.reputacao, dataJogo) *
      fatorTempoDeContrato(contrato.dataFim, dataJogo);
    const ehEmprestimo = aleatorio.chance(0.3);
    const valor = arredondarMilhar(valorMercado * (0.85 + aleatorio.proximo() * 0.3));
    const proponente = ehEmprestimo
      ? rivais[0]
      : rivais.find((c) => c.orcamentoTransferencias >= valor);
    if (!proponente) continue;

    const meses = ehEmprestimo ? aleatorio.escolher(DURACOES_DE_EMPRESTIMO) : null;
    const comOpcao = ehEmprestimo && aleatorio.chance(0.5) ? 1 : 0;
    const valorOpcao = comOpcao
      ? arredondarMilhar(valor * (0.9 + aleatorio.proximo() * 0.2))
      : null;
    const salario = ehEmprestimo ? contrato.salario : salarioSugerido(valor);

    await banco.execute(
      `INSERT INTO propostas
         (jogador_id, clube_proponente_id, clube_destinatario_id, tipo, valor, salario,
          meses, com_opcao, valor_opcao, status, data_janela, data_expiracao, criada_em)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDENTE', $10, $11, $12)`,
      [
        jogador.id,
        proponente.id,
        clubeId,
        ehEmprestimo ? "EMPRESTIMO" : "TRANSFERENCIA",
        ehEmprestimo ? 0 : valor,
        salario,
        meses,
        comOpcao,
        valorOpcao,
        janela.inicio,
        janela.fim,
        dataJogo,
      ],
    );
    criadas++;
  }
  return criadas;
}

/** Expira as pendentes vencidas e lista as propostas vivas do clube. */
export async function listarPropostasPendentes(
  banco: Banco,
  clubeId: number,
  dataJogo: string,
): Promise<PropostaParaMostrar[]> {
  await banco.execute(
    "UPDATE propostas SET status = 'EXPIRADA' WHERE clube_destinatario_id = $1 AND status = 'PENDENTE' AND data_expiracao < $2",
    [clubeId, dataJogo],
  );
  const linhas = await banco.select<
    (LinhaProposta & { jogador_nome: string; proponente_nome: string })[]
  >(
    `SELECT p.*, j.nome AS jogador_nome, c.nome AS proponente_nome
     FROM propostas p
     JOIN jogadores j ON j.id = p.jogador_id
     JOIN clubes c ON c.id = p.clube_proponente_id
     WHERE p.clube_destinatario_id = $1 AND p.status = 'PENDENTE'
     ORDER BY p.id`,
    [clubeId],
  );
  const negociacoes = criarNegociacaoRepositorio(async () => banco);
  const mensagens = new Map<number, Negociacao[]>();
  for (const linha of linhas) {
    mensagens.set(linha.id, await negociacoes.listarDaProposta(linha.id, banco));
  }
  return linhas.map((linha) => ({
    id: linha.id,
    jogadorId: linha.jogador_id,
    jogadorNome: linha.jogador_nome,
    clubeProponenteId: linha.clube_proponente_id,
    clubeProponenteNome: linha.proponente_nome,
    tipo: linha.tipo,
    valor: linha.valor,
    salario: linha.salario,
    meses: linha.meses as DuracaoEmprestimo | null,
    comOpcao: linha.com_opcao === 1,
    valorOpcao: linha.valor_opcao,
    dataExpiracao: linha.data_expiracao,
    mensagens: mensagens.get(linha.id) ?? [],
  }));
}

async function buscarProposta(banco: Banco, propostaId: number): Promise<LinhaProposta> {
  const linhas = await banco.select<LinhaProposta[]>("SELECT * FROM propostas WHERE id = $1", [
    propostaId,
  ]);
  const proposta = linhas[0];
  if (!proposta) throw new Error("Proposta não encontrada.");
  return proposta;
}

/** Aceita executando a transferência/empréstimo pelos serviços existentes. */
export async function aceitarProposta(
  banco: Banco,
  temporadas: readonly TemporadaIniciada[],
  propostaId: number,
  dataJogo: string,
): Promise<void> {
  const proposta = await buscarProposta(banco, propostaId);
  if (proposta.status !== "PENDENTE") throw new Error("Esta proposta não está mais pendente.");
  if (compararDatas(dataJogo, proposta.data_expiracao) > 0) {
    throw new Error("Esta proposta expirou no fim da janela.");
  }

  if (proposta.tipo === "TRANSFERENCIA") {
    await fecharContratacao(banco, temporadas, {
      jogadorId: proposta.jogador_id,
      clubeCompradorId: proposta.clube_proponente_id,
      valor: proposta.valor,
      salario: proposta.salario,
      dataInicio: dataJogo,
      dataFim: `${Number(dataJogo.slice(0, 4)) + 2}-12-31`,
    });
  } else {
    await emprestarJogador(banco, temporadas, {
      jogadorId: proposta.jogador_id,
      clubeOrigemId: proposta.clube_destinatario_id,
      clubeDestinoId: proposta.clube_proponente_id,
      meses: proposta.meses as DuracaoEmprestimo,
      opcaoDeCompra: proposta.com_opcao === 1,
      valorOpcao: proposta.valor_opcao,
      salario: proposta.salario,
      dataInicio: dataJogo,
    });
  }

  await banco.execute("UPDATE propostas SET status = 'ACEITA' WHERE id = $1", [propostaId]);
}

/** Teto da contraproposta (9.24), em fração do valor de mercado — provisório, calibração futura. */
export const FATOR_MAXIMO_CONTRAPROPOSTA = 1.15;

export interface ResultadoDaContraproposta {
  aceita: boolean;
  /** Valor vigente da proposta após a resposta (o novo, se aceita; o original, se recusada). */
  valor: number;
}

/**
 * Teto da CPU para a negociação (transferência ou opção de compra de
 * empréstimo): o menor entre o orçamento de transferências do proponente e
 * o FATOR_MAXIMO_CONTRAPROPOSTA × valor de mercado na data do jogo.
 */
async function tetoDaProposta(
  banco: Banco,
  proposta: LinhaProposta,
  dataJogo: string,
): Promise<number> {
  const jogador = await jogadorRepositorio.buscarPorId(proposta.jogador_id, banco);
  const proponente = await clubeRepositorio.buscarPorId(proposta.clube_proponente_id, banco);
  const destinatario = await clubeRepositorio.buscarPorId(proposta.clube_destinatario_id, banco);
  if (!jogador || !proponente || !destinatario) {
    throw new Error("Proposta inconsistente: jogador ou clube não encontrado.");
  }
  return Math.min(
    proponente.orcamentoTransferencias,
    arredondarMilhar(
      valorDeMercado(jogador, destinatario.reputacao, dataJogo) * FATOR_MAXIMO_CONTRAPROPOSTA,
    ),
  );
}

/**
 * Contrapropõe um valor maior numa proposta pendente (9.24/9.45, negociação
 * por mensagens do Marco 4): em transferência, negocia o valor; em
 * empréstimo COM opção, negocia o valor da opção. A CPU aceita se o pedido
 * não passar do teto dela (o menor entre o orçamento de transferências do
 * proponente e `FATOR_MAXIMO_CONTRAPROPOSTA` × valor de mercado na data do
 * jogo — `tetoDaProposta`) e a proposta segue pendente já com o valor novo;
 * recusada, ela fica como está (não morre: ainda dá para aceitar o valor
 * original). Determinístico: sem sorteio, a mesma contraproposta na mesma
 * data tem a mesma resposta.
 */
export async function contrapropor(
  banco: Banco,
  propostaId: number,
  novoValor: number,
  dataJogo: string,
): Promise<ResultadoDaContraproposta> {
  const proposta = await buscarProposta(banco, propostaId);
  if (proposta.status !== "PENDENTE") throw new Error("Esta proposta não está mais pendente.");
  if (compararDatas(dataJogo, proposta.data_expiracao) > 0) {
    throw new Error("Esta proposta expirou no fim da janela.");
  }
  const ehTransferencia = proposta.tipo === "TRANSFERENCIA";
  if (!ehTransferencia && proposta.com_opcao !== 1) {
    throw new Error("Este empréstimo não tem opção de compra para negociar.");
  }
  const valorVigente = ehTransferencia ? proposta.valor : (proposta.valor_opcao ?? 0);
  if (!Number.isInteger(novoValor) || novoValor <= valorVigente) {
    throw new Error("A contraproposta precisa ser maior que o valor vigente da proposta.");
  }

  const teto = await tetoDaProposta(banco, proposta, dataJogo);
  const aceita = novoValor <= teto;
  if (aceita) {
    await banco.execute(
      ehTransferencia
        ? "UPDATE propostas SET valor = $1 WHERE id = $2"
        : "UPDATE propostas SET valor_opcao = $1 WHERE id = $2",
      [novoValor, propostaId],
    );
  }
  // Thread da negociação (9.46): o pedido do treinador e a resposta da CPU.
  const negociacoes = criarNegociacaoRepositorio(async () => banco);
  const rotulo = ehTransferencia ? "valor" : "opção de compra";
  const formatar = (v: number) => `${Math.round(v / 1000)} mil`;
  await negociacoes.registrar(
    propostaId,
    "TREINADOR",
    `Pede ${formatar(novoValor)} de ${rotulo}.`,
    banco,
  );
  await negociacoes.registrar(
    propostaId,
    "CPU",
    aceita
      ? `Aceita ${formatar(novoValor)} de ${rotulo}.`
      : `Recusa; mantém ${formatar(valorVigente)}.`,
    banco,
  );
  return { aceita, valor: aceita ? novoValor : valorVigente };
}

export async function recusarProposta(banco: Banco, propostaId: number): Promise<void> {
  const proposta = await buscarProposta(banco, propostaId);
  if (proposta.status !== "PENDENTE") throw new Error("Esta proposta não está mais pendente.");
  await banco.execute("UPDATE propostas SET status = 'RECUSADA' WHERE id = $1", [propostaId]);
}

/** Sinaliza (ou dessinaliza) o jogador para vender/emprestar. */
export async function sinalizarVenda(
  banco: Banco,
  jogadorId: number,
  sinalizado: boolean,
): Promise<void> {
  const resultado = await banco.execute(
    "UPDATE jogadores SET sinalizado_venda = $1 WHERE id = $2",
    [sinalizado ? 1 : 0, jogadorId],
  );
  if (resultado.rowsAffected === 0) throw new Error("Jogador não encontrado.");
}
