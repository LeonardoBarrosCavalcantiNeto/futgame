import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarTituloRepositorio } from "./titulo-repositorio";

async function prepararBase() {
  const banco = await criarBancoDeTeste();
  await banco.execute("INSERT INTO competicoes (id, nome, tipo) VALUES (1, 'Série A', 'LIGA')");
  await banco.execute(
    "INSERT INTO competicoes (id, nome, tipo) VALUES (2, 'Copa do Brasil', 'COPA')",
  );
  await banco.execute(
    "INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (1, 1, 2027, 'ENCERRADA')",
  );
  await banco.execute(
    "INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (2, 2, 2027, 'ENCERRADA')",
  );
  await banco.execute(
    "INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (3, 1, 2028, 'EM_ANDAMENTO')",
  );
  for (const nome of ["Clube A", "Clube B"]) {
    await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao)
       VALUES ($1, $2, '#ff0000', '#ffffff', 60)`,
      [nome, nome.slice(0, 3).toUpperCase()],
    );
  }
  const ids = await banco.select<{ id: number }[]>("SELECT id FROM clubes ORDER BY id");
  return { banco, ids: ids.map((i) => i.id) };
}

describe("criarTituloRepositorio (8.2B-4)", () => {
  it("registra o campeão e lê o histórico com competição e ano", async () => {
    const { banco, ids } = await prepararBase();
    const repositorio = criarTituloRepositorio(async () => banco);

    await repositorio.registrar(ids[0]!, 1, 1); // Série A 2027
    await repositorio.registrar(ids[0]!, 2, 2); // Copa 2027
    await repositorio.registrar(ids[1]!, 1, 3); // Série A 2028

    const historico = await repositorio.listarDoClube(ids[0]!);
    expect(historico).toHaveLength(2);
    // Mesmo ano: ordem por competição (Série A antes da Copa).
    expect(historico[0]).toMatchObject({
      clubeId: ids[0],
      competicaoNome: "Série A",
      ano: 2027,
    });
    expect(historico[1]).toMatchObject({ competicaoNome: "Copa do Brasil", ano: 2027 });
  });

  it("re-registrar o mesmo título não duplica (retomada da virada/final é segura)", async () => {
    const { banco, ids } = await prepararBase();
    const repositorio = criarTituloRepositorio(async () => banco);

    await repositorio.registrar(ids[0]!, 1, 1);
    await repositorio.registrar(ids[0]!, 1, 1);
    // Outro clube tentando registrar a mesma edição não sobrescreve o campeão.
    await repositorio.registrar(ids[1]!, 1, 1);

    expect(await repositorio.listarDoClube(ids[0]!)).toHaveLength(1);
    expect(await repositorio.listarDoClube(ids[1]!)).toEqual([]);
  });
});
