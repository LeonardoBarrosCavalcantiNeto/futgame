import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import {
  criarCena,
  MS_POR_TICK,
  PASSOS_DA_FALTA,
  PASSOS_DO_CHUTE,
  PASSOS_POR_RESULTADO,
  PASSOS_POR_TICK,
} from "./cena";
import { simularPartida } from "./partida";
import { TICKS_POR_PARTIDA } from "./tipos-partida";

const casa = escalar(() => 72, 1, 0);
const fora = escalar(() => 70, 2, 100);
const escalacoes = { CASA: casa, FORA: fora };
const resultado = simularPartida(casa, fora, 11);
const cena = criarCena(resultado, escalacoes);

const MS_POR_PASSO = MS_POR_TICK / PASSOS_POR_TICK;
const TOTAL_PASSOS = Math.round(cena.duracaoMs / MS_POR_PASSO);
const PASSO_DA_SAIDA_DO_2O_TEMPO = Math.round(
  cena.inicioDoTickMs(TICKS_POR_PARTIDA / 2) / MS_POR_PASSO,
);
const CAMPO_X = 105;
const CAMPO_Y = 68;

/** Quantos jogadores já saíram de campo por cartão vermelho no instante informado. */
function expulsosAte(tempoMs: number): number {
  return resultado.eventos.filter(
    (evento) =>
      evento.tipo === "CARTAO_VERMELHO" && tempoMs >= cena.inicioDoTickMs(evento.tick + 1),
  ).length;
}

