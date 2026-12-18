import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { gerarPackDePais } from "../core/pack/molde-competicao";
import { MOLDE_BRASIL } from "../core/pack/paises/brasil";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import type { Pack } from "../core/pack/schema-pack";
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

  it("grava os códigos externos do pack em clubes e jogadores (8.1)", async () => {
    const banco = await criarBancoDeTeste();
    const pack: Pack = {
      formato: 1,
      nome: "Pack com Códigos",
      competicoes: [{ nome: "Liga Alfa", tipo: "LIGA", nivel: 1 }],
      clubes: [
        {
          codigo: "club:brasil:clube-a",
          nome: "Clube A",
          sigla: "CLA",
          corPrimaria: "#ff0000",
          corSecundaria: "#ffffff",
          reputacao: 60,
          competicao: "Liga Alfa",
          jogadores: [
            {
              codigo: "player:fulano-da-silva",
              nome: "Fulano da Silva",
              dataNascimento: "2000-05-10",
              nacionalidade: "Brasil",
              posicao: "ATA",
              pe: "D",
              potencial: 80,
              atributos: {
                ritmo: 70,
                finalizacao: 75,
                passe: 60,
                drible: 65,
                defesa: 30,
                fisico: 68,
              },
            },
          ],
        },
        {
          codigo: "club:brasil:clube-b",
          nome: "Clube B",
          sigla: "CLB",
          corPrimaria: "#0000ff",
          corSecundaria: "#ffffff",
          reputacao: 55,
          competicao: "Liga Alfa",
          jogadores: [
            {
              nome: "Sem Código",
              dataNascimento: "1999-01-01",
              nacionalidade: "Brasil",
              posicao: "MC",
              pe: "E",
              potencial: 70,
              atributos: {
                ritmo: 60,
                finalizacao: 55,
                passe: 70,
                drible: 60,
                defesa: 50,
                fisico: 65,
              },
            },
          ],
        },
      ],
    };
    await importarPackNoBanco(banco, pack);

    const clubes = await banco.select<{ nome: string; codigo: string | null }[]>(
      "SELECT nome, codigo FROM clubes ORDER BY id",
    );
    expect(clubes.map((c) => [c.nome, c.codigo])).toEqual([
      ["Clube A", "club:brasil:clube-a"],
      ["Clube B", "club:brasil:clube-b"],
    ]);
    const jogadores = await banco.select<{ nome: string; codigo: string | null }[]>(
      "SELECT nome, codigo FROM jogadores ORDER BY id",
    );
    expect(jogadores.map((j) => [j.nome, j.codigo])).toEqual([
      ["Fulano da Silva", "player:fulano-da-silva"],
      ["Sem Código", null],
    ]);

    // Leitura pelos repositórios, por id e por código externo.
    const elenco = await jogadorRepositorio.listarPorClube(1, banco);
    expect(elenco[0]?.codigo).toBe("player:fulano-da-silva");
    expect((await jogadorRepositorio.buscarPorCodigo("player:fulano-da-silva", banco))?.nome).toBe(
      "Fulano da Silva",
    );
    expect(await jogadorRepositorio.buscarPorCodigo("player:inexistente", banco)).toBeNull();
  });

  it("pack antigo sem códigos (formato 1/2) deixa as colunas nulas", async () => {
    const { banco } = await importar();
    const nulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM clubes WHERE codigo IS NULL",
    );
    expect(nulos[0]?.total).toBe(40);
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
