import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { FORMACOES } from "../../engine/formacoes";
import type { Formacao } from "../../engine/tipos-partida";
import { TEMA } from "../tema";

interface CampoEscalacaoProps {
  titulares: readonly Jogador[];
  formacao: Formacao;
  /** Índice do titular selecionado para troca (ou null). */
  selecionadoIndice: number | null;
  indisponiveis?: ReadonlySet<number>;
  onClickTitular: (indice: number) => void;
}

/**
 * Campo da escalação (esboço): titulares nas vagas da formação, clicáveis
 * para trocar com um reserva. Goleiro usa a camisa amarela do tema.
 */
export function CampoEscalacao({
  titulares,
  formacao,
  selecionadoIndice,
  indisponiveis = new Set(),
  onClickTitular,
}: CampoEscalacaoProps) {
  const vagas = FORMACOES[formacao];

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "105 / 68",
        border: "2px solid rgba(255,255,255,0.85)",
        borderRadius: 8,
        overflow: "hidden",
        background: "repeating-linear-gradient(90deg,#2f8f3a 0 64px,#278032 64px 128px)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 0,
          bottom: 0,
          width: 2,
          background: "rgba(255,255,255,0.8)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 80,
          height: 80,
          transform: "translate(-50%,-50%)",
          border: "2px solid rgba(255,255,255,0.8)",
          borderRadius: "50%",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: "50%",
          transform: "translateY(-50%)",
          width: "15%",
          height: "52%",
          border: "2px solid rgba(255,255,255,0.8)",
          borderLeft: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 0,
          top: "50%",
          transform: "translateY(-50%)",
          width: "15%",
          height: "52%",
          border: "2px solid rgba(255,255,255,0.8)",
          borderRight: "none",
        }}
      />

      <span
        style={{
          position: "absolute",
          left: 10,
          top: 10,
          background: "rgba(0,0,0,0.55)",
          color: "#fff",
          borderRadius: 6,
          padding: "3px 9px",
          fontWeight: 800,
          fontSize: 13,
          zIndex: 3,
        }}
      >
        {formacao}
      </span>

      {titulares.map((jogador, indice) => {
        const vaga = vagas[indice];
        if (!vaga) return null;
        const ehGoleiro = jogador.posicao === "GOL";
        const selecionado = selecionadoIndice === indice;
        const indisponivel = indisponiveis.has(jogador.id);
        return (
          <button
            key={jogador.id}
            type="button"
            disabled={indisponivel}
            onClick={() => onClickTitular(indice)}
            title={`${jogador.nome} · ${jogador.posicao} · OVR ${calcularOvr(jogador)}${indisponivel ? " · indisponível" : ""}`}
            style={{
              position: "absolute",
              left: `${vaga.x * 100}%`,
              top: `${vaga.y * 100}%`,
              transform: "translate(-50%,-50%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 2,
              background: "transparent",
              border: "none",
              padding: 0,
              font: "inherit",
              color: "#fff",
              cursor: indisponivel ? "not-allowed" : "pointer",
              opacity: indisponivel ? 0.45 : 1,
              zIndex: 2,
            }}
          >
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: "10px 10px 14px 14px",
                background: ehGoleiro ? TEMA.destaque : "#f5f5f5",
                color: ehGoleiro ? TEMA.destaqueTexto : "#111827",
                border: selecionado
                  ? `3px solid ${TEMA.destaque}`
                  : ehGoleiro
                    ? "2px solid rgba(0,0,0,0.5)"
                    : "2px solid rgba(0,0,0,0.45)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 14,
                fontWeight: 800,
                boxShadow: "0 2px 6px rgba(0,0,0,0.5)",
              }}
            >
              {indice + 1}
            </span>
            <span
              style={{
                background: "rgba(0,0,0,0.6)",
                borderRadius: 4,
                padding: "1px 7px",
                fontSize: 11,
                fontWeight: 700,
                maxWidth: 100,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {jogador.nome.split(" ").pop()}
            </span>
          </button>
        );
      })}
    </div>
  );
}