describe("criarCena", () => {
  it("dura o número de ticks vezes a duração de cada tick", () => {
    expect(cena.totalTicks).toBe(TICKS_POR_PARTIDA);
    expect(cena.duracaoMs).toBeGreaterThanOrEqual(TICKS_POR_PARTIDA * MS_POR_TICK);
    expect(cena.inicioDoTickMs(0)).toBe(0);
    expect(cena.inicioDoTickMs(TICKS_POR_PARTIDA)).toBe(cena.duracaoMs);
    expect(cena.tickEm(-10)).toBe(0);
    expect(cena.tickEm(cena.inicioDoTickMs(3) + 1)).toBe(3);
    expect(cena.tickEm(cena.duracaoMs * 2)).toBe(TICKS_POR_PARTIDA - 1);
  });

  it("dá mais tempo aos ticks de chute", () => {
    const chutes = resultado.ticks.flatMap((registro, tick) =>
      registro.lance.tipo === "CHUTE" ? [tick] : [],
    );
    expect(chutes.length).toBeGreaterThan(5);
    for (const tick of chutes) {
      const duracao = cena.inicioDoTickMs(tick + 1) - cena.inicioDoTickMs(tick);
      const lance = resultado.ticks[tick]?.lance;
      const passos = lance?.tipo === "CHUTE" ? PASSOS_POR_RESULTADO[lance.resultado] : 0;
      expect(duracao).toBeCloseTo((passos * MS_POR_TICK) / PASSOS_POR_TICK, 5);
    }
  });

  it("é reproduzível com a mesma seed", () => {
    const outra = criarCena(resultado, escalacoes);
    for (const tempo of [0, 12345, 99999, 250000, cena.duracaoMs]) {
      expect(outra.quadroEm(tempo)).toEqual(cena.quadroEm(tempo));
    }
  });

  it("mantém os 22 jogadores dentro do campo", () => {
    for (let tempo = 0; tempo <= cena.duracaoMs; tempo += 250) {
      const quadro = cena.quadroEm(tempo);
      expect(quadro.jogadores).toHaveLength(22 - expulsosAte(tempo));
      for (const ponto of quadro.jogadores) {
        expect(ponto.x).toBeGreaterThanOrEqual(0);
        expect(ponto.x).toBeLessThanOrEqual(1);
        expect(ponto.y).toBeGreaterThanOrEqual(0);
        expect(ponto.y).toBeLessThanOrEqual(1);
      }
    }
  });

  it("começa com a bola no centro do campo", () => {
    const { bola } = cena.quadroEm(0);
    expect(Math.abs(bola.x - 0.5)).toBeLessThan(0.02);
    expect(Math.abs(bola.y - 0.5)).toBeLessThan(0.02);
  });

  it("move os jogadores de forma contínua, sem saltos", () => {
    let maiorSalto = 0;
    let anterior = cena.quadroEm(0);
    for (let k = 1; k <= TOTAL_PASSOS; k++) {
      const atual = cena.quadroEm(k * MS_POR_PASSO);
      if (k - 1 !== PASSO_DA_SAIDA_DO_2O_TEMPO) {
        atual.jogadores.forEach((jogador) => {
          const antes = anterior.jogadores.find((j) => j.id === jogador.id);
          if (!antes) return;
          const salto = Math.hypot(
            (jogador.x - antes.x) * CAMPO_X,
            (jogador.y - antes.y) * CAMPO_Y,
          );
          maiorSalto = Math.max(maiorSalto, salto);
        });
      }
      anterior = atual;
    }
    expect(maiorSalto).toBeLessThan(2.5);
  }, 30000);

  it("termina cada tick com a bola junto de quem a recebeu", () => {
    let maiorDistancia = 0;
    resultado.ticks.forEach((registro, tick) => {
      const quadro = cena.quadroEm(cena.inicioDoTickMs(tick + 1));
      const portador = quadro.jogadores.find((j) => j.id === registro.jogadorComBolaId);
      if (!portador) throw new Error("Portador não encontrado.");
      const distancia = Math.hypot(
        (quadro.bola.x - portador.x) * CAMPO_X,
        (quadro.bola.y - portador.y) * CAMPO_Y,
      );
      maiorDistancia = Math.max(maiorDistancia, distancia);
    });
    expect(maiorDistancia).toBeLessThan(1.6);
  });

  it("não deixa jogadores empilhados", () => {
    let menorDistancia = Number.POSITIVE_INFINITY;
    for (let tempo = 2000; tempo <= cena.duracaoMs; tempo += 200) {
      const { jogadores } = cena.quadroEm(tempo);
      for (let i = 0; i < jogadores.length; i++) {
        for (let j = i + 1; j < jogadores.length; j++) {
          const a = jogadores[i];
          const b = jogadores[j];
          if (!a || !b) continue;
          menorDistancia = Math.min(
            menorDistancia,
            Math.hypot((a.x - b.x) * CAMPO_X, (a.y - b.y) * CAMPO_Y),
          );
        }
      }
    }
    expect(menorDistancia).toBeGreaterThan(1);
  });

  it("faz cada jogador do time se mover de um jeito, e não todos juntos", () => {
    let somaDosDesvios = 0;
    const amostras = 10;

    for (let i = 0; i < amostras; i++) {
      const inicio = 30000 + i * 20000;
      const antes = cena.quadroEm(inicio);
      const depois = cena.quadroEm(inicio + 1000);
      const deslocamentos = depois.jogadores
        .map((jogador) => ({ jogador, antes: antes.jogadores.find((j) => j.id === jogador.id) }))
        .filter(({ jogador }) => jogador.lado === "CASA" && jogador.id !== 0)
        .map(({ jogador, antes: anterior }) => (jogador.x - (anterior?.x ?? jogador.x)) * CAMPO_X);

      const media = deslocamentos.reduce((a, b) => a + b, 0) / deslocamentos.length;
      const variancia =
        deslocamentos.reduce((soma, d) => soma + (d - media) ** 2, 0) / deslocamentos.length;
      somaDosDesvios += Math.sqrt(variancia);
    }

    expect(somaDosDesvios / amostras).toBeGreaterThan(0.5);
  });
});

function distanciaEmMetros(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot((a.x - b.x) * CAMPO_X, (a.y - b.y) * CAMPO_Y);
}

const perdas = resultado.ticks.flatMap((registro, tick) =>
  registro.lance.tipo === "PERDA" ? [{ registro, tick, lance: registro.lance }] : [],
);

