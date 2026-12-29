import type { CSSProperties } from "react";
import { formatarData } from "./principal/formatacao";
import { TEMA } from "./tema";

export type AbaPrincipal =
  "inicio" | "competicao" | "mercado" | "elenco" | "escalacao" | "financas" | "base";

interface TopoNavegacaoProps {
  nomeClube: string;
  nomeTreinador: string;
  dataJogo: string;
  abaAtiva: AbaPrincipal;
  ocupado: boolean;
  /** Se o jogo pode avançar agora (sem partida pendente e com próximo evento). */
  podeAvancar: boolean;
  onAba: (aba: AbaPrincipal) => void;
  onAvancar: () => void;
}

const ABAS: { id: AbaPrincipal; rotulo: string }[] = [
  { id: "inicio", rotulo: "Início" },
  { id: "competicao", rotulo: "Competição" },
  { id: "mercado", rotulo: "Mercado" },
  { id: "elenco", rotulo: "Elenco" },
  { id: "escalacao", rotulo: "Escalação" },
  { id: "financas", rotulo: "Finanças" },
  { id: "base", rotulo: "Base" },
];

const estiloAba = (ativa: boolean, desabilitada: boolean): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  padding: "8px 14px",
  borderRadius: 8,
  border: "none",
  cursor: desabilitada ? "not-allowed" : "pointer",
  background: ativa ? TEMA.destaque : "transparent",
  color: ativa ? TEMA.destaqueTexto : TEMA.textoSecundario,
  fontWeight: ativa ? 700 : 500,
  fontSize: 13,
  opacity: desabilitada ? TEMA.opacidadeDesabilitado : 1,
});

/** Barra superior no estilo do esboço: clube/treinador, abas, data e Avançar. */
export function TopoNavegacao({
  nomeClube,
  nomeTreinador,
  dataJogo,
  abaAtiva,
  ocupado,
  podeAvancar,
  onAba,
  onAvancar,
}: TopoNavegacaoProps) {
  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "10px 16px",
        borderBottom: `2px solid ${TEMA.destaque}`,
        background: TEMA.fundo,
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 180 }}>
        <span
          aria-hidden
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: TEMA.painelClaro,
            border: `2px solid ${TEMA.destaque}`,
            fontWeight: 800,
            fontSize: 11,
          }}
        >
          {nomeClube
            .split(" ")
            .map((p) => p[0])
            .slice(0, 3)
            .join("")}
        </span>
        <span>
          <strong style={{ display: "block", fontSize: 15 }}>{nomeClube}</strong>
          <span style={{ fontSize: 12, color: TEMA.textoSecundario }}>
            Técnico: {nomeTreinador}
          </span>
        </span>
      </div>

      <nav style={{ display: "flex", gap: 4, flex: 1, justifyContent: "center" }}>
        {ABAS.map((aba) => (
          <button
            key={aba.id}
            type="button"
            disabled={ocupado}
            aria-current={aba.id === abaAtiva ? "page" : undefined}
            onClick={() => onAba(aba.id)}
            style={estiloAba(aba.id === abaAtiva, ocupado)}
          >
            {aba.rotulo}
          </button>
        ))}
      </nav>

      <span style={{ fontSize: 13, color: TEMA.textoSecundario }}>{formatarData(dataJogo)}</span>
      <button
        type="button"
        disabled={ocupado || !podeAvancar}
        onClick={onAvancar}
        style={{
          background: TEMA.destaque,
          color: TEMA.destaqueTexto,
          border: "none",
          borderRadius: 8,
          padding: "9px 16px",
          fontWeight: 800,
          cursor: ocupado || !podeAvancar ? "not-allowed" : "pointer",
          opacity: ocupado || !podeAvancar ? TEMA.opacidadeDesabilitado : 1,
        }}
      >
        Avançar ›
      </button>
    </header>
  );
}
