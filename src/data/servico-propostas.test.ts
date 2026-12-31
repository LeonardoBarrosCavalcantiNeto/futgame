import { describe, expect, it } from "vitest";
import { criarCalendarioDaTemporada } from "../core/calendario/calendario-temporada";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { valorDeMercado } from "../core/mercado/valor-jogador";
import {
  aceitarProposta,
  contrapropor,
  gerarPropostasDaJanela,
  listarPropostasPendentes,
  recusarProposta,
  sinalizarVenda,
} from "./servico-propostas";
import { criarNegociacaoRepositorio } from "./repositorios/negociacao-repositorio";
import type { TemporadaIniciada } from "./servico-temporada";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;

  const comp = await banco.execute(
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ('Série A', 'LIGA', 1)",
  );
  const compId = comp.lastInsertId as number;

  async function clube(nome: string, orcamento: number): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id, orcamento_transferencias)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", 70, compId, orcamento],
    );
    return r.lastInsertId as number;
  }
  const meuClubeId = await clube("Meu FC", 0);
  const cpuId = await clube("Rico FC", 999999999);

  const contratos = criarContratoRepositorio(obterBanco);
  async function jogador(nome: string): Promise<number> {
    const j = await banco.execute(
      `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nome, "2000-01-01", "Brasil", "ATA", "D", 85],
    );
    const id = j.lastInsertId as number;
    await banco.execute(
      `INSERT INTO atributos_jogador
         (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
       VALUES ($1, 80, 85, 70, 80, 40, 75)`,
      [id],
    );
    await contratos.criarContrato(id, meuClubeId, 5000, "2027-01-01", "2029-12-31");
    return id;
  }
  const craqueId = await jogador("Craque");
  const reservaId = await jogador("Reserva");

  const calendario = criarCalendarioDaTemporada(2027, 38);
  const temporada: TemporadaIniciada = {
    competicao: { id: compId, nome: "Série A", tipo: "LIGA", nivel: 1 },
    temporada: { id: 1, competicaoId: compId, ano: 2027, status: "EM_ANDAMENTO" },
    calendario,
  };

  return { banco, contratos, meuClubeId, cpuId, craqueId, reservaId, temporadas: [temporada] };
}

const JANELA = "2027-02-01"; // dentro de 1/jan–31/mar

describe("propostas da CPU (9.14)", () => {
  it("sinalizar para vender gera proposta na janela; reabrir não duplica", async () => {
    const { banco, meuClubeId, craqueId } = await preparar();
    await sinalizarVenda(banco, craqueId, true);

    expect(await gerarPropostasDaJanela(banco, meuClubeId, JANELA)).toBe(1);
    expect(await gerarPropostasDaJanela(banco, meuClubeId, JANELA)).toBe(0);

    const pendentes = await listarPropostasPendentes(banco, meuClubeId, JANELA);
    expect(pendentes).toHaveLength(1);
    expect(pendentes[0]).toMatchObject({
      jogadorId: craqueId,
      jogadorNome: "Craque",
      dataExpiracao: "2027-03-31",
    });
    expect(pendentes[0]!.clubeProponenteNome).toBe("Rico FC");
  });

  it("fora da janela não gera proposta", async () => {
    const { banco, meuClubeId, craqueId } = await preparar();
    await sinalizarVenda(banco, craqueId, true);
    expect(await gerarPropostasDaJanela(banco, meuClubeId, "2027-05-01")).toBe(0);
    expect(await listarPropostasPendentes(banco, meuClubeId, "2027-05-01")).toEqual([]);
  });

  it("aceitar tira o jogador do meu elenco e marca ACEITA; recusar mantém", async () => {
    const { banco, meuClubeId, craqueId, reservaId, temporadas } = await preparar();
    await sinalizarVenda(banco, craqueId, true);
    await sinalizarVenda(banco, reservaId, false);
    await gerarPropostasDaJanela(banco, meuClubeId, JANELA);
    const [proposta] = await listarPropostasPendentes(banco, meuClubeId, JANELA);
    expect(proposta).toBeTruthy();

    await aceitarProposta(banco, temporadas, proposta!.id, JANELA);
    const elenco = await jogadorRepositorio.listarPorClube(meuClubeId, banco);
    expect(elenco.map((j) => j.id)).not.toContain(craqueId);
    expect(await listarPropostasPendentes(banco, meuClubeId, JANELA)).toEqual([]);
    const aceita = await banco.select<{ status: string }[]>(
      "SELECT status FROM propostas WHERE id = $1",
      [proposta!.id],
    );
    expect(aceita[0]?.status).toBe("ACEITA");
    await expect(aceitarProposta(banco, temporadas, proposta!.id, JANELA)).rejects.toThrow(
      /não está mais pendente/,
    );
  });

  it("recusar marca RECUSADA e o contrato fica intacto", async () => {
    const { banco, contratos, meuClubeId, craqueId } = await preparar();
    await sinalizarVenda(banco, craqueId, true);
    await gerarPropostasDaJanela(banco, meuClubeId, JANELA);
    const [proposta] = await listarPropostasPendentes(banco, meuClubeId, JANELA);

    await recusarProposta(banco, proposta!.id);

    expect(await contratos.buscarAtivoDoJogador(craqueId)).toMatchObject({ clubeId: meuClubeId });
    const recusada = await banco.select<{ status: string }[]>(
      "SELECT status FROM propostas WHERE id = $1",
      [proposta!.id],
    );
    expect(recusada[0]?.status).toBe("RECUSADA");
  });

  it("pendente vencida expira na listagem", async () => {
    const { banco, meuClubeId, cpuId, craqueId } = await preparar();
    await banco.execute(
      `INSERT INTO propostas
         (jogador_id, clube_proponente_id, clube_destinatario_id, tipo, valor, salario,
          status, data_janela, data_expiracao, criada_em)
       VALUES ($1, $2, $3, 'TRANSFERENCIA', 100000, 1000, 'PENDENTE', '2027-01-01', '2027-03-31', '2027-02-01')`,
      [craqueId, cpuId, meuClubeId],
    );

    expect(await listarPropostasPendentes(banco, meuClubeId, "2027-04-15")).toEqual([]);
    const expirada = await banco.select<{ status: string }[]>("SELECT status FROM propostas");
    expect(expirada[0]?.status).toBe("EXPIRADA");
  });

  it("contraproposta dentro do teto atualiza o valor e segue pendente; acima do teto, a CPU recusa e o valor fica (9.24)", async () => {
    const { banco, meuClubeId, cpuId, craqueId } = await preparar();
    const craque = await jogadorRepositorio.buscarPorId(craqueId, banco);
    if (!craque) throw new Error("Craque sumiu do banco de teste.");
    const vm = valorDeMercado(craque, 70, JANELA);
    const valorInicial = Math.round((vm * 0.9) / 1000) * 1000;
    const r = await banco.execute(
      `INSERT INTO propostas
         (jogador_id, clube_proponente_id, clube_destinatario_id, tipo, valor, salario,
          status, data_janela, data_expiracao, criada_em)
       VALUES ($1, $2, $3, 'TRANSFERENCIA', $4, 1000, 'PENDENTE', '2027-01-01', '2027-03-31', $5)`,
      [craqueId, cpuId, meuClubeId, valorInicial, JANELA],
    );
    const propostaId = r.lastInsertId as number;

    // Acima do teto (115% do VM): recusa, valor e status intactos.
    const absurdo = Math.round((vm * 1.5) / 1000) * 1000;
    expect(await contrapropor(banco, propostaId, absurdo, JANELA)).toEqual({
      aceita: false,
      valor: valorInicial,
    });
    expect((await listarPropostasPendentes(banco, meuClubeId, JANELA))[0]?.valor).toBe(
      valorInicial,
    );

    // Dentro do teto (105% do VM): aceita, proposta segue pendente com o valor novo.
    const pedido = Math.round((vm * 1.05) / 1000) * 1000;
    expect(pedido).toBeGreaterThan(valorInicial);
    expect(await contrapropor(banco, propostaId, pedido, JANELA)).toEqual({
      aceita: true,
      valor: pedido,
    });
    expect((await listarPropostasPendentes(banco, meuClubeId, JANELA))[0]?.valor).toBe(pedido);
  });

  it("contraproposta recusa valor menor/igual, empréstimo sem opção e proposta expirada (9.24)", async () => {
    const { banco, meuClubeId, cpuId, craqueId } = await preparar();
    const inserir = (tipo: string, valor: number, expiracao: string, comOpcao = 0) =>
      banco.execute(
        `INSERT INTO propostas
           (jogador_id, clube_proponente_id, clube_destinatario_id, tipo, valor, salario,
            com_opcao, valor_opcao, status, data_janela, data_expiracao, criada_em)
         VALUES ($1, $2, $3, $4, $5, 1000, $6, NULL, 'PENDENTE', '2027-01-01', $7, $8)`,
        [craqueId, cpuId, meuClubeId, tipo, valor, comOpcao, expiracao, JANELA],
      );
    const compra = (await inserir("TRANSFERENCIA", 100000, "2027-03-31")).lastInsertId as number;
    const emprestimo = (await inserir("EMPRESTIMO", 0, "2027-03-31")).lastInsertId as number;
    const vencida = (await inserir("TRANSFERENCIA", 100000, "2027-01-31")).lastInsertId as number;

    await expect(contrapropor(banco, compra, 100000, JANELA)).rejects.toThrow(/maior que/);
    await expect(contrapropor(banco, compra, 50000, JANELA)).rejects.toThrow(/maior que/);
    await expect(contrapropor(banco, emprestimo, 100000, JANELA)).rejects.toThrow(/não tem opção/);
    await expect(contrapropor(banco, vencida, 200000, JANELA)).rejects.toThrow(/expirou/);
  });

  it("contraproposta em empréstimo com opção negocia o valor da opção (9.45)", async () => {
    const { banco, meuClubeId, cpuId, craqueId } = await preparar();
    const r = await banco.execute(
      `INSERT INTO propostas
         (jogador_id, clube_proponente_id, clube_destinatario_id, tipo, valor, salario,
          meses, com_opcao, valor_opcao, status, data_janela, data_expiracao, criada_em)
       VALUES ($1, $2, $3, 'EMPRESTIMO', 0, 1000, 12, 1, 400000, 'PENDENTE', '2027-01-01', '2027-03-31', $4)`,
      [craqueId, cpuId, meuClubeId, JANELA],
    );
    const propostaId = r.lastInsertId as number;
    const craque = await jogadorRepositorio.buscarPorId(craqueId, banco);
    if (!craque) throw new Error("Craque sumiu.");
    const teto = Math.round((valorDeMercado(craque, 70, JANELA) * 1.15) / 1000) * 1000;
    expect(teto).toBeGreaterThan(500000);

    // Dentro do teto: a opção sobe e a proposta segue pendente.
    expect(await contrapropor(banco, propostaId, 500000, JANELA)).toEqual({
      aceita: true,
      valor: 500000,
    });
    const linhas = await banco.select<{ valor_opcao: number; status: string }[]>(
      "SELECT valor_opcao, status FROM propostas WHERE id = $1",
      [propostaId],
    );
    expect(linhas[0]).toEqual({ valor_opcao: 500000, status: "PENDENTE" });

    // Acima do teto: recusa, opção intacta.
    expect(await contrapropor(banco, propostaId, teto + 100000, JANELA)).toEqual({
      aceita: false,
      valor: 500000,
    });
    const depois = await banco.select<{ valor_opcao: number }[]>(
      "SELECT valor_opcao FROM propostas WHERE id = $1",
      [propostaId],
    );
    expect(depois[0]?.valor_opcao).toBe(500000);
  });

  it("cada contraproposta grava a thread: pedido do treinador + resposta da CPU (9.46)", async () => {
    const { banco, meuClubeId, cpuId, craqueId } = await preparar();
    const r = await banco.execute(
      `INSERT INTO propostas
         (jogador_id, clube_proponente_id, clube_destinatario_id, tipo, valor, salario,
          status, data_janela, data_expiracao, criada_em)
       VALUES ($1, $2, $3, 'TRANSFERENCIA', 300000, 1000, 'PENDENTE', '2027-01-01', '2027-03-31', $4)`,
      [craqueId, cpuId, meuClubeId, JANELA],
    );
    const propostaId = r.lastInsertId as number;
    await contrapropor(banco, propostaId, 400000, JANELA);
    await contrapropor(banco, propostaId, 999999999, JANELA);

    const thread = await criarNegociacaoRepositorio(async () => banco).listarDaProposta(
      propostaId,
      banco,
    );
    expect(thread.map((m) => `${m.autor}: ${m.texto}`)).toEqual([
      "TREINADOR: Pede 400 mil de valor.",
      "CPU: Aceita 400 mil de valor.",
      "TREINADOR: Pede 1000000 mil de valor.",
      "CPU: Recusa; mantém 400 mil.",
    ]);
    // O histórico aparece na listagem das pendentes.
    const pendentes = await listarPropostasPendentes(banco, meuClubeId, JANELA);
    expect(pendentes[0]?.mensagens).toHaveLength(4);
  });
});