describe("encenação das perdas de bola", () => {
  it("faz quem desarma chegar perto de quem perdeu a bola", () => {
    const desarmes = perdas.filter((p) => p.lance.causa === "DESARME");
    expect(desarmes.length).toBeGreaterThan(10);

    let comContato = 0;
    for (const { registro, tick, lance } of desarmes) {
      let menor = Number.POSITIVE_INFINITY;
      for (let passo = 0; passo <= PASSOS_POR_TICK; passo++) {
        const quadro = cena.quadroEm(cena.inicioDoTickMs(tick) + passo * MS_POR_PASSO);
        const perdedor = quadro.jogadores.find((j) => j.id === lance.perdedorId);
        const ladrao = quadro.jogadores.find((j) => j.id === registro.jogadorComBolaId);
        if (perdedor && ladrao) menor = Math.min(menor, distanciaEmMetros(perdedor, ladrao));
      }
      if (menor < 4) comContato += 1;
    }

    expect(comContato / desarmes.length).toBeGreaterThan(0.85);
  });

  it("leva a bola para fora do campo e a repõe na linha certa", () => {
    const foras = perdas.filter((p) => p.lance.causa === "BOLA_FORA");
    expect(foras.length).toBeGreaterThan(5);

    for (const { tick, lance } of foras) {
      let saiu = false;
      for (let passo = 0; passo <= PASSOS_POR_TICK; passo++) {
        const { bola } = cena.quadroEm(cena.inicioDoTickMs(tick) + passo * MS_POR_PASSO);
        if (bola.x < 0 || bola.x > 1 || bola.y < 0 || bola.y > 1) saiu = true;
      }
      expect(saiu).toBe(true);

      const parada = cena.quadroEm(cena.inicioDoTickMs(tick) + 25 * MS_POR_PASSO).bola;
      if (lance.zonaOrigem === "ATAQUE") {
        const x = parada.x * CAMPO_X;
        expect(Math.min(Math.abs(x - 5.5), Math.abs(x - 99.5))).toBeLessThan(0.05);
      } else {
        const y = parada.y * CAMPO_Y;
        expect(Math.min(Math.abs(y - 0.6), Math.abs(y - 67.4))).toBeLessThan(0.05);
      }
    }
  });

  it("mantém a bola dentro do campo nos ticks sem bola fora", () => {
    let violacoes = 0;
    resultado.ticks.forEach((registro, tick) => {
      if (registro.lance.tipo === "PERDA" && registro.lance.causa === "BOLA_FORA") return;
      for (let passo = 0; passo <= PASSOS_POR_TICK; passo++) {
        const { bola } = cena.quadroEm(cena.inicioDoTickMs(tick) + passo * MS_POR_PASSO);
        if (bola.x < -0.001 || bola.x > 1.001 || bola.y < -0.001 || bola.y > 1.001) violacoes += 1;
      }
    });
    expect(violacoes).toBe(0);
  });

  it("tem passes interceptados na partida de teste", () => {
    expect(perdas.filter((p) => p.lance.causa === "PASSE_INTERCEPTADO").length).toBeGreaterThan(10);
  });
});

const chutes = resultado.ticks.flatMap((registro, tick) =>
  registro.lance.tipo === "CHUTE" ? [{ registro, tick, lance: registro.lance }] : [],
);

