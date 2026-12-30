import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada, clubeIdsDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { abrirTemporadas } from "./servico-carreira";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

function elenco(nomeClube: string) {
  const linha = (i: number) => ({
    nome: `${nomeClube} Linha ${i}`,
    dataNascimento: "2000-01-01",
    nacionalidade: "Brasil",
    posicao: "ATA",
    pe: "D" as const,
    potencial: 70,
    atributos: { ritmo: 70, finalizacao: 70, passe: 70, drible: 70, defesa: 70, fisico: 70 },
  });
  const goleiro = (i: number) => ({
    nome: `${nomeClube} Goleiro ${i}`,
    dataNascimento: "2000-01-01",
    nacionalidade: "Brasil",
    posicao: "GOL",
    pe: "D" as const,
    potencial: 70,
    atributos: {
      elasticidade: 70,
      manejo: 70,
      chute: 70,
      reflexos: 70,
      velocidadeGol: 70,
      posicionamento: 70,
    },
  });
  return [goleiro(1), goleiro(2), ...Array.from({ length: 16 }, (_, i) => linha(i + 1))];
}

function clube(nome: string, competicao: string | null, estadual?: string) {
  return {
    nome,
    sigla: nome.slice(0, 3).toUpperCase(),
    corPrimaria: "#ff0000",
    corSecundaria: "#ffffff",
    reputacao: 60,
    ...(competicao ? { competicao } : {}),
    ...(estadual ? { estadual } : {}),
    jogadores: elenco(nome),
  };
}

/** Liga única (Série D, 4 clubes) + estadual (6 clubes sem divisão inscritos, 1 vaga para a Série D). */
function packEstadual(): Pack {
  return {
    formato: 1,
    nome: "Pack Estadual de Teste",
    competicoes: [
      { nome: "Série D", tipo: "LIGA", nivel: 4 },
      { nome: "Estadual Teste", tipo: "ESTADUAL", sobem: 1, classificaPara: "Série D" },
    ],
    clubes: [
      clube("Alfa FC", "Série D"),
      clube("Beta FC", "Série D"),
      clube("Gama FC", "Série D"),
      clube("Delta FC", "Série D"),
      clube("Épsilon FC", null, "Estadual Teste"),
      clube("Zeta FC", null, "Estadual Teste"),
      clube("Eta FC", null, "Estadual Teste"),
      clube("Teta FC", null, "Estadual Teste"),
      clube("Iota FC", null, "Estadual Teste"),
      clube("Capa FC", null, "Estadual Teste"),
    ],
  } as unknown as Pack;
}

describe("estadual — infra no motor (9.27)", () => {
  it("abre a temporada do estadual junto das ligas e persiste tipo/classificaPara", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await importarPackNoBanco(banco, packEstadual());

    const competicoes = await repositorios.competicoes.listar();
    expect(competicoes.find((c) => c.nome === "Estadual Teste")?.tipo).toBe("ESTADUAL");
    expect(competicoes.find((c) => c.nome === "Estadual Teste")?.classificaPara).toBe("Série D");

    const temporadas = await abrirTemporadas(repositorios, "2027-01-01", 1);
    expect(temporadas.map((t) => t.competicao.nome).sort()).toEqual(["Estadual Teste", "Série D"]);
    const estadual = temporadas.find((t) => t.competicao.tipo === "ESTADUAL");
    const partidas = await repositorios.partidas.listarDaTemporada(estadual!.temporada.id);
    expect(partidas.length).toBeGreaterThan(0);
  });

  it("virada: o melhor sem divisão ganha a vaga na Série D e segue no estadual", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await importarPackNoBanco(banco, packEstadual());
    const temporadas = await abrirTemporadas(repositorios, "2027-01-01", 1);

    // Ano inteiro jogado com resultado fixo (mandante 2x0) em todas as partidas.
    await banco.execute(
      "UPDATE partidas SET status = 'FINALIZADA', gols_mandante = 2, gols_visitante = 0",
    );

    const estadual = temporadas.find((t) => t.competicao.tipo === "ESTADUAL")!;
    const serieD = temporadas.find((t) => t.competicao.tipo === "LIGA")!;
    const tabela = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      estadual.competicao.id,
      estadual.temporada.id,
      undefined,
      repositorios.participacoes,
    );
    const esperado = tabela[0]!.clubeId;

    const resultado = await virarTemporada(
      repositorios,
      async () => banco,
      temporadas,
      "2027-12-31",
      1,
    );

    expect(resultado.movimentacoes).toContainEqual({
      clubeId: esperado,
      origemId: estadual.competicao.id,
      destinoId: serieD.competicao.id,
    });

    // Série D de 2028 joga com os 4 originais + o promovido (o override da
    // virada monta as partidas; no formato 1 o atalho `competicao_id` segue
    // apontando o estadual — limitação documentada do atalho único).
    const serieD2028 = await repositorios.temporadas.buscar(serieD.competicao.id, 2028);
    const partidasD2028 = await repositorios.partidas.listarDaTemporada(serieD2028!.id);
    const clubesD2028 = new Set([
      ...partidasD2028.map((p) => p.mandanteId),
      ...partidasD2028.map((p) => p.visitanteId),
    ]);
    expect(clubesD2028.size).toBe(5);
    expect(clubesD2028.has(esperado)).toBe(true);

    const estadual2028 = await repositorios.temporadas.buscar(estadual.competicao.id, 2028);
    const clubesEst2028 = await clubeIdsDaTemporada(
      repositorios.competicoes,
      repositorios.participacoes,
      estadual.competicao.id,
      estadual2028!.id,
    );
    expect(clubesEst2028).toHaveLength(6);
    expect(clubesEst2028).toContain(esperado);
  });
});
