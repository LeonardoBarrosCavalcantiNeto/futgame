import type { TipoEvento } from "../../engine/tipos-partida";
import { TEMA } from "../tema";

export interface EstiloDoEvento {
  /** Cor do texto no feed. */
  cor: string;
  /** Glifo antes do texto ("" para nenhum): ● vira a cor do evento; ■ marca cartão. */
  icone: string;
  /** Negrito. */
  destaque: boolean;
}

/**
 * Cor e glifo de cada tipo de evento no feed da partida (9.8d: sem emoji —
 * a cor + o texto do evento carregam o significado; ■ = cartão, na cor dele).
 * FALTA/ESCANTEIO/DEFESA/CHUTE têm matiz próprio de feed, sem token no tema.
 */
export function estiloDoEvento(tipo: TipoEvento): EstiloDoEvento {
  switch (tipo) {
    case "GOL":
      return { cor: TEMA.sucesso, icone: "●", destaque: true };
    case "CARTAO_AMARELO":
      return { cor: TEMA.destaque, icone: "■", destaque: false };
    case "CARTAO_VERMELHO":
      return { cor: TEMA.erro, icone: "■", destaque: true };
    case "FALTA":
      return { cor: "#fbbf24", icone: "●", destaque: false };
    case "ESCANTEIO":
      return { cor: "#60a5fa", icone: "●", destaque: false };
    case "DEFESA_GOLEIRO":
      return { cor: "#93c5fd", icone: "●", destaque: false };
    case "CHUTE_PARA_FORA":
      return { cor: "#94a3b8", icone: "●", destaque: false };
    case "SUBSTITUICAO":
      return { cor: TEMA.texto, icone: "●", destaque: false };
    case "LESAO":
      return { cor: TEMA.erro, icone: "●", destaque: false };
  }
}
