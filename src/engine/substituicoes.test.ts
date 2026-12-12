import { describe, expect, it } from "vitest";
import type { Posicao } from "../core/modelos/jogador";
import { criarJogador, escalar } from "./auxiliares-teste";
import { simularPartida } from "./partida";
import {
  aplicarSubstituicoes,
  MAXIMO_POR_TIME,
  type Substituicao,
  validarSubstituicoes,
} from "./substituicoes";
import type { Escalacao } from "./tipos-partida";

function comReservas(escalacao: Escalacao, quantidade: number): Escalacao {
  // Reservas de linha por posição (PON, ATA, MC...), para as trocas dos testes serem válidas.
  const posicoes: Posicao[] = ["PON", "ATA", "MC", "PON", "ATA", "MC", "ZAG", "ZAG"];
  const base = 100 + escalacao.clubeId * 100;
  const reservas = posicoes
    .slice(0, quantidade)
    .map((posicao, i) => criarJogador(base + i, posicao, 70));
  return { ...escalacao, reservas };
}

function base(): { elenco: Escalacao } {
  const casa = comReservas(
    escalar(() => 70, 1, 1),
    5,
  );
  return { elenco: casa };
}

describe("validarSubstituicoes / aplicarSubstituicoes", () => {
  it("aplica até 3 trocas sem mutar a original", () => {
    const { elenco } = base();
    const trocas: Substituicao[] = [
      { saiuId: elenco.titulares[10]!.id, entrouId: elenco.reservas[0]!.id },
      { saiuId: elenco.titulares[9]!.id, entrouId: elenco.reservas[1]!.id },
      { saiuId: elenco.titulares[8]!.id, entrouId: elenco.reservas[2]!.id },
    ];

    const apos = aplicarSubstituicoes(elenco, trocas);

    expect(apos.titulares[10]?.id).toBe(elenco.reservas[0]?.id);
    expect(apos.reservas[0]?.id).toBe(elenco.titulares[10]?.id);
    expect(elenco.titulares[10]?.id).not.toBe(apos.titulares[10]?.id);
  });

  it(`recusa a ${MAXIMO_POR_TIME + 1}ª troca`, () => {
    const { elenco } = base();
    const trocas: Substituicao[] = [0, 1, 2, 3].map((i) => ({
      saiuId: elenco.titulares[10 - i]!.id,
      entrouId: elenco.reservas[i]!.id,
    }));

    expect(() => validarSubstituicoes(elenco, trocas)).toThrow();
  });

  it("recusa quem não está em campo, quem não é reserva e repetido", () => {
    const { elenco } = base();

    expect(() =>
      validarSubstituicoes(elenco, [{ saiuId: 9999, entrouId: elenco.reservas[0]!.id }]),
    ).toThrow();
    expect(() =>
      validarSubstituicoes(elenco, [
        { saiuId: elenco.titulares[10]!.id, entrouId: elenco.titulares[9]!.id },
      ]),
    ).toThrow();
    expect(() =>
      validarSubstituicoes(elenco, [
        { saiuId: elenco.titulares[10]!.id, entrouId: elenco.reservas[0]!.id },
        { saiuId: elenco.titulares[10]!.id, entrouId: elenco.reservas[1]!.id },
      ]),
    ).toThrow();
  });

  it("recusa goleiro de linha e expulso", () => {
    const { elenco } = base();
    const goleiro = elenco.titulares[0]!;
    const reservaLinha = elenco.reservas.find((jogador) => jogador.posicao !== "GOL")!;

    expect(() =>
      validarSubstituicoes(elenco, [{ saiuId: goleiro.id, entrouId: reservaLinha.id }]),
    ).toThrow();

    const expulso = elenco.titulares[5]!;
    expect(() =>
      validarSubstituicoes(
        elenco,
        [{ saiuId: expulso.id, entrouId: elenco.reservas[0]!.id }],
        new Set([expulso.id]),
      ),
    ).toThrow();
  });
});

describe("simularPartida com substituições do intervalo", () => {
  it("sem trocas, o resultado é idêntico ao anterior (mesma seed)", () => {
    const casa = comReservas(
      escalar(() => 70, 1, 1),
      5,
    );
    const fora = comReservas(
      escalar(() => 70, 2, 12),
      5,
    );

    const sem = simularPartida(casa, fora, 42);
    const comVazio = simularPartida(casa, fora, 42, { CASA: [], FORA: [] });

    expect(comVazio).toEqual(sem);
  });

  it("com trocas, o 1º tempo é idêntico e há eventos SUBSTITUICAO no intervalo", () => {
    const casa = comReservas(
      escalar(() => 70, 1, 1),
      5,
    );
    const fora = comReservas(
      escalar(() => 70, 2, 12),
      5,
    );
    const seed = 7;

    const semTrocas = simularPartida(casa, fora, seed);
    const troca: Substituicao = {
      saiuId: casa.titulares[10]!.id,
      entrouId: casa.reservas[0]!.id,
    };
    const comTrocas = simularPartida(casa, fora, seed, { CASA: [troca] });

    const eventosPrimeiroTempo = (resultado: typeof semTrocas) =>
      resultado.eventos.filter((evento) => evento.tick < 270);
    expect(eventosPrimeiroTempo(comTrocas)).toEqual(eventosPrimeiroTempo(semTrocas));
    expect(comTrocas.ticks.slice(0, 270)).toEqual(semTrocas.ticks.slice(0, 270));

    const substituicoes = comTrocas.eventos.filter((evento) => evento.tipo === "SUBSTITUICAO");
    expect(substituicoes).toHaveLength(1);
    expect(substituicoes[0]).toMatchObject({
      tick: 270,
      minuto: 45,
      time: "CASA",
      jogadorId: troca.entrouId,
      jogadorSaiuId: troca.saiuId,
    });
  });

  it("é determinístico: mesma seed e mesmas trocas, mesmo resultado", () => {
    const casa = comReservas(
      escalar(() => 80, 1, 1),
      5,
    );
    const fora = comReservas(
      escalar(() => 60, 2, 12),
      5,
    );
    const troca: Substituicao = {
      saiuId: casa.titulares[8]!.id,
      entrouId: casa.reservas[3]!.id,
    };

    const primeira = simularPartida(casa, fora, 99, { CASA: [troca] });
    const segunda = simularPartida(casa, fora, 99, { CASA: [troca] });

    expect(segunda).toEqual(primeira);
  });

  it("recusa a 4ª troca pela simulação", () => {
    const casa = comReservas(
      escalar(() => 70, 1, 1),
      5,
    );
    const fora = comReservas(
      escalar(() => 70, 2, 12),
      5,
    );
    const trocas: Substituicao[] = [0, 1, 2, 3].map((i) => ({
      saiuId: casa.titulares[10 - i]!.id,
      entrouId: casa.reservas[i]!.id,
    }));

    expect(() => simularPartida(casa, fora, 1, { CASA: trocas })).toThrow();
  });
});
