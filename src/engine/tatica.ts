export type Mentalidade = "defensiva" | "equilibrada" | "ofensiva";
export type Linhas = "recuadas" | "normais" | "adiantadas";

export interface Tatica {
  mentalidade: Mentalidade;
  linhas: Linhas;
}

export const TATICA_PADRAO: Tatica = { mentalidade: "equilibrada", linhas: "normais" };

export interface FatoresTatica {
  goleiro: number;
  defesa: number;
  meio: number;
  ataque: number;
}

/**
 * Fatores por setor da tática. Sem tática de verdade (equilibrada + normais),
 * tudo é 1 — o resultado é idêntico ao de antes.
 * - Defensiva: defesa/meio sobem, ataque cai (time segura o jogo).
 * - Ofensiva: ataque/meio sobem, defesa cai (time vai para cima).
 * - Linhas adiantadas: meio/ataque sobem um pouco, defesa cai.
 * - Linhas recuadas: defesa/meio sobem, ataque cai.
 */
export function fatoresDaTatica(tatica: Tatica): FatoresTatica {
  const fatores: FatoresTatica = { goleiro: 1, defesa: 1, meio: 1, ataque: 1 };

  switch (tatica.mentalidade) {
    case "defensiva":
      fatores.defesa *= 1.12;
      fatores.meio *= 1.06;
      fatores.ataque *= 0.88;
      break;
    case "ofensiva":
      fatores.ataque *= 1.12;
      fatores.meio *= 1.06;
      fatores.defesa *= 0.88;
      break;
    case "equilibrada":
      break;
  }

  switch (tatica.linhas) {
    case "adiantadas":
      fatores.meio *= 1.04;
      fatores.ataque *= 1.04;
      fatores.defesa *= 0.96;
      break;
    case "recuadas":
      fatores.defesa *= 1.04;
      fatores.meio *= 1.02;
      fatores.ataque *= 0.96;
      break;
    case "normais":
      break;
  }

  return fatores;
}

export type PapelNoEscanteio = "cobra" | "defende";

export interface CotasEscanteio {
  ataque: number;
  meio: number;
  defesa: number;
}

/**
 * Quantos de cada setor vão para a área no escanteio, por papel e mentalidade.
 * Quem cobra sobe a frente (mais gente se a mentalidade é ofensiva); quem defende
 * sobe a defesa (mais gente se a mentalidade é defensiva). O goleiro nunca sobe.
 */
export function cotasDoEscanteio(
  papel: PapelNoEscanteio,
  mentalidade: Mentalidade,
): CotasEscanteio {
  if (papel === "cobra") {
    switch (mentalidade) {
      case "ofensiva":
        return { ataque: 99, meio: 2, defesa: 2 };
      case "defensiva":
        return { ataque: 99, meio: 1, defesa: 0 };
      case "equilibrada":
        return { ataque: 99, meio: 1, defesa: 1 };
    }
  }
  switch (mentalidade) {
    case "defensiva":
      return { ataque: 0, meio: 2, defesa: 99 };
    case "ofensiva":
      return { ataque: 0, meio: 1, defesa: 99 };
    case "equilibrada":
      return { ataque: 0, meio: 1, defesa: 99 };
  }
}

/** Deslocamento das linhas no campo (0 a 1): adiantadas sobem, recuadas descem. */
export function deslocamentoDasLinhas(linhas: Linhas): number {
  switch (linhas) {
    case "adiantadas":
      return 0.07;
    case "recuadas":
      return -0.07;
    case "normais":
      return 0;
  }
}

/** Aplica a tática sobre uma força já calculada (sem tática = força intacta). */
export function aplicarTatica<T extends Record<"goleiro" | "defesa" | "meio" | "ataque", number>>(
  forca: T,
  tatica: Tatica,
): T {
  const fatores = fatoresDaTatica(tatica);
  return {
    goleiro: forca.goleiro * fatores.goleiro,
    defesa: forca.defesa * fatores.defesa,
    meio: forca.meio * fatores.meio,
    ataque: forca.ataque * fatores.ataque,
  } as T;
}
