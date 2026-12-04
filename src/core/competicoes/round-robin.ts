export interface Confronto {
  casa: number;
  fora: number;
}

export type Rodada = readonly Confronto[];

function validar(clubes: readonly number[]): void {
  if (clubes.length < 2 || clubes.length % 2 !== 0) {
    throw new Error(
      `O round-robin precisa de uma quantidade par de clubes (recebeu ${clubes.length}).`,
    );
  }
  if (new Set(clubes).size !== clubes.length) {
    throw new Error("O round-robin não aceita clubes repetidos.");
  }
}

/**
 * Turno de pontos corridos (método do círculo): cada par se enfrenta uma vez.
 * O último clube da lista fica fixo; os demais (m = n - 1, ímpar) giram por aritmética modular:
 * na rodada r, o clube i enfrenta o clube j tal que i + j ≡ r (mod m); se j == i, enfrenta o fixo.
 * Mando: no par (i < j), a soma par dá o mando ao clube de maior índice e a soma ímpar ao de menor,
 * o que faz cada clube alternar casa e fora, com uma única quebra por turno (o jogo contra o fixo).
 */
export function gerarTurno(clubes: readonly number[]): Rodada[] {
  validar(clubes);
  const m = clubes.length - 1;

  const idDe = (indice: number): number => {
    const id = clubes[indice];
    if (id === undefined) throw new Error(`Não há clube na posição ${indice}.`);
    return id;
  };
  const fixo = idDe(m);

  const rodadas: Rodada[] = [];
  for (let r = 0; r < m; r++) {
    const confrontos: Confronto[] = [];
    for (let i = 0; i < m; i++) {
      const j = (((r - i) % m) + m) % m;
      if (j < i) continue;

      if (j === i) {
        confrontos.push(
          i % 2 === 0 ? { casa: fixo, fora: idDe(i) } : { casa: idDe(i), fora: fixo },
        );
      } else if ((i + j) % 2 === 1) {
        confrontos.push({ casa: idDe(i), fora: idDe(j) });
      } else {
        confrontos.push({ casa: idDe(j), fora: idDe(i) });
      }
    }
    rodadas.push(confrontos);
  }
  return rodadas;
}

/** Turno e returno: as rodadas do returno repetem as do turno com o mando invertido. */
export function gerarTurnoEReturno(clubes: readonly number[]): Rodada[] {
  const turno = gerarTurno(clubes);
  const returno = turno.map((rodada) =>
    rodada.map(({ casa, fora }) => ({ casa: fora, fora: casa })),
  );
  return [...turno, ...returno];
}
