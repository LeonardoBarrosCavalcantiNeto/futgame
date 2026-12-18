import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarParticipacaoRepositorio } from "./participacao-repositorio";

async function prepararBase() {
  const banco = await criarBancoDeTeste();
  await banco.execute("INSERT INTO competicoes (id, nome, tipo) VALUES (1, 'Série A', 'LIGA')");
  await banco.execute(
    "INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (1, 1, 2027, 'EM_ANDAMENTO')",
  );
  await banco.execute(
    `INSERT INTO etapas (id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, quantidade_participantes)
     VALUES ('regular@1', 1, 'Fase regular', 'liga', 1, 2, 20)`,
  );
  await banco.execute(
    "INSERT INTO grupos (id, etapa_id, nome) VALUES ('grupo-a@1', 'regular@1', 'Grupo A')",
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

describe("criarParticipacaoRepositorio (8.3)", () => {
  it("registra participação e lê de volta (por temporada e por clube)", async () => {
    const { banco, ids } = await prepararBase();
    const repositorio = criarParticipacaoRepositorio(async () => banco);

    await repositorio.registrar(ids[0]!, 1, "regular@1");
    await repositorio.registrar(ids[1]!, 1, "regular@1", "grupo-a@1");

    const daTemporada = await repositorio.listarDaTemporada(1);
    expect(daTemporada).toHaveLength(2);
    expect(daTemporada[0]).toEqual({
      clubeId: ids[0],
      temporadaId: 1,
      etapaId: "regular@1",
      grupoId: null,
    });

    const doClube = await repositorio.listarDoClube(ids[1]!, 1);
    expect(doClube).toHaveLength(1);
    expect(doClube[0]?.grupoId).toBe("grupo-a@1");
  });

  it("re-registrar a mesma participação não duplica (reabrir temporada é seguro)", async () => {
    const { banco, ids } = await prepararBase();
    const repositorio = criarParticipacaoRepositorio(async () => banco);

    await repositorio.registrar(ids[0]!, 1, "regular@1");
    await repositorio.registrar(ids[0]!, 1, "regular@1");
    await repositorio.registrar(ids[0]!, 1, "regular@1", "grupo-x@1");

    expect(await repositorio.listarDaTemporada(1)).toHaveLength(1);
    // O grupo da primeira gravação se mantém (INSERT OR IGNORE).
    expect((await repositorio.listarDoClube(ids[0]!, 1))[0]?.grupoId).toBeNull();
  });
});
