import { describe, expect, it } from "vitest";
import { criarCalendarioDaTemporada } from "../core/calendario/calendario-temporada";
import type { TemporadaIniciada } from "./servico-temporada";
import { criarBancoDeTeste } from "./banco-de-teste";
import {
  contratarJogadorLivre,
  expirarContratosVencidos,
  renovarContrato,
} from "./servico-mercado";
import { contratoDoJogo } from "./repositorios/contrato-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";

/** Banco com 2 clubes e 2 jogadores: um vence em 30/jun/2027, outro em 2028. */
async function prepararBase() {
  const banco = await criarBancoDeTeste();

  async function clube(nome: string, orcamento: number): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, orcamento_transferencias)
       VALUES ($1, $2, '#ff0000', '#ffffff', 60, $3)`,
      [nome, nome.slice(0, 3).toUpperCase(), orcamento],
    );
    return r.lastInsertId as number;
  }
  const clubeA = await clube("Clube A", 1_000_000);
  const clubeB = await clube("Clube B", 500_000);

  async function jogador(nome: string): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ($1, '2000-05-10', 'Brasil', 'ATA', 'D', 80)`,
      [nome],
    );
    const id = r.lastInsertId as number;
    await banco.execute(
      `INSERT INTO atributos_jogador (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
       VALUES ($1, 70, 75, 60, 65, 30, 68)`,
      [id],
    );
    return id;
  }
  const vencido = await jogador("Vencido Silva");
  const vigente = await jogador("Vigente Souza");

  // Vencido: contrato até 30/jun/2027. Vigente: até 31/dez/2028.
  await banco.execute(
    `INSERT INTO contratos (jogador_id, clube_id, salario, data_inicio, data_fim, ativo)
     VALUES ($1, $2, 5000, '2027-01-01', '2027-06-30', 1)`,
    [vencido, clubeA],
  );
  await banco.execute(
    `INSERT INTO contratos (jogador_id, clube_id, salario, data_inicio, data_fim, ativo)
     VALUES ($1, $2, 5000, '2027-01-01', '2028-12-31', 1)`,
    [vigente, clubeA],
  );

  // Temporada mínima: fecharContratacao/contratarLivre leem só o calendário (janelas).
  const temporadas = [
    {
      competicao: { id: 1, nome: "Série A", tipo: "LIGA" as const, nivel: 1 },
      temporada: { id: 1, competicaoId: 1, ano: 2027, status: "EM_ANDAMENTO" as const },
      calendario: criarCalendarioDaTemporada(2027, 10),
    },
  ] as unknown as TemporadaIniciada[];

  return { banco, clubeA, clubeB, vencido, vigente, temporadas };
}