describe("encenação dos chutes", () => {
  it("leva a bola para dentro das traves no gol", () => {
    const gols = chutes.filter((c) => c.lance.resultado === "GOL");
    expect(gols.length).toBeGreaterThan(0);

    for (const { registro, tick } of gols) {
      const atacanteEhCasa = registro.posse === "FORA";
      const { bola } = cena.quadroEm(cena.inicioDoTickMs(tick) + 50 * MS_POR_PASSO);
      const x = bola.x * CAMPO_X;
      expect(atacanteEhCasa ? x > CAMPO_X : x < 0).toBe(true);
      expect(Math.abs(bola.y * CAMPO_Y - CAMPO_Y / 2)).toBeLessThan(3.66);
    }
  });

  it("faz o goleiro chegar perto da bola na defesa", () => {
    const defesas = chutes.filter(
      (c) => c.lance.resultado === "DEFESA" || c.lance.resultado === "ESCANTEIO",
    );
    expect(defesas.length).toBeGreaterThan(0);

    for (const { tick, lance } of defesas) {
      const quadro = cena.quadroEm(cena.inicioDoTickMs(tick) + 50 * MS_POR_PASSO);
      const goleiro = quadro.jogadores.find((j) => j.id === lance.goleiroId);
      if (!goleiro) throw new Error("Goleiro não encontrado.");
      expect(distanciaEmMetros(goleiro, quadro.bola)).toBeLessThan(2);
    }
  });

  it("faz o artilheiro comemorar perto da bandeira de escanteio", () => {
    const gols = chutes.filter((c) => c.lance.resultado === "GOL");
    expect(gols.length).toBeGreaterThan(0);

    for (const { registro, tick, lance } of gols) {
      const quadro = cena.quadroEm(cena.inicioDoTickMs(tick) + 105 * MS_POR_PASSO);
      const artilheiro = quadro.jogadores.find((j) => j.id === lance.chutadorId);
      if (!artilheiro) throw new Error("Artilheiro não encontrado.");

      const x = artilheiro.x * CAMPO_X;
      const y = artilheiro.y * CAMPO_Y;
      const fundo = registro.posse === "FORA" ? CAMPO_X : 0;
      expect(Math.abs(x - fundo)).toBeLessThan(8);
      expect(Math.min(y, CAMPO_Y - y)).toBeLessThan(8);
    }
  });

  it("faz todos voltarem ao próprio campo antes da saída de bola", () => {
    const gols = chutes.filter((c) => c.lance.resultado === "GOL");
    expect(gols.length).toBeGreaterThan(0);

    for (const { registro, tick } of gols) {
      const quadro = cena.quadroEm(cena.inicioDoTickMs(tick) + 235 * MS_POR_PASSO);
      for (const jogador of quadro.jogadores) {
        if (jogador.id === registro.jogadorComBolaId) continue;
        const x = jogador.x * CAMPO_X;
        const naMetadeDaCasa = x < CAMPO_X / 2 + 6;
        const naMetadeDoFora = x > CAMPO_X / 2 - 6;
        expect(jogador.lado === "CASA" ? naMetadeDaCasa : naMetadeDoFora).toBe(true);
      }
    }
  });

  it("mantém a bola dentro do campo quando o goleiro defende", () => {
    const defesas = chutes.filter((c) => c.lance.resultado === "DEFESA");
    expect(defesas.length).toBeGreaterThan(0);

    for (const { tick } of defesas) {
      for (let passo = 0; passo <= PASSOS_DO_CHUTE; passo++) {
        const { bola } = cena.quadroEm(cena.inicioDoTickMs(tick) + passo * MS_POR_PASSO);
        expect(bola.x).toBeGreaterThanOrEqual(-0.001);
        expect(bola.x).toBeLessThanOrEqual(1.001);
        expect(bola.y).toBeGreaterThanOrEqual(-0.001);
        expect(bola.y).toBeLessThanOrEqual(1.001);
      }
    }
  });
});

