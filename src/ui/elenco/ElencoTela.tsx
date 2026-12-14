import { BarraEnergia } from "./BarraEnergia";
import type { GrupoDoElenco, JogadorDoElenco } from "./elenco";

interface ElencoTelaProps {
  nomeClube: string;
  grupos: GrupoDoElenco[];
  ocupado: boolean;
  erro: string | null;
  onVoltar: () => void;
  /** Abre o detalhe do jogador clicado. */
  onSelecionar?: (jogador: JogadorDoElenco) => void;
}

export function ElencoTela({
  nomeClube,
  grupos,
  ocupado,
  erro,
  onVoltar,
  onSelecionar,
}: ElencoTelaProps) {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 16 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28 }}>Elenco — {nomeClube}</h1>
      </header>

      {erro && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erro}</p>}

      {grupos.map((grupo) => (
        <section key={grupo.titulo}>
          <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{grupo.titulo}</h2>
          {grupo.jogadores.length === 0 ? (
            <p style={{ margin: 0, opacity: 0.8 }}>Nenhum jogador neste setor.</p>
          ) : (
            <div
              style={{
                border: "1px solid #4b5563",
                borderRadius: 8,
                maxHeight: "44vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "48px 1fr 48px 64px 64px 1fr 32px",
                  gap: 8,
                  padding: "6px 10px",
                  borderBottom: "1px solid #4b5563",
                  opacity: 0.7,
                  fontSize: 13,
                }}
              >
                <span>Pos</span>
                <span>Nome</span>
                <span style={{ textAlign: "right" }}>OVR</span>
                <span style={{ textAlign: "right" }}>Idade</span>
                <span>Energia</span>
                <span>Contrato</span>
                <span style={{ textAlign: "right" }}>Esc.</span>
              </div>
              {grupo.jogadores.map((item) => {
                const {
                  jogador,
                  ovr,
                  idade,
                  statusContrato,
                  naEscalacao,
                  suspensao,
                  lesao,
                  fadiga,
                } = item;
                return (
                  <button
                    key={jogador.id}
                    type="button"
                    disabled={!onSelecionar}
                    onClick={() => onSelecionar?.(item)}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "48px 1fr 48px 64px 64px 1fr 32px",
                      gap: 8,
                      padding: "6px 10px",
                      borderBottom: "1px solid #374151",
                      borderTop: "none",
                      borderLeft: "none",
                      borderRight: "none",
                      background: "transparent",
                      color: "inherit",
                      font: "inherit",
                      textAlign: "left",
                      width: "100%",
                      boxSizing: "border-box",
                      cursor: onSelecionar ? "pointer" : "default",
                    }}
                  >
                    <strong>{jogador.posicao}</strong>
                    <span>{jogador.nome}</span>
                    <span style={{ textAlign: "right" }}>{ovr}</span>
                    <span style={{ textAlign: "right" }}>{idade} anos</span>
                    <span>
                      <BarraEnergia fadiga={fadiga} />
                    </span>
                    <span>
                      {statusContrato}
                      {suspensao && (
                        <span style={{ color: "#f87171" }}>
                          {" "}
                          · Suspenso ({suspensao.jogosRestantes} jogo(s))
                        </span>
                      )}
                      {lesao && (
                        <span style={{ color: "#f87171" }}>
                          {" "}
                          · Lesão {lesao.gravidade} (volta em {lesao.diasRestantes}d)
                        </span>
                      )}
                    </span>
                    <span style={{ textAlign: "right" }}>{naEscalacao ? "★" : ""}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}

      <button
        type="button"
        disabled={ocupado}
        onClick={onVoltar}
        style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
      >
        Voltar à tela principal
      </button>
    </div>
  );
}
