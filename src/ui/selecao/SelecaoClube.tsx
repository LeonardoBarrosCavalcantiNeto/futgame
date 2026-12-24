import { useMemo, useState } from "react";
import type { Pack } from "../../core/pack/schema-pack";
import { agruparClubesPorHierarquia, filtrarGruposDeClubes } from "./agrupar-clubes";
import { estiloBotaoDestaque, estiloCard, estiloListaRolavel, TEMA } from "../tema";

interface SelecaoClubeProps {
  pack: Pack;
  ocupado: boolean;
  erro: string | null;
  /** Slot onde a carreira será salva (a tela inicial escolheu). */
  slot?: number;
  onConfirmar: (nomeTreinador: string, nomeClube: string) => void;
  onVoltar?: () => void;
}

type ClubePack = Pack["clubes"][number];

function Escudo({ clube, tamanho }: { clube: ClubePack; tamanho: number }) {
  return (
    <span
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho * 0.28,
        background: clube.corPrimaria,
        border: `2px solid ${clube.corSecundaria}`,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        color: clube.corSecundaria,
        fontWeight: 800,
        fontSize: Math.max(10, tamanho * 0.3),
      }}
    >
      {clube.sigla}
    </span>
  );
}

export function SelecaoClube({
  pack,
  ocupado,
  erro,
  slot,
  onConfirmar,
  onVoltar,
}: SelecaoClubeProps) {
  const [nomeTreinador, setNomeTreinador] = useState("");
  const [clubeEscolhido, setClubeEscolhido] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  // Árvore continente → país → divisão (`agrupar-clubes`); buscando, tudo abre.
  const grupos = useMemo(() => agruparClubesPorHierarquia(pack), [pack]);
  const gruposFiltrados = useMemo(() => filtrarGruposDeClubes(grupos, busca), [grupos, busca]);
  const buscando = busca.trim() !== "";

  const selecionado = pack.clubes.find((c) => c.nome === clubeEscolhido) ?? null;
  const nomeValido = nomeTreinador.trim().length > 0;
  const podeIniciar = nomeValido && clubeEscolhido !== null && !ocupado;

  const ficha: { rotulo: string; valor: string }[] = selecionado
    ? [
        { rotulo: "🏆 Competição", valor: selecionado.competicao ?? "— (sem competição)" },
        { rotulo: "📍 Cidade", valor: selecionado.cidade ?? "—" },
        { rotulo: "🏟️ Estádio", valor: selecionado.estadio?.nome ?? "—" },
        { rotulo: "⭐ Reputação", valor: String(selecionado.reputacao) },
        { rotulo: "👥 Jogadores", valor: String(selecionado.jogadores.length) },
      ]
    : [];

  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 1180, margin: "0 auto" }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 30 }}>🏆 Selecionar Clube</h1>
        <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
          Escolha o clube com o qual deseja jogar — {pack.clubes.length} clubes, navegue por
          continente, país e divisão.
          {slot !== undefined && ` Será salva no slot ${slot}.`}
        </p>
      </header>

      <label style={{ display: "grid", gap: 6, maxWidth: 420 }}>
        <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>Nome do treinador</span>
        <input
          value={nomeTreinador}
          onChange={(e) => setNomeTreinador(e.target.value)}
          maxLength={40}
          disabled={ocupado}
          placeholder="Seu nome"
          style={{
            padding: "10px 12px",
            fontSize: 16,
            borderRadius: 8,
            border: `1px solid ${TEMA.borda}`,
            background: TEMA.painelClaro,
            color: TEMA.texto,
          }}
        />
      </label>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(320px, 0.9fr)",
          gap: 16,
          alignItems: "start",
        }}
      >
        <div style={{ ...estiloListaRolavel, display: "grid", gap: 4, alignContent: "start" }}>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            disabled={ocupado}
            placeholder="🔎 Buscar clube…"
            style={{
              padding: "9px 12px",
              fontSize: 15,
              borderRadius: 8,
              border: `1px solid ${TEMA.borda}`,
              background: TEMA.painelClaro,
              color: TEMA.texto,
              marginBottom: 8,
            }}
          />
          {gruposFiltrados.map((grupo, indiceContinente) => (
            <details
              key={grupo.continente}
              open={buscando || indiceContinente === 0}
              style={{ borderBottom: `1px solid ${TEMA.borda}`, paddingBottom: 4 }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  fontWeight: 700,
                  letterSpacing: 0.6,
                  padding: "8px 2px",
                  listStyle: "none",
                }}
              >
                🌎 {grupo.continente}
              </summary>
              {grupo.paises.map((pais, indicePais) => (
                <details
                  key={pais.pais}
                  open={buscando || (indiceContinente === 0 && indicePais === 0)}
                  style={{ marginLeft: 14 }}
                >
                  <summary style={{ cursor: "pointer", fontWeight: 600, padding: "6px 2px" }}>
                    🌍 {pais.pais}
                  </summary>
                  {pais.divisoes.map((divisao, indiceDivisao) => (
                    <details
                      key={divisao.divisao}
                      open={
                        buscando ||
                        (indiceContinente === 0 && indicePais === 0 && indiceDivisao === 0)
                      }
                      style={{ marginLeft: 14 }}
                    >
                      <summary style={{ cursor: "pointer", padding: "6px 2px" }}>
                        🏆 {divisao.divisao}{" "}
                        <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>
                          ({divisao.clubes.length})
                        </span>
                      </summary>
                      <div style={{ display: "grid", gap: 6, padding: "6px 0 10px" }}>
                        {divisao.clubes.map((clube) => {
                          const estaSelecionado = clube.nome === clubeEscolhido;
                          return (
                            <button
                              key={clube.nome}
                              type="button"
                              disabled={ocupado}
                              onClick={() => setClubeEscolhido(clube.nome)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "7px 10px",
                                textAlign: "left",
                                cursor: ocupado ? "wait" : "pointer",
                                font: "inherit",
                                color: TEMA.texto,
                                background: estaSelecionado ? "rgba(250,204,21,0.12)" : TEMA.painel,
                                border: `2px solid ${estaSelecionado ? TEMA.destaque : TEMA.borda}`,
                                borderRadius: 10,
                              }}
                            >
                              <Escudo clube={clube} tamanho={30} />
                              <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>
                                {clube.nome}
                              </span>
                              <span style={{ color: TEMA.textoSecundario, fontSize: 12 }}>
                                Rep. {clube.reputacao}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </details>
                  ))}
                </details>
              ))}
            </details>
          ))}
          {gruposFiltrados.length === 0 && (
            <p style={{ color: TEMA.textoSecundario, fontSize: 14 }}>Nenhum clube encontrado.</p>
          )}
        </div>

        <section style={{ ...estiloCard, display: "grid", gap: 14, justifyItems: "start" }}>
          {selecionado ? (
            <>
              <Escudo clube={selecionado} tamanho={110} />
              <div>
                <h2 style={{ margin: 0, fontSize: 24 }}>{selecionado.nome}</h2>
                <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
                  {selecionado.sigla} · {selecionado.competicao ?? "sem competição"}
                </p>
              </div>
              <div style={{ width: "100%", borderTop: `1px solid ${TEMA.borda}` }}>
                {ficha.map((linha) => (
                  <div
                    key={linha.rotulo}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr auto",
                      gap: 12,
                      padding: "9px 2px",
                      borderBottom: `1px solid ${TEMA.borda}`,
                    }}
                  >
                    <span style={{ color: TEMA.textoSecundario }}>{linha.rotulo}</span>
                    <strong>{linha.valor}</strong>
                  </div>
                ))}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr auto",
                    gap: 12,
                    padding: "9px 2px",
                  }}
                >
                  <span style={{ color: TEMA.textoSecundario }}>🎨 Cores</span>
                  <span style={{ display: "flex", gap: 6 }}>
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        background: selecionado.corPrimaria,
                        border: `1px solid ${TEMA.borda}`,
                      }}
                    />
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        background: selecionado.corSecundaria,
                        border: `1px solid ${TEMA.borda}`,
                      }}
                    />
                  </span>
                </div>
              </div>
            </>
          ) : (
            <p style={{ margin: 0, color: TEMA.textoSecundario }}>
              Selecione um clube para ver a ficha.
            </p>
          )}
        </section>
      </div>

      {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

      <div style={{ display: "flex", justifyContent: "space-between" }}>
        {onVoltar ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={onVoltar}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: `1px solid ${TEMA.borda}`,
              background: "transparent",
              color: TEMA.texto,
              cursor: ocupado ? "wait" : "pointer",
            }}
          >
            ← Slots
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={!podeIniciar}
          onClick={() => clubeEscolhido && onConfirmar(nomeTreinador.trim(), clubeEscolhido)}
          style={{
            ...estiloBotaoDestaque,
            fontSize: 16,
            opacity: podeIniciar ? 1 : 0.5,
            cursor: podeIniciar ? "pointer" : "not-allowed",
          }}
        >
          {ocupado ? "Criando carreira..." : "Selecionar ›"}
        </button>
      </div>
    </div>
  );
}