describe("encenação do escanteio", () => {
  it("faz o cobrador esperar parado na bandeira antes de cruzar a bola", () => {
    let verificados = 0;

    for (let seed = 1; seed <= 20 && verificados < 3; seed++) {
      const partida = simularPartida(casa, fora, seed);
      const cenaDaPartida = criarCena(partida, escalacoes);

      partida.ticks.forEach((registro, tick) => {
        if (registro.lance.tipo !== "CHUTE" || registro.lance.resultado !== "ESCANTEIO") return;
        const proximo = partida.ticks[tick + 1];
        if (!proximo || proximo.lance.tipo !== "PASSE") return;
        verificados += 1;

        // No próprio tick do escanteio, a bola espera na bandeira (passos 74–166) e o cobrador fica lá.
        const inicio = cenaDaPartida.inicioDoTickMs(tick);
        const cobradorEm = (tempo: number) =>
          cenaDaPartida.quadroEm(tempo).jogadores.find((j) => j.id === registro.jogadorComBolaId);
        const antes = cobradorEm(inicio + 150 * MS_POR_PASSO);
        const depois = cobradorEm(inicio + 157 * MS_POR_PASSO);
        const bola = cenaDaPartida.quadroEm(inicio + 150 * MS_POR_PASSO).bola;
        if (!antes || !depois) throw new Error("Cobrador não encontrado.");
        // Parado na bandeira: quase não se move e está junto da bola.
        expect(distanciaEmMetros(antes, depois)).toBeLessThan(1.5);
        expect(distanciaEmMetros(antes, bola)).toBeLessThan(3);
      });
    }

    expect(verificados).toBeGreaterThan(0);
  }, 30000);

  it("faz o goleiro desviar a bola e a repõe na bandeira", () => {
    let verificados = 0;

    for (let seed = 1; seed <= 20 && verificados < 3; seed++) {
      const partida = simularPartida(casa, fora, seed);
      const cenaDaPartida = criarCena(partida, escalacoes);

      partida.ticks.forEach((registro, tick) => {
        if (registro.lance.tipo !== "CHUTE" || registro.lance.resultado !== "ESCANTEIO") return;
        verificados += 1;

        const inicio = cenaDaPartida.inicioDoTickMs(tick);
        const quadro = cenaDaPartida.quadroEm(inicio + 50 * MS_POR_PASSO);
        const { goleiroId } = registro.lance;
        const goleiro = quadro.jogadores.find((j) => j.id === goleiroId);
        if (!goleiro) throw new Error("Goleiro não encontrado.");
        expect(distanciaEmMetros(goleiro, quadro.bola)).toBeLessThan(2);

        const parada = cenaDaPartida.quadroEm(inicio + 76 * MS_POR_PASSO).bola;
        const x = parada.x * CAMPO_X;
        const y = parada.y * CAMPO_Y;
        expect(Math.min(Math.abs(x - 0.6), Math.abs(x - (CAMPO_X - 0.6)))).toBeLessThan(0.05);
        expect(Math.min(Math.abs(y - 0.6), Math.abs(y - (CAMPO_Y - 0.6)))).toBeLessThan(0.05);
      });
    }

    expect(verificados).toBeGreaterThan(0);
  }, 30000);
});

const faltas = resultado.ticks.flatMap((registro, tick) =>
  registro.lance.tipo === "FALTA" ? [{ registro, tick, lance: registro.lance }] : [],
);

describe("encenação das faltas", () => {
  it("dá mais tempo ao tick de falta", () => {
    expect(faltas.length).toBeGreaterThan(5);
    for (const { tick } of faltas) {
      const duracao = cena.inicioDoTickMs(tick + 1) - cena.inicioDoTickMs(tick);
      expect(duracao).toBeCloseTo((PASSOS_DA_FALTA * MS_POR_TICK) / PASSOS_POR_TICK, 5);
    }
  });

  it("faz o autor chegar perto da vítima", () => {
    let comContato = 0;
    for (const { tick, lance } of faltas) {
      let menor = Number.POSITIVE_INFINITY;
      for (let passo = 0; passo <= PASSOS_DA_FALTA; passo++) {
        const quadro = cena.quadroEm(cena.inicioDoTickMs(tick) + passo * MS_POR_PASSO);
        const autor = quadro.jogadores.find((j) => j.id === lance.autorId);
        const vitima = quadro.jogadores.find((j) => j.id === lance.vitimaId);
        if (autor && vitima) menor = Math.min(menor, distanciaEmMetros(autor, vitima));
      }
      if (menor < 4) comContato += 1;
    }
    expect(comContato / faltas.length).toBeGreaterThan(0.85);
  });

  it("deixa a vítima parada depois do contato, sem ser empurrada", () => {
    for (const { tick, lance } of faltas) {
      const inicio = cena.inicioDoTickMs(tick);
      const vitimaEm = (passo: number) =>
        cena.quadroEm(inicio + passo * MS_POR_PASSO).jogadores.find((j) => j.id === lance.vitimaId);
      const antes = vitimaEm(58);
      const depois = vitimaEm(59);
      if (!antes || !depois) throw new Error("Vítima não encontrada.");
      expect(distanciaEmMetros(antes, depois)).toBeLessThan(0.2);
    }
  });
});
