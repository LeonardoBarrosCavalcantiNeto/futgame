import { describe, expect, it } from "vitest";
import { premiacaoAcumuladaPorFases, premiacaoPorPosicao } from "../financas/receitas";
import { acessosERebaixamentos } from "./acesso";
import { calcularClassificacaoPorRegras, type ResultadoJogo } from "./classificacao";
import { resolverVagas } from "./vagas";

function jogo(casa: number, fora: number, golsCasa: number, golsFora: number): ResultadoJogo {
  return { casa, fora, golsCasa, golsFora };
}

describe("classificação por regras configuráveis", () => {
  it("desempate por cartões quando o regulamento manda", () => {
    // 1 e 2 empatam em tudo no campo; o 2 tem menos amarelos.
    const jogos = [jogo(1, 2, 0, 0), jogo(1, 3, 1, 0), jogo(2, 3, 1, 0)];
    const tabela = calcularClassificacaoPorRegras(
      [1, 2, 3],
      jogos,
      [{ criterio: "pontos" }, { criterio: "cartoes-amarelos" }],
      {
        cartoesPorClube: new Map([
          [1, { amarelos: 5, vermelhos: 0 }],
          [2, { amarelos: 2, vermelhos: 0 }],
          [3, { amarelos: 0, vermelhos: 0 }],
        ]),
      },
    );
    expect(tabela.map((l) => l.clubeId)).toEqual([2, 1, 3]);
  });

  it("gols fora decide antes do confronto direto quando declarado primeiro", () => {
    // 1 e 2 empatados em pontos/saldo; 2 fez mais gols fora de casa.
    const jogos = [jogo(1, 2, 1, 1), jogo(2, 1, 0, 0), jogo(1, 3, 0, 0), jogo(2, 3, 0, 0)];
    const tabela = calcularClassificacaoPorRegras([1, 2, 3], jogos, [
      { criterio: "pontos" },
      { criterio: "gols-fora" },
    ]);
    expect(tabela[0]?.clubeId).toBe(2);
  });

  it("confronto direto em mini-tabela desempata o grupo empatado", () => {
    // 1 e 2 empatados em pontos; o 2 venceu o confronto direto entre eles.
    const jogos = [jogo(1, 2, 0, 1), jogo(1, 3, 1, 0), jogo(2, 4, 0, 1), jogo(3, 4, 0, 1)];
    const tabela = calcularClassificacaoPorRegras([1, 2, 3, 4], jogos, [
      { criterio: "pontos" },
      { criterio: "confronto-direto" },
    ]);
    expect(tabela.map((l) => l.clubeId)).toEqual([4, 2, 1, 3]);
  });
});

describe("acesso e rebaixamento por regra", () => {
  it("separa diretos e playoffs das duas pontas", () => {
    const classificacao = Array.from({ length: 20 }, (_, i) => ({
      posicao: i + 1,
      clubeId: 100 + i,
      jogos: 0,
      vitorias: 0,
      empates: 0,
      derrotas: 0,
      golsPro: 0,
      golsContra: 0,
      saldo: 0,
      pontos: 0,
    }));
    const resultado = acessosERebaixamentos(classificacao, {
      temporadaId: "t",
      promovidosDiretos: 2,
      participantesPlayoffAcesso: 4,
      rebaixadosDiretos: 4,
      participantesPlayoffPermanencia: 0,
    });
    expect(resultado.promovidosDiretos).toEqual([100, 101]);
    expect(resultado.classificadosPlayoffAcesso).toEqual([102, 103, 104, 105]);
    expect(resultado.rebaixadosDiretos).toEqual([116, 117, 118, 119]);
  });

  it("rejeita regra maior que o número de clubes", () => {
    expect(() =>
      acessosERebaixamentos(
        [
          {
            posicao: 1,
            clubeId: 1,
            jogos: 0,
            vitorias: 0,
            empates: 0,
            derrotas: 0,
            golsPro: 0,
            golsContra: 0,
            saldo: 0,
            pontos: 0,
          },
        ],
        {
          temporadaId: "t",
          promovidosDiretos: 2,
          participantesPlayoffAcesso: 0,
          rebaixadosDiretos: 0,
          participantesPlayoffPermanencia: 0,
        },
      ),
    ).toThrow(/não cabe/);
  });
});

describe("resolução de vagas duplicadas", () => {
  it("clube com dois direitos: o prioritário vale, o outro é absorvido e a vaga redistribui", () => {
    const direitos = [
      { clubeId: 1, destinoId: "libertadores", origem: "campeao-copa", prioridade: 1 },
      { clubeId: 1, destinoId: "libertadores", origem: "liga-1", prioridade: 5 },
      { clubeId: 2, destinoId: "libertadores", origem: "liga-2", prioridade: 2 },
      { clubeId: 3, destinoId: "libertadores", origem: "liga-3", prioridade: 3 },
      { clubeId: 4, destinoId: "sul-americana", origem: "liga-4", prioridade: 1 },
    ];
    const resolucao = resolverVagas(direitos, "libertadores", 2);
    expect(resolucao.classificados).toEqual([1, 2]);
    expect(resolucao.absorvIds.map((d) => d.origem)).toEqual(["liga-1"]);
    expect(resolucao.naoPreenchidas).toBe(0);
    expect(resolverVagas(direitos, "libertadores", 5).naoPreenchidas).toBe(2);
  });
});

describe("premiação por posição e por fase", () => {
  it("posição fora da tabela rende zero; fase acumulada soma só o superado", () => {
    expect(premiacaoPorPosicao([1_000_000, 500_000], 2)).toBe(500_000);
    expect(premiacaoPorPosicao([1_000_000], 5)).toBe(0);
    // Caiu nas quartas: recebeu a fase de grupos, não o prêmio das quartas.
    expect(premiacaoAcumuladaPorFases([100, 200, 400, 800], 2)).toBe(300);
    expect(premiacaoAcumuladaPorFases([100, 200], 9)).toBe(300);
  });
});
