import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "./banco-de-teste";
import {
  lancarFinancasDaPartida,
  lancarFolhaSalarial,
  lancarPatrocinioMensal,
  lancarPremiacao,
} from "./servico-financas";
import { criarFinancaRepositorio } from "./repositorios/financa-repositorio";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import type { Partida } from "../core/modelos/partida";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;

  async function clube(nome: string, reputacao: number): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", reputacao, null],
    );
    return r.lastInsertId as number;
  }
  const mandanteId = await clube("Casa FC", 85);
  const visitanteId = await clube("Fora FC", 55);

  const jogador = await banco.execute(
    `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Teste", "2000-01-01", "Brasil", "ATA", "D", 80],
  );
  const jogadorId = jogador.lastInsertId as number;
  await criarContratoRepositorio(obterBanco).criarContrato(
    jogadorId,
    mandanteId,
    3000,
    "2027-01-01",
    "2028-01-01",
  );

  const partida: Partida = {
    id: 1,
    temporadaId: 1,
    rodada: 1,
    data: "2027-04-04",
    mandanteId,
    visitanteId,
    golsMandante: 2,
    golsVisitante: 0,
    status: "FINALIZADA",
    seed: 42,
  };

  return { banco, mandanteId, visitanteId, partida };
}

describe("finanças por partida", () => {
  it("com estádio de capacidade declarada, a bilheteria usa o público (9.11)", async () => {
    const { banco, mandanteId, partida } = await preparar();
    await banco.execute(
      "INSERT INTO estadios (id, nome, cidade, capacidade) VALUES ('stadium:teste:casa', 'Casa Park', 'Cidade', 30000)",
    );
    await banco.execute("UPDATE clubes SET estadio_id = 'stadium:teste:casa' WHERE id = $1", [
      mandanteId,
    ]);

    await lancarFinancasDaPartida(banco, partida);

    const financas = criarFinancaRepositorio(async () => banco);
    const bilheteria = (await financas.listarDoClube(mandanteId)).find(
      (l) => l.categoria === "BILHETERIA",
    );
    // Rep. 85 em casa de 30 mil: público de 25.350 × ingresso 9 = 228 mil.
    expect(bilheteria?.valor).toBe(228000);
  });

  it("lança bilheteria, custos e premiação; folha soma os salários ativos", async () => {
    const { banco, mandanteId, visitanteId, partida } = await preparar();
    const financas = criarFinancaRepositorio(async () => banco);

    await lancarFinancasDaPartida(banco, partida);
    const folha = await lancarFolhaSalarial(banco, mandanteId, "2027-04-30");
    expect(folha).toBe(3000);

    const doMandante = await financas.listarDoClube(mandanteId);
    expect(doMandante.map((l) => [l.tipo, l.categoria])).toContainEqual(["RECEITA", "BILHETERIA"]);
    expect(doMandante.map((l) => [l.tipo, l.categoria])).toContainEqual(["DESPESA", "SALARIO"]);
    expect(await financas.saldoDoClube(mandanteId)).toBeGreaterThan(0);

    const doVisitante = await financas.listarDoClube(visitanteId);
    expect(doVisitante).toHaveLength(1); // só o custo da partida (perdeu, sem prêmio)
    expect(doVisitante[0]).toMatchObject({ tipo: "DESPESA", categoria: "OPERACIONAL" });
  });

  it("folha do mesmo mês não lança duas vezes", async () => {
    const { banco, mandanteId } = await preparar();
    const financas = criarFinancaRepositorio(async () => banco);

    await lancarFolhaSalarial(banco, mandanteId, "2027-04-28");
    await lancarFolhaSalarial(banco, mandanteId, "2027-04-30");

    const folhas = (await financas.listarDoClube(mandanteId)).filter(
      (l) => l.categoria === "SALARIO",
    );
    expect(folhas).toHaveLength(1);
  });

  it("patrocínio do mesmo mês não lança duas vezes; premiação idempotente", async () => {
    const { banco, mandanteId } = await preparar();
    const financas = criarFinancaRepositorio(async () => banco);

    const valor = await lancarPatrocinioMensal(banco, mandanteId, "2027-04-28");
    expect(valor).toBeGreaterThan(0);
    await lancarPatrocinioMensal(banco, mandanteId, "2027-04-30");
    await lancarPremiacao(banco, mandanteId, "2027-12-31", 2000000, "Premiação de campeão");
    await lancarPremiacao(banco, mandanteId, "2027-12-31", 2000000, "Premiação de campeão");

    const lancamentos = await financas.listarDoClube(mandanteId);
    expect(lancamentos.filter((l) => l.categoria === "PATROCINIO")).toHaveLength(1);
    expect(
      lancamentos.filter(
        (l) => l.categoria === "PREMIACAO" && l.descricao === "Premiação de campeão",
      ),
    ).toHaveLength(1);
  });
});
