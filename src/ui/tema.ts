import type { CSSProperties } from "react";

/** Paleta do novo visual (fundo preto, destaque amarelo). */
export const TEMA = {
  fundo: "#0a0a0a",
  painel: "#141414",
  painelClaro: "#1c1c1c",
  borda: "#2a2a2a",
  texto: "#f5f5f5",
  textoSecundario: "#a3a3a3",
  destaque: "#facc15",
  destaqueTexto: "#111827",
  erro: "#f87171",
  sucesso: "#4ade80",
} as const;

/** Lista longa com rolagem interna: altura limitada à tela, nunca a página inteira. */
export const estiloListaRolavel: CSSProperties = {
  maxHeight: "58vh",
  overflowY: "auto",
};

export const estiloCard: CSSProperties = {
  background: TEMA.painel,
  border: `1px solid ${TEMA.borda}`,
  borderRadius: 10,
  padding: "16px 20px",
};

export const estiloBotaoDestaque: CSSProperties = {
  background: TEMA.destaque,
  color: TEMA.destaqueTexto,
  border: "none",
  borderRadius: 8,
  padding: "10px 18px",
  fontWeight: 700,
  cursor: "pointer",
};

export const estiloBotaoSecundario: CSSProperties = {
  background: "transparent",
  color: TEMA.texto,
  border: `1px solid ${TEMA.borda}`,
  borderRadius: 8,
  padding: "10px 16px",
  cursor: "pointer",
};

/** Formata valor em milhões com uma casa (ex.: 12,5M), ou milhares (ex.: 850 mil). */
export function formatarMoeda(valor: number): string {
  if (valor >= 1_000_000) {
    const milhoes = valor / 1_000_000;
    const texto = Number.isInteger(milhoes)
      ? String(milhoes)
      : milhoes.toFixed(1).replace(".", ",");
    return `€ ${texto}M`;
  }
  if (valor >= 1000) {
    return `€ ${Math.round(valor / 1000)} mil`;
  }
  return `€ ${valor}`;
}
