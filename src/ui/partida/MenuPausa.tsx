import { useState, type ReactNode } from "react";
import type { Lado } from "../../engine/tipos-partida";
import { estiloBotaoDestaque, estiloBotaoSecundario, TEMA } from "../tema";

export interface GolDoPlacar {
  lado: Lado;
  autor: string;
  minuto: number;
}

interface MenuPausaProps {
  /** "Partida Pausada" ou "Intervalo". */
  titulo: string;
  /** Aviso no topo (goleiro expulso / jogador lesionado), quando houver. */
  aviso?: string;
  nomesDosTimes: Record<Lado, string>;
  placar: { casa: number; fora: number };
  gols: readonly GolDoPlacar[];
  cartoes: Record<Lado, { amarelos: number; vermelhos: number }>;
  /** Rótulo do tempo (ex.: "2º tempo · 34'"). */
  tempoRotulo: string;
  /** Fecha o menu e segue o jogo. Ausente quando a escolha é obrigatória (goleiro). */
  onContinuar?: () => void;
  /** Conteúdo exibido direto, sem passar pelas opções (goleiro expulso / lesão). */
  conteudoDireto?: ReactNode;
  /** Opção "Tática e Escalação": painel de tática/substituições. */
  children?: ReactNode;
}

type Visao = "menu" | "tatica" | "estatisticas";

/**
 * Casca única dos menus da partida (pausa = intervalo): placar à esquerda e
 * opções à direita, no estilo do esboço. Goleiro expulso e lesão abrem direto
 * no conteúdo de substituição, com o aviso no topo.
 */
export function MenuPausa({
  titulo,
  aviso,
  nomesDosTimes,
  placar,
  gols,
  cartoes,
  tempoRotulo,
  onContinuar,
  conteudoDireto,
  children,
}: MenuPausaProps) {
  const [visao, setVisao] = useState<Visao>(conteudoDireto ? "tatica" : "menu");

  const opcoes = [
    ...(onContinuar
      ? [
          {
            icone: "▶",
            titulo: "Continuar Partida",
            subtitulo: "Retomar o jogo de onde parou",
            destaque: true,
            aoClicar: onContinuar,
          },
        ]
      : []),
    {
      icone: "📊",
      titulo: "Estatísticas da Partida",
      subtitulo: "Gols e cartões até aqui",
      destaque: false,
      aoClicar: () => setVisao("estatisticas"),
    },
    ...(children
      ? [
          {
            icone: "👕",
            titulo: "Tática e Escalação",
            subtitulo: "Ajustar formação e substituições",
            destaque: false,
            aoClicar: () => setVisao("tatica"),
          },
        ]
      : []),
  ];

  return (
    <div
      style={{
        border: `1px solid ${TEMA.borda}`,
        borderRadius: 12,
        background: TEMA.painel,
        padding: 16,
        display: "grid",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h2 style={{ margin: 0, fontSize: 22 }}>
          {titulo.split(" ")[0]}{" "}
          <span style={{ color: TEMA.destaque }}>{titulo.split(" ").slice(1).join(" ")}</span>
        </h2>
        <span style={{ color: TEMA.destaque, fontSize: 12, fontWeight: 800, letterSpacing: 1 }}>
          ● {titulo.toUpperCase()}
        </span>
      </div>

      {aviso && (
        <p
          style={{
            margin: 0,
            border: `1px solid ${TEMA.erro}`,
            background: "rgba(248,113,113,0.12)",
            color: TEMA.erro,
            borderRadius: 8,
            padding: "9px 12px",
            fontWeight: 700,
          }}
        >
          ⚠️ {aviso}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(240px, 0.8fr) minmax(0, 1.4fr)",
          gap: 14,
          alignItems: "start",
        }}
      >
        <div
          style={{
            border: `1px solid ${TEMA.borda}`,
            borderRadius: 10,
            background: TEMA.fundo,
            padding: "14px 16px",
            display: "grid",
            gap: 10,
          }}
        >
          <span style={{ color: TEMA.destaque, fontSize: 12, fontWeight: 800, letterSpacing: 1 }}>
            ⚽ {tempoRotulo.toUpperCase()}
          </span>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
            }}
          >
            <strong>{nomesDosTimes.CASA}</strong>
            <strong style={{ fontSize: 28, color: TEMA.destaque }}>{placar.casa}</strong>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
            }}
          >
            <strong>{nomesDosTimes.FORA}</strong>
            <strong style={{ fontSize: 28 }}>{placar.fora}</strong>
          </div>
          <div
            style={{ borderTop: `1px solid ${TEMA.borda}`, paddingTop: 8, display: "grid", gap: 3 }}
          >
            {gols.length === 0 ? (
              <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>Sem gols ainda.</span>
            ) : (
              gols.map((gol, indice) => (
                <span key={indice} style={{ fontSize: 13 }}>
                  ⚽ {gol.autor}{" "}
                  <span style={{ color: TEMA.destaque, fontWeight: 700 }}>{gol.minuto}&apos;</span>
                </span>
              ))
            )}
          </div>
        </div>

        <div>
          {conteudoDireto ? (
            conteudoDireto
          ) : visao === "menu" ? (
            <div style={{ display: "grid", gap: 8 }}>
              {opcoes.map((opcao) => (
                <button
                  key={opcao.titulo}
                  type="button"
                  onClick={opcao.aoClicar}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    width: "100%",
                    boxSizing: "border-box",
                    textAlign: "left",
                    padding: "12px 14px",
                    borderRadius: 10,
                    border: `1px solid ${opcao.destaque ? TEMA.destaque : TEMA.borda}`,
                    background: opcao.destaque ? "rgba(250,204,21,0.12)" : "transparent",
                    color: TEMA.texto,
                    font: "inherit",
                    cursor: "pointer",
                  }}
                >
                  <span aria-hidden style={{ fontSize: 16 }}>
                    {opcao.icone}
                  </span>
                  <span style={{ flex: 1 }}>
                    <strong
                      style={{
                        display: "block",
                        color: opcao.destaque ? TEMA.destaque : TEMA.texto,
                      }}
                    >
                      {opcao.titulo}
                    </strong>
                    <small style={{ color: TEMA.textoSecundario }}>{opcao.subtitulo}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : visao === "estatisticas" ? (
            <div style={{ display: "grid", gap: 10 }}>
              {(
                [
                  ["CASA", nomesDosTimes.CASA],
                  ["FORA", nomesDosTimes.FORA],
                ] as [Lado, string][]
              ).map(([lado, nome]) => (
                <div
                  key={lado}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    borderBottom: `1px solid ${TEMA.borda}`,
                    padding: "6px 2px",
                    fontSize: 14,
                  }}
                >
                  <span>{nome}</span>
                  <span style={{ color: TEMA.textoSecundario }}>
                    🟨 {cartoes[lado].amarelos} · 🟥 {cartoes[lado].vermelhos}
                  </span>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setVisao("menu")}
                style={{ ...estiloBotaoSecundario, justifySelf: "start" }}
              >
                ← Voltar
              </button>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {children}
              <button
                type="button"
                onClick={() => setVisao("menu")}
                style={{ ...estiloBotaoSecundario, justifySelf: "start" }}
              >
                ← Voltar ao menu
              </button>
            </div>
          )}
        </div>
      </div>

      {onContinuar && visao === "menu" && !conteudoDireto && (
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={onContinuar}
            style={{ ...estiloBotaoDestaque, fontSize: 15 }}
          >
            ▶ Continuar Partida
          </button>
        </div>
      )}
    </div>
  );
}