describe("fim de contrato, livres e renovação (8.6)", () => {
  it("contrato vencido vira livre e sai do elenco; no próprio dia do fim ainda vale", async () => {
    const { banco, clubeA, vencido, vigente } = await prepararBase();

    // No dia 30/jun o contrato ainda vale (o jogador joga a partida da data).
    await expirarContratosVencidos(banco, "2027-06-30");
    let elenco = await jogadorRepositorio.listarPorClube(clubeA, banco);
    expect(elenco.map((j) => j.id).sort()).toEqual([vencido, vigente].sort());

    // No dia seguinte, expira e o jogador fica livre.
    await expirarContratosVencidos(banco, "2027-07-01");
    elenco = await jogadorRepositorio.listarPorClube(clubeA, banco);
    expect(elenco.map((j) => j.id)).toEqual([vigente]);
    const livres = await jogadorRepositorio.listarLivres(banco);
    expect(livres.map((j) => j.id)).toEqual([vencido]);
    expect(livres[0]?.contrato).toBeNull();

    // Retry-safe: re-executar no mesmo dia é um não-op.
    const deNovo = await expirarContratosVencidos(banco, "2027-07-01");
    expect(deNovo).toBe(0);
    expect(await jogadorRepositorio.listarLivres(banco)).toHaveLength(1);
  });

  it("renovação cria contrato novo no mesmo clube sem recriar o jogador (histórico guarda o antigo)", async () => {
    const { banco, clubeA, vigente } = await prepararBase();

    const contrato = await renovarContrato(banco, {
      jogadorId: vigente,
      salario: 9000,
      dataFim: "2029-06-30",
      dataAtual: "2027-03-01",
    });
    expect(contrato).toMatchObject({
      clubeId: clubeA,
      salario: 9000,
      dataInicio: "2027-03-01",
      dataFim: "2029-06-30",
    });

    // Identidade mantida: mesmo jogador, no elenco, com o salário novo.
    const elenco = await jogadorRepositorio.listarPorClube(clubeA, banco);
    const renovado = elenco.find((j) => j.id === vigente);
    expect(renovado?.contrato?.salario).toBe(9000);
    expect(renovado?.contrato?.dataFim).toBe("2029-06-30");

    // Histórico: o contrato antigo ficou inativo e é consultável, ordenado.
    const historico = await contratoDoJogo.listarHistoricoDoJogador(vigente, banco);
    expect(historico).toHaveLength(1);
    expect(historico[0]).toMatchObject({
      clubeNome: "Clube A",
      salario: 5000,
      dataInicio: "2027-01-01",
      dataFim: "2028-12-31",
    });

    // Renovação exige estender: fim igual ou anterior ao atual é recusado.
    await expect(
      renovarContrato(banco, {
        jogadorId: vigente,
        salario: 9000,
        dataFim: "2029-06-30",
        dataAtual: "2027-03-02",
      }),
    ).rejects.toThrow(/estender/);
  });

  it("renovação de jogador livre é recusada", async () => {
    const { banco, vencido } = await prepararBase();
    await expirarContratosVencidos(banco, "2027-07-01");
    await expect(
      renovarContrato(banco, {
        jogadorId: vencido,
        salario: 8000,
        dataFim: "2029-06-30",
        dataAtual: "2027-07-05",
      }),
    ).rejects.toThrow(/livre/);
  });

  it("jogador livre pode ser contratado na janela: entra no elenco, debita orçamento e lança finanças", async () => {
    const { banco, clubeA, clubeB, vencido, temporadas } = await prepararBase();
    await expirarContratosVencidos(banco, "2027-07-01");

    const resultado = await contratarJogadorLivre(banco, temporadas, {
      jogadorId: vencido,
      clubeId: clubeB,
      valor: 50_000,
      salario: 7000,
      dataInicio: "2027-07-05",
      dataFim: "2029-06-30",
    });
    expect(resultado).toMatchObject({ jogadorId: vencido, clubeId: clubeB, valor: 50_000 });

    // Sai da lista de livres e entra no elenco do novo clube.
    expect((await jogadorRepositorio.listarLivres(banco)).map((j) => j.id)).not.toContain(vencido);
    const elencoB = await jogadorRepositorio.listarPorClube(clubeB, banco);
    expect(elencoB.map((j) => j.id)).toEqual([vencido]);

    const orcamento = await banco.select<{ orcamento_transferencias: number }[]>(
      "SELECT orcamento_transferencias FROM clubes WHERE id = $1",
      [clubeB],
    );
    expect(orcamento[0]?.orcamento_transferencias).toBe(450_000);
    const financas = await banco.select<{ categoria: string; tipo: string; valor: number }[]>(
      "SELECT categoria, tipo, valor FROM financas WHERE clube_id = $1",
      [clubeB],
    );
    expect(financas).toEqual([{ categoria: "TRANSFERENCIA", tipo: "DESPESA", valor: 50_000 }]);

    // O clube de origem não recebe nada (não há vendedor).
    const financasA = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM financas WHERE clube_id = $1",
      [clubeA],
    );
    expect(financasA[0]?.total).toBe(0);
  });

  it("contratação de livre recusa jogador com contrato ativo, janela fechada e falta de saldo", async () => {
    const { banco, clubeA, clubeB, vigente, vencido, temporadas } = await prepararBase();

    // Com contrato ativo: não é livre.
    await expect(
      contratarJogadorLivre(banco, temporadas, {
        jogadorId: vigente,
        clubeId: clubeB,
        valor: 10_000,
        salario: 5000,
        dataInicio: "2027-02-01",
        dataFim: "2029-06-30",
      }),
    ).rejects.toThrow(/contrato ativo/);

    await expirarContratosVencidos(banco, "2027-07-01");

    // Janela fechada (abril).
    await expect(
      contratarJogadorLivre(banco, temporadas, {
        jogadorId: vencido,
        clubeId: clubeB,
        valor: 10_000,
        salario: 5000,
        dataInicio: "2027-04-15",
        dataFim: "2029-06-30",
      }),
    ).rejects.toThrow(/janela/);

    // Sem saldo.
    await expect(
      contratarJogadorLivre(banco, temporadas, {
        jogadorId: vencido,
        clubeId: clubeB,
        valor: 600_000,
        salario: 5000,
        dataInicio: "2027-07-05",
        dataFim: "2029-06-30",
      }),
    ).rejects.toThrow(/Orçamento insuficiente/);

    // Nada mudou: o jogador continua livre e o clube B sem gasto.
    expect((await jogadorRepositorio.listarLivres(banco)).map((j) => j.id)).toEqual([vencido]);
    const orcamento = await banco.select<{ orcamento_transferencias: number }[]>(
      "SELECT orcamento_transferencias FROM clubes WHERE id = $1",
      [clubeA],
    );
    expect(orcamento[0]?.orcamento_transferencias).toBe(1_000_000);
  });
});
