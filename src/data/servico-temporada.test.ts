import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import {
  criarRepositoriosDaTemporada,
  iniciarTemporada,
  type RepositoriosDaTemporada,
} from "./servico-temporada";

async function prepararBanco(): Promise<RepositoriosDaTemporada> {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  return criarRepositoriosDaTemporada(async () => banco);
}

async function tabelaGravada(repositorios: RepositoriosDaTemporada, temporadaId: number) {
  const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
  return partidas.map((p) => `${p.rodada}:${p.mandanteId}-${p.visitanteId}`);
}

describe("iniciarTemporada", () => {
  it("cria a temporada de 2027 da Série A e da Série B, ainda não iniciadas", async () => {
    const repositorios = await prepararBanco();
    const iniciadas = await iniciarTemporada(repositorios, 2027, 1);

    expect(iniciadas.map((i) => i.competicao.nome)).toEqual(["Série A", "Série B"]);
    for (const { competicao, temporada } of iniciadas) {
      expect(temporada).toMatchObject({
        competicaoId: competicao.id,
        ano: 2027,
        status: "NAO_INICIADA",
      });
    }
  });

  it("grava 380 partidas agendadas por liga, 10 por rodada, nas datas do calendário", async () => {
    const repositorios = await prepararBanco();
    const iniciadas = await iniciarTemporada(repositorios, 2027, 1);

    for (const { temporada, calendario } of iniciadas) {
      const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
      expect(partidas).toHaveLength(380);
      expect(partidas.every((p) => p.status === "AGENDADA")).toBe(true);
      expect(await repositorios.partidas.listarDaRodada(temporada.id, 38)).toHaveLength(10);
      expect(partidas[0]?.data).toBe("2027-04-04");
      for (const partida of partidas) {
        expect(partida.data).toBe(calendario.datasDasRodadas[partida.rodada - 1]);
      }
      expect(await repositorios.partidas.proximaRodadaPendente(temporada.id)).toBe(1);
    }
  });

  it("faz cada clube jogar 19 vezes em casa e 19 fora, só contra clubes da própria liga", async () => {
    const repositorios = await prepararBanco();
    const iniciadas = await iniciarTemporada(repositorios, 2027, 1);

    for (const { competicao, temporada } of iniciadas) {
      const clubes = await repositorios.competicoes.listarIdsDosClubes(competicao.id);
      const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
      for (const clube of clubes) {
        expect(partidas.filter((p) => p.mandanteId === clube)).toHaveLength(19);
        expect(partidas.filter((p) => p.visitanteId === clube)).toHaveLength(19);
      }
      for (const partida of partidas) {
        expect(clubes).toContain(partida.mandanteId);
        expect(clubes).toContain(partida.visitanteId);
      }
    }
  });

  it("sorteia a tabela pela seed: mesma seed repete, outra seed muda", async () => {
    const primeira = await prepararBanco();
    const repetida = await prepararBanco();
    const diferente = await prepararBanco();

    const [a] = await iniciarTemporada(primeira, 2027, 1);
    const [b] = await iniciarTemporada(repetida, 2027, 1);
    const [c] = await iniciarTemporada(diferente, 2027, 2);
    if (!a || !b || !c) throw new Error("Temporada não criada.");

    const tabelaA = await tabelaGravada(primeira, a.temporada.id);
    expect(await tabelaGravada(repetida, b.temporada.id)).toEqual(tabelaA);
    expect(await tabelaGravada(diferente, c.temporada.id)).not.toEqual(tabelaA);
  });

  it("recusa iniciar a mesma temporada duas vezes, sem criar nada novo", async () => {
    const repositorios = await prepararBanco();
    const [primeira] = await iniciarTemporada(repositorios, 2027, 1);
    if (!primeira) throw new Error("Temporada não criada.");

    await expect(iniciarTemporada(repositorios, 2027, 1)).rejects.toThrow();
    expect(await repositorios.partidas.listarDaTemporada(primeira.temporada.id)).toHaveLength(380);
  });
});
