import { describe, expect, it } from "vitest";
import {
  extrairClubesDaFonte,
  extrairParticipantesDoJson,
  extrairParticipantesDoTxt,
  reconciliarParticipantes,
} from "./adaptador-openfootball";

const CLUBES_TXT = `= England

Arsenal FC, 1886, @ Emirates Stadium, London
  | Arsenal | FC Arsenal
Chelsea FC, 1905, @ Stamford Bridge, London
  | Chelsea | FC Chelsea
Wimbledon FC,         London
  | Wimbledon`;

const JOGOS_TXT = `= Brasileiro Série A 2025

# Teams      20

▪ Matchday 1
  Sat Mar 29 2025
    18:30  São Paulo FC            v SC Recife                0-0
           Cruzeiro EC             v Mirassol FC              2-1 (2-1)
    21:00  CR Flamengo             v SC Internacional         1-1 (0-1)

▪ Matchday 2
  Sat Apr 5
    18:30  SC Corinthians Paulista v CR Vasco da Gama         3-0 (2-0)
           Mirassol FC             v Fortaleza EC

▪ Matchday 1 (remarcado)
  Wed Jun 4
    20:00  Botafogo FR             v Ceará SC                 3-2 (1-0)`;

describe("extrairClubesDaFonte", () => {
  it("lê nome, ano, estádio, cidade e variantes; cidade sem ano funciona", () => {
    expect(extrairClubesDaFonte(CLUBES_TXT)).toEqual([
      {
        nome: "Arsenal FC",
        cidade: "London",
        estadioNome: "Emirates Stadium",
        anoFundacao: 1886,
        variantes: ["Arsenal", "FC Arsenal"],
      },
      {
        nome: "Chelsea FC",
        cidade: "London",
        estadioNome: "Stamford Bridge",
        anoFundacao: 1905,
        variantes: ["Chelsea", "FC Chelsea"],
      },
      {
        nome: "Wimbledon FC",
        cidade: "London",
        estadioNome: null,
        anoFundacao: null,
        variantes: ["Wimbledon"],
      },
    ]);
  });

  it("equipe satélite perde o marcador romano (ii) do cadastro espanhol)", () => {
    const clubes = extrairClubesDaFonte("Real Sociedad, San Sebastián\nii) Real Sociedad B\n");
    expect(clubes.map((c) => c.nome)).toEqual(["Real Sociedad", "Real Sociedad B"]);
  });
});

describe("extrairParticipantesDoTxt", () => {
  it("extrai título e participantes únicos na ordem, ignorando remarcação", () => {
    const { titulo, clubes } = extrairParticipantesDoTxt(JOGOS_TXT);
    expect(titulo).toBe("Brasileiro Série A 2025");
    expect(clubes).toEqual([
      "São Paulo FC",
      "SC Recife",
      "Cruzeiro EC",
      "Mirassol FC",
      "CR Flamengo",
      "SC Internacional",
      "SC Corinthians Paulista",
      "CR Vasco da Gama",
      "Fortaleza EC",
      "Botafogo FR",
      "Ceará SC",
    ]);
  });
});

describe("extrairParticipantesDoJson", () => {
  it("extrai participantes do football.json (score em qualquer formato)", () => {
    const bruto = {
      name: "Österr. Bundesliga 2025/26",
      matches: [
        {
          round: "1. Round",
          date: "2025-08-01",
          team1: "LASK",
          team2: "Sturm Graz",
          score: { ft: [0, 2], ht: [0, 2] },
        },
        {
          round: "1. Round",
          date: "2025-08-02",
          team1: "Wolfsberger AC",
          team2: "SCR Altach",
          score: [0, 2],
        },
        { round: "2. Round", date: "2025-08-09", team1: "Sturm Graz", team2: "LASK" },
      ],
    };
    expect(extrairParticipantesDoJson(bruto)).toEqual({
      titulo: "Österr. Bundesliga 2025/26",
      clubes: ["LASK", "Sturm Graz", "Wolfsberger AC", "SCR Altach"],
    });
  });

  it("recusa estrutura que não é football.json", () => {
    expect(() => extrairParticipantesDoJson({ jogos: [] })).toThrow(/matches/);
    expect(() => extrairParticipantesDoJson(null)).toThrow(/matches/);
  });
});

describe("reconciliarParticipantes", () => {
  it("casa por variantes, deriva o código e lista não encontrados e duplicados", () => {
    const clubes = [
      ...extrairClubesDaFonte(CLUBES_TXT),
      {
        nome: "Arsenal de Sarandi",
        cidade: "Sarandi",
        estadioNome: null,
        anoFundacao: 1957,
        variantes: ["Arsenal"],
      },
    ];

    const relatorio = reconciliarParticipantes(
      ["Arsenal", "Chelsea FC", "Clube Fantasma FC"],
      clubes,
      "england",
    );

    expect(relatorio.reconciliados.map((r) => [r.nomeNosJogos, r.codigoClube])).toEqual([
      ["Arsenal", "club:england:arsenal-fc"],
      ["Chelsea FC", "club:england:chelsea-fc"],
    ]);
    expect(relatorio.reconciliados[0]?.clube.nome).toBe("Arsenal FC");
    expect(relatorio.naoEncontrados).toEqual(["Clube Fantasma FC"]);
    expect(relatorio.duplicadosNaFonte).toEqual(["arsenal"]);
  });
});
