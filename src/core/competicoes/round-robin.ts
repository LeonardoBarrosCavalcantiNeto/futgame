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

/** Clube fictício usado para fechar número ímpar de clubes (a folga da rodada). */
const FOLGA = -1;

/**
 * Turno de pontos corridos (método do círculo): cada par se enfrenta uma vez.
 * O último clube da lista fica fixo; os demais (m = n - 1, ímpar) giram por aritmética modular:
 * na rodada r, o clube i enfrenta o clube j tal que i + j ≡ r (mod m); se j == i, enfrenta o fixo.
 * Mando: no par (i < j), a soma par dá o mando ao clube de maior índice e a soma ímpar ao de menor,
 * o que faz cada clube alternar casa e fora, com uma única quebra por turno (o jogo contra o fixo).
 * Exige quantidade par — para ímpar, `gerarRodadas` usa a folga (`FOLGA`).
 */
function gerarTurnoPar(clubes: readonly number[]): Rodada[] {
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

/** Turno único de pontos corridos com quantidade par de clubes (uso legado). */
export function gerarTurno(clubes: readonly number[]): Rodada[] {
  validar(clubes);
  return gerarTurnoPar(clubes);
}

/** Turno e returno: as rodadas do returno repetem as do turno com o mando invertido. */
export function gerarTurnoEReturno(clubes: readonly number[]): Rodada[] {
  const turno = gerarTurno(clubes);
  const returno = turno.map((rodada) =>
    rodada.map(({ casa, fora }) => ({ casa: fora, fora: casa })),
  );
  return [...turno, ...returno];
}

/**
 * Rodadas de pontos corridos generalizado (task 7.3): aceita par ou ímpar de
 * clubes (ímpar usa a folga — um clube descansa por rodada) e `turnos`
 * parametrizável (1 = turno único, 2 = turno e returno idêntico ao legado,
 * ≥3 = múltiplos turnos). Turnos pares repetem o turno com mando invertido,
 * de modo que cada par alterna casa/fora entre um turno e o próximo.
 */
export function gerarRodadas(clubes: readonly number[], turnos: number): Rodada[] {
  if (clubes.length < 2) {
    throw new Error(`O round-robin precisa de ao menos 2 clubes (recebeu ${clubes.length}).`);
  }
  if (new Set(clubes).size !== clubes.length) {
    throw new Error("O round-robin não aceita clubes repetidos.");
  }
  if (!Number.isInteger(turnos) || turnos < 1) {
    throw new Error(`A quantidade de turnos precisa ser um inteiro ≥ 1 (recebeu ${turnos}).`);
  }

  const efetivos = clubes.length % 2 === 0 ? clubes : [...clubes, FOLGA];
  const turnoBase = gerarTurnoPar(efetivos).map((rodada) =>
    rodada.filter((confronto) => confronto.casa !== FOLGA && confronto.fora !== FOLGA),
  );

  const rodadas: Rodada[] = [];
  for (let turno = 0; turno < turnos; turno++) {
    for (const rodada of turnoBase) {
      rodadas.push(
        turno % 2 === 0 ? rodada : rodada.map(({ casa, fora }) => ({ casa: fora, fora: casa })),
      );
    }
  }
  return rodadas;
}
