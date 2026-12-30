import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { abrirTemporadas, anoDaData } from "./servico-carreira";
import { criarRepositoriosDaTemporada } from "./servico-temporada";

async function preparar() {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  return { banco, repositorios: criarRepositoriosDaTemporada(async () => banco) };
}

describe("anoDaData", () => {
  it("lê o ano e recusa datas inválidas", () => {
    expect(anoDaData("2027-01-01")).toBe(2027);
    expect(anoDaData("2030-12-31")).toBe(2030);
    expect(() => anoDaData("abc")).toThrow();
    expect(() => anoDaData("27-01-01")).toThrow();
  });
});

describe("abrirTemporadas", () => {
  it("em jogo novo, cria as temporadas das duas ligas e dos 4 estaduais no ano da data do save", async () => {
    const { repositorios } = await preparar();
    const temporadas = await abrirTemporadas(repositorios, "2027-01-01", 1);

    // Ligas primeiro (por nível), estaduais depois (nível nulo, por id).
    expect(temporadas.map((t) => t.competicao.nome)).toEqual([
      "Série A",
      "Série B",
      "Estadual Leste",
      "Estadual Oeste",
      "Estadual Norte",
      "Estadual Sul",
    ]);
    for (const { competicao, temporada, calendario } of temporadas) {
      expect(temporada.ano).toBe(2027);
      expect(calendario.ano).toBe(2027);
      // Ligas com 20 clubes (380 jogos); estaduais com 10 (90 jogos).
      expect(await repositorios.partidas.listarDaTemporada(temporada.id)).toHaveLength(
        competicao.tipo === "LIGA" ? 380 : 90,
      );
    }
  });

  it("ao carregar um jogo existente, devolve as mesmas temporadas sem duplicar nada", async () => {
    const { repositorios } = await preparar();
    const criadas = await abrirTemporadas(repositorios, "2027-01-01", 1);
    const carregadas = await abrirTemporadas(repositorios, "2027-06-15", 2);

    expect(carregadas.map((t) => t.temporada.id)).toEqual(criadas.map((t) => t.temporada.id));
    for (const { competicao, temporada } of carregadas) {
      expect(await repositorios.partidas.listarDaTemporada(temporada.id)).toHaveLength(
        competicao.tipo === "LIGA" ? 380 : 90,
      );
    }
  });

  it("em outro ano sem temporada, cria as temporadas desse ano", async () => {
    const { banco, repositorios } = await preparar();
    const de2027 = await abrirTemporadas(repositorios, "2027-01-01", 1);
    const de2028 = await abrirTemporadas(repositorios, "2028-01-01", 1);

    expect(de2028[0]?.calendario.ano).toBe(2028);
    expect(de2028[0]?.temporada.id).not.toBe(de2027[0]?.temporada.id);
    const total = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM temporadas",
    );
    // 2 anos x (Série A + Série B + Copa do Brasil)
    expect(total[0]?.total).toBe(14);
  });
});
