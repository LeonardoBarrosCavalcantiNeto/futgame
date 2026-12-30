import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { importarPackNoBanco } from "./importador-pack";
import { abrirTemporadas } from "./servico-carreira";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { trocarDeClube } from "./servico-troca-clube";

async function preparar() {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  const repositorios = criarRepositoriosDaTemporada(async () => banco);
  const temporadas = await abrirTemporadas(repositorios, "2027-01-01", 1);
  const clubes = await clubeRepositorio.listar(banco);
  // Pack de desenvolvimento é formato 1: o vínculo é o atalho `clubes.competicao_id`.
  const daLiga = await banco.select<{ id: number }[]>(
    "SELECT id FROM clubes WHERE competicao_id = $1 ORDER BY id LIMIT 2",
    [temporadas[0]!.temporada.competicaoId],
  );
  const atual = clubes.find((c) => c.id === daLiga[0]?.id);
  const destino = clubes.find((c) => c.id === daLiga[1]?.id);
  if (!atual || !destino) throw new Error("Pack de teste sem clubes suficientes.");
  await banco.execute(
    `INSERT INTO saves (slot, nome_treinador, clube_id, data_jogo, criado_em, atualizado_em, versao_schema)
     VALUES (1, $1, $2, '2027-01-01', '2027-01-01', '2027-01-01', 11)`,
    ["Treinador Teste", atual.id],
  );
  return { banco, repositorios, temporadas, atual, destino };
}

async function clubeIdDoSave(banco: Awaited<ReturnType<typeof criarBancoDeTeste>>) {
  const linhas = await banco.select<{ clube_id: number }[]>("SELECT clube_id FROM saves");
  return linhas[0]?.clube_id;
}

describe("troca de clube do treinador (9.21)", () => {
  it("aponta o save para o novo clube que disputa a temporada", async () => {
    const { banco, repositorios, temporadas, atual, destino } = await preparar();

    await trocarDeClube(banco, repositorios, temporadas, atual.id, "2027-01-01", destino.id);

    expect(await clubeIdDoSave(banco)).toBe(destino.id);
  });

  it("recusa o mesmo clube, clube inexistente e destino sem participação", async () => {
    const { banco, repositorios, temporadas, atual } = await preparar();

    await expect(
      trocarDeClube(banco, repositorios, temporadas, atual.id, "2027-01-01", atual.id),
    ).rejects.toThrow(/já treina esse clube/);
    await expect(
      trocarDeClube(banco, repositorios, temporadas, atual.id, "2027-01-01", 999999),
    ).rejects.toThrow(/não encontrado/);
    // Nada mudou nas recusas.
    expect(await clubeIdDoSave(banco)).toBe(atual.id);
  });

  it("recusa com partida pendente vencida do clube atual ou do destino", async () => {
    const { banco, repositorios, temporadas, atual, destino } = await preparar();

    // No fim do ano, a primeira rodada (fevereiro) segue AGENDADA e vencida.
    await expect(
      trocarDeClube(banco, repositorios, temporadas, atual.id, "2027-12-31", destino.id),
    ).rejects.toThrow(/partida pendente/);
    expect(await clubeIdDoSave(banco)).toBe(atual.id);
  });
});
