import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { gerarPackDePais } from "../core/pack/molde-competicao";
import { MOLDE_BRASIL } from "../core/pack/paises/brasil";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import type { Banco } from "./banco";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";

async function importar() {
  const banco = await criarBancoDeTeste();
  const resumo = await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  return { banco, resumo };
}

async function contar(banco: Banco, consulta: string): Promise<number> {
  const linhas = await banco.select<{ total: number }[]>(consulta);
  return linhas[0]?.total ?? 0;
}

async function idsDosClubes(banco: Banco): Promise<number[]> {
  const linhas = await banco.select<{ id: number }[]>("SELECT id FROM clubes ORDER BY id");
  return linhas.map((linha) => linha.id);
}

describe("importarPackNoBanco com o pack de desenvolvimento", () => {
  it("importa 2 competições, 40 clubes e 800 jogadores com atributos e contratos", async () => {
    const { banco, resumo } = await importar();
    expect(resumo).toEqual({ competicoes: 2, clubes: 40, jogadores: 800 });
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM competicoes")).toBe(2);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM clubes")).toBe(40);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM jogadores")).toBe(800);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM atributos_jogador")).toBe(800);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM contratos")).toBe(800);
  });

  it("liga 20 clubes à Série A e 20 à Série B", async () => {
    const { banco } = await importar();
    for (const nome of ["Série A", "Série B"]) {
      const total = await contar(
        banco,
        `SELECT COUNT(*) AS total FROM clubes c
         JOIN competicoes p ON p.id = c.competicao_id WHERE p.nome = '${nome}'`,
      );
      expect(total).toBe(20);
    }
  });

  it("lê o elenco de um clube do banco, com 2 goleiros", async () => {
    const { banco } = await importar();
    const [primeiro] = await idsDosClubes(banco);
    if (primeiro === undefined) throw new Error("Sem clubes.");

    const elenco = await jogadorRepositorio.listarPorClube(primeiro, banco);
    expect(elenco).toHaveLength(20);
    expect(elenco.filter((j) => j.posicao === "GOL")).toHaveLength(2);
  });

  it("monta escalações e simula uma partida com elencos lidos do banco", async () => {
    const { banco } = await importar();
    const [primeiro, segundo] = await idsDosClubes(banco);
    if (primeiro === undefined || segundo === undefined) throw new Error("Sem clubes.");

    const casa = montarEscalacao(
      await jogadorRepositorio.listarPorClube(primeiro, banco),
      "4-3-3",
      primeiro,
    );
    const fora = montarEscalacao(
      await jogadorRepositorio.listarPorClube(segundo, banco),
      "4-3-3",
      segundo,
    );
    const resultado = simularPartida(casa, fora, 1);
    expect(resultado.placar.casa).toBeGreaterThanOrEqual(0);
    expect(resultado.placar.fora).toBeGreaterThanOrEqual(0);
  });

  it("recusa importar o mesmo pack duas vezes", async () => {
    const { banco } = await importar();
    await expect(importarPackNoBanco(banco, gerarPackDesenvolvimento(1))).rejects.toThrow();
  });

  it("pack Brasil (formato 2): persiste país/formato/etapas e abre Série C em turno único", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE_BRASIL, 1));

    expect(await contar(banco, "SELECT COUNT(*) AS total FROM paises")).toBe(1);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM confederacoes")).toBe(1);
    const serieC = await banco.select<{ formato_id: string }[]>(
      "SELECT formato_id FROM competicoes WHERE nome = 'Série C'",
    );
    expect(serieC[0]?.formato_id).toBe("liga-turno-unico");

    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);
    const daSerieC = temporadas.find((t) => t.competicao.nome === "Série C")!;
    const partidasC = await repositorios.partidas.listarDaTemporada(daSerieC.temporada.id);
    expect(partidasC).toHaveLength(190); // 19 rodadas de turno único × 10 jogos
    const daSerieA = temporadas.find((t) => t.competicao.nome === "Série A")!;
    expect((await repositorios.partidas.listarDaTemporada(daSerieA.temporada.id)).length).toBe(380);

    const etapas = await banco.select<{ id: string }[]>(
      "SELECT id FROM etapas WHERE temporada_id = $1",
      [daSerieC.temporada.id],
    );
    expect(etapas.map((e) => e.id)).toEqual([`regular@${daSerieC.temporada.id}`]);
  });
});
