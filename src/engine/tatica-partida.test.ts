import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { simularPartida } from "./partida";
import { TATICA_PADRAO } from "./tatica";

describe("tática na partida", () => {
  it("sem tática e com a padrão, o resultado é idêntico", () => {
    const casa = escalar(() => 70, 1, 1);
    const fora = escalar(() => 70, 2, 12);

    const sem = simularPartida(casa, fora, 42);
    const comPadrao = simularPartida(
      casa,
      fora,
      42,
      {},
      {},
      { CASA: TATICA_PADRAO, FORA: TATICA_PADRAO },
    );

    expect(comPadrao).toEqual(sem);
  });

  it("com tática ofensiva, o resultado é determinístico (e pode diferir)", () => {
    const casa = escalar(() => 70, 1, 1);
    const fora = escalar(() => 70, 2, 12);

    const primeira = simularPartida(
      casa,
      fora,
      7,
      {},
      {},
      {
        CASA: { mentalidade: "ofensiva", linhas: "adiantadas" },
      },
    );
    const segunda = simularPartida(
      casa,
      fora,
      7,
      {},
      {},
      {
        CASA: { mentalidade: "ofensiva", linhas: "adiantadas" },
      },
    );

    expect(segunda).toEqual(primeira);
  });
});
