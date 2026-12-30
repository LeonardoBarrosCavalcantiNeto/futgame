import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarEstadioRepositorio } from "./repositorios/estadio-repositorio";
import { criarFinancaRepositorio } from "./repositorios/financa-repositorio";
import { expandirEstadio } from "./servico-estadio";

async function clubeComEstadio(capacidade: number | null, saldoInicial = 5000000) {
  const banco = await criarBancoDeTeste();
  const estadioId = "stadium:teste:casa";
  await banco.execute("INSERT INTO paises (id, nome) VALUES ('brasil', 'Brasil')");
  await banco.execute(
    `INSERT INTO estadios (id, nome, cidade, capacidade) VALUES ($1, 'Casa Park', 'Cidade', $2)`,
    [estadioId, capacidade],
  );
  const r = await banco.execute(
    `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id, estadio_id)
     VALUES ('Casa FC', 'CAS', '#ff0000', '#ffffff', 70, null, $1)`,
    [estadioId],
  );
  const clubeId = r.lastInsertId as number;
  if (saldoInicial > 0) {
    await criarFinancaRepositorio(async () => banco).lancar({
      clubeId,
      data: "2027-01-01",
      tipo: "RECEITA",
      categoria: "PATROCINIO",
      valor: saldoInicial,
      descricao: "Carga inicial de teste",
    });
  }
  return { banco, clubeId, estadioId };
}

describe("ampliação de estádio (9.20)", () => {
  it("amplia a capacidade, debite o caixa na categoria ESTADIO", async () => {
    const { banco, clubeId } = await clubeComEstadio(30000);
    const saldoAntes = await criarFinancaRepositorio(async () => banco).saldoDoClube(clubeId);

    const resultado = await expandirEstadio(banco, clubeId, 5000, "2027-06-01");

    expect(resultado).toEqual({ capacidadeNova: 35000, custo: 5000000 });
    const estadio = await criarEstadioRepositorio(async () => banco).buscarDoClube(clubeId, banco);
    expect(estadio?.capacidade).toBe(35000);
    const lancamento = (
      await criarFinancaRepositorio(async () => banco).listarDoClube(clubeId)
    ).find((l) => l.categoria === "ESTADIO");
    expect(lancamento).toMatchObject({ tipo: "DESPESA", valor: 5000000 });
    expect(await criarFinancaRepositorio(async () => banco).saldoDoClube(clubeId)).toBe(
      saldoAntes - 5000000,
    );
  });

  it("recusa fora da faixa, sem estádio, sem capacidade e sem saldo", async () => {
    const { banco, clubeId } = await clubeComEstadio(30000);
    await expect(expandirEstadio(banco, clubeId, 50, "2027-06-01")).rejects.toThrow(
      /pelo menos 100/,
    );
    await expect(expandirEstadio(banco, clubeId, 25000, "2027-06-01")).rejects.toThrow(
      /No máximo 20000/,
    );

    const semEstadio = await banco.execute(
      "INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id) VALUES ('Sem FC', 'SEM', '#000000', '#ffffff', 50, null)",
    );
    await expect(
      expandirEstadio(banco, semEstadio.lastInsertId as number, 1000, "2027-06-01"),
    ).rejects.toThrow(/não tem estádio/);

    const semCapacidade = await clubeComEstadio(null);
    await expect(
      expandirEstadio(semCapacidade.banco, semCapacidade.clubeId, 1000, "2027-06-01"),
    ).rejects.toThrow(/capacidade declarada/);

    const pobre = await clubeComEstadio(20000, 100000);
    await expect(expandirEstadio(pobre.banco, pobre.clubeId, 5000, "2027-06-01")).rejects.toThrow(
      /Saldo em caixa insuficiente/,
    );
    // Nada mudou na recusa.
    expect(
      (
        await criarEstadioRepositorio(async () => pobre.banco).buscarDoClube(
          pobre.clubeId,
          pobre.banco,
        )
      )?.capacidade,
    ).toBe(20000);
  });
});
