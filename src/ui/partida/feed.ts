import type { TipoEvento } from "../../engine/tipos-partida";

export interface EstiloDoEvento {
  /** Cor do texto no feed. */
  cor: string;
  /** Ícone curto antes do texto ("" para nenhum). */
  icone: string;
  /** Negrito. */
  destaque: boolean;
}

/** Cor e ícone de cada tipo de evento no feed da partida. */
export function estiloDoEvento(tipo: TipoEvento): EstiloDoEvento {
  switch (tipo) {
    case "GOL":
      return { cor: "#4ade80", icone: "⚽", destaque: true };
    case "CARTAO_AMARELO":
      return { cor: "#facc15", icone: "🟨", destaque: false };
    case "CARTAO_VERMELHO":
      return { cor: "#f87171", icone: "🟥", destaque: true };
    case "FALTA":
      return { cor: "#fbbf24", icone: "🚩", destaque: false };
    case "ESCANTEIO":
      return { cor: "#60a5fa", icone: "⛳", destaque: false };
    case "DEFESA_GOLEIRO":
      return { cor: "#93c5fd", icone: "🧤", destaque: false };
    case "CHUTE_PARA_FORA":
      return { cor: "#94a3b8", icone: "↗", destaque: false };
    case "SUBSTITUICAO":
      return { cor: "#e5e7eb", icone: "🔄", destaque: false };
    case "LESAO":
      return { cor: "#f87171", icone: "🏥", destaque: false };
  }
}
