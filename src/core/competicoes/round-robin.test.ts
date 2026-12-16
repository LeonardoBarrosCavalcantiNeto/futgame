import { describe, expect, it } from "vitest";
import {
  criarCalendarioDaTemporada,
  montarPartidasDaTemporada,
} from "../calendario/calendario-temporada";
import { gerarRodadas, gerarTurno, gerarTurnoEReturno, type Rodada } from "./round-robin";

function ids(quantidade: number): number[] {
  return Array.from({ length: quantidade }, (_, i) => i + 1);
}

function chaveDoPar(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/** Mando de um clube ao longo das rodadas: "C" em casa, "F" fora. */
function mandos(rodadas: readonly Rodada[], clube: number): string[] {
  return rodadas.map((rodada) => {
    const jogo = rodada.find((j) => j.casa === clube || j.fora === clube);
    if (!jogo) throw new Error(`O clube ${clube} não joga em uma das rodadas.`);
    return jogo.casa === clube ? "C" : "F";
  });
}

function maiorSequencia(valores: readonly string[]): number {
  let maior = 0;
  let atual = 0;
  let anterior = "";
  for (const valor of valores) {
    atual = valor === anterior ? atual + 1 : 1;
    anterior = valor;
    maior = Math.max(maior, atual);
  }
  return maior;
}

const clubes = ids(20);
const turno = gerarTurno(clubes);
const completo = gerarTurnoEReturno(clubes);

describe("gerarTurno", () => {
  it("com 20 clubes, gera 19 rodadas de 10 jogos", () => {
    expect(turno).toHaveLength(19);
    for (const rodada of turno) {
      expect(rodada).toHaveLength(10);
    }
  });

  it("faz cada clube jogar exatamente uma vez por rodada", () => {
    for (const rodada of turno) {
      const participantes = rodada.flatMap((jogo) => [jogo.casa, jogo.fora]);
      expect(new Set(participantes).size).toBe(20);
      expect(participantes).toHaveLength(20);
    }
  });

  it("faz cada par de clubes se enfrentar exatamente uma vez", () => {
    const pares = turno.flatMap((rodada) => rodada.map((jogo) => chaveDoPar(jogo.casa, jogo.fora)));
    expect(pares).toHaveLength(190);
    expect(new Set(pares).size).toBe(190);
  });

  it("dá a cada clube 9 ou 10 jogos em casa", () => {
    for (const clube of clubes) {
      const emCasa = mandos(turno, clube).filter((m) => m === "C").length;
      expect(emCasa).toBeGreaterThanOrEqual(9);
      expect(emCasa).toBeLessThanOrEqual(10);
    }
  });

  it("não deixa nenhum clube jogar mais de 2 vezes seguidas no mesmo mando", () => {
    for (const clube of clubes) {
      expect(maiorSequencia(mandos(turno, clube))).toBeLessThanOrEqual(2);
    }
  });

  it("funciona com 4 clubes (3 rodadas de 2 jogos) e com 2 clubes (1 jogo)", () => {
    const pequeno = gerarTurno(ids(4));
    expect(pequeno).toHaveLength(3);
    for (const rodada of pequeno) expect(rodada).toHaveLength(2);
    expect(gerarTurno(ids(2))).toHaveLength(1);
  });

  it("devolve sempre o mesmo resultado para a mesma entrada", () => {
    expect(gerarTurno(clubes)).toEqual(turno);
  });

  it("recusa quantidade ímpar, lista pequena demais e clubes repetidos", () => {
    expect(() => gerarTurno(ids(5))).toThrow();
    expect(() => gerarTurno([1])).toThrow();
    expect(() => gerarTurno([])).toThrow();
    expect(() => gerarTurno([1, 2, 3, 3])).toThrow();
  });
});

describe("gerarTurnoEReturno", () => {
  it("gera 38 rodadas", () => {
    expect(completo).toHaveLength(38);
  });

  it("repete o turno no returno com o mando invertido", () => {
    for (let r = 0; r < 19; r++) {
      const original = completo[r] ?? [];
      const espelho = completo[r + 19] ?? [];
      expect(espelho).toEqual(original.map(({ casa, fora }) => ({ casa: fora, fora: casa })));
    }
  });

  it("dá a cada clube 19 jogos em casa e 19 fora", () => {
    for (const clube of clubes) {
      const lista = mandos(completo, clube);
      expect(lista.filter((m) => m === "C")).toHaveLength(19);
      expect(lista.filter((m) => m === "F")).toHaveLength(19);
    }
  });

  it("não deixa nenhum clube jogar mais de 3 vezes seguidas no mesmo mando", () => {
    for (const clube of clubes) {
      expect(maiorSequencia(mandos(completo, clube))).toBeLessThanOrEqual(3);
    }
  });
});

describe("gerarRodadas (generalizado, task 7.3)", () => {
  function pares(rodadas: readonly Rodada[]): Map<string, number> {
    const contagem = new Map<string, number>();
    for (const rodada of rodadas) {
      for (const jogo of rodada) {
        const chave = chaveDoPar(jogo.casa, jogo.fora);
        contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
      }
    }
    return contagem;
  }

  it("turno único com 20 clubes: 19 rodadas, cada par uma vez", () => {
    const rodadas = gerarRodadas(clubes, 1);
    expect(rodadas).toHaveLength(19);
    expect(pares(rodadas).size).toBe(190);
    expect([...pares(rodadas).values()].every((n) => n === 1)).toBe(true);
  });

  it("2 turnos é idêntico ao gerarTurnoEReturno legado", () => {
    expect(gerarRodadas(clubes, 2)).toEqual(gerarTurnoEReturno(clubes));
  });

  it("aceita ímpares com folga: 5 clubes, turno único = 5 rodadas de 2 jogos", () => {
    const rodadas = gerarRodadas([1, 2, 3, 4, 5], 1);
    expect(rodadas).toHaveLength(5);
    for (const rodada of rodadas) expect(rodada).toHaveLength(2);
    expect(pares(rodadas).size).toBe(10);
    // Ninguém joga consigo mesmo nem contra a folga (-1).
    for (const rodada of rodadas) {
      for (const jogo of rodada) {
        expect(jogo.casa).not.toBe(jogo.fora);
        expect([jogo.casa, jogo.fora]).not.toContain(-1);
      }
    }
  });

  it("3 turnos: cada par se enfrenta 3 vezes, alternando o mando", () => {
    const rodadas = gerarRodadas(ids(6), 3);
    expect(rodadas).toHaveLength(15);
    expect([...pares(rodadas).values()].every((n) => n === 3)).toBe(true);
    const mandosDe1Contra2 = rodadas.flatMap((rodada) =>
      rodada
        .filter((j) => chaveDoPar(j.casa, j.fora) === "1-2")
        .map((j) => (j.casa === 1 ? "C" : "F")),
    );
    expect(mandosDe1Contra2).toHaveLength(3);
    expect(new Set(mandosDe1Contra2).size).toBe(2);
  });

  it("rejeita turnos inválidos, clubes repetidos e menos de 2 clubes", () => {
    expect(() => gerarRodadas(clubes, 0)).toThrow(/turnos/);
    expect(() => gerarRodadas(clubes, 1.5)).toThrow(/turnos/);
    expect(() => gerarRodadas([1, 1, 2], 1)).toThrow(/repetidos/);
    expect(() => gerarRodadas([1], 1)).toThrow(/ao menos 2 clubes/);
  });

  it("monta partidas de temporada em turno único no calendário", () => {
    const rodadas = gerarRodadas(clubes, 1);
    const calendario = criarCalendarioDaTemporada(2027, rodadas.length);
    const partidas = montarPartidasDaTemporada(rodadas, calendario);
    expect(partidas).toHaveLength(190);
    expect(new Set(partidas.map((p) => p.rodada)).size).toBe(19);
    expect(partidas[0]?.data < partidas[partidas.length - 1]!.data).toBe(true);
  });
});
