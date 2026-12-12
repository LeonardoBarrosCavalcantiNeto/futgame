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
      fatores.defesa *= 1.06;
      fatores.meio *= 1.03;
      fatores.ataque *= 0.94;
      break;
    case "ofensiva":
      fatores.ataque *= 1.06;
      fatores.meio *= 1.03;
      fatores.defesa *= 0.94;
      break;
    case "equilibrada":
      break;
  }

  switch (tatica.linhas) {
    case "adiantadas":
      fatores.meio *= 1.03;
      fatores.ataque *= 1.03;
      fatores.defesa *= 0.97;
      break;
    case "recuadas":
      fatores.defesa *= 1.03;
      fatores.meio *= 1.02;
      fatores.ataque *= 0.97;
      break;
    case "normais":
      break;
  }

  return fatores;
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
