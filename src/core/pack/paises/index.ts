import { MOLDE_BRASIL } from "./brasil";
import type { MoldePais } from "../molde-competicao";

/** Países disponíveis no gerador de packs (um molde por país). */
export const MOLDES_DE_PAISES: Readonly<Record<string, MoldePais>> = {
  [MOLDE_BRASIL.id]: MOLDE_BRASIL,
};

export function moldeDoPais(id: string): MoldePais {
  const molde = MOLDES_DE_PAISES[id];
  if (!molde) {
    throw new Error(
      `País "${id}" não tem molde. Disponíveis: ${Object.keys(MOLDES_DE_PAISES).join(", ")}.`,
    );
  }
  return molde;
}
