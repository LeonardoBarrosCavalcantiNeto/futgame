import { useState } from "react";
import type { Pack } from "../../core/pack/schema-pack";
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

  // Clube sem competição definida (8.2A) fica no fim da lista.
  const nivelDaLiga = (nome: string | undefined) =>
    nome ? (pack.competicoes.find((c) => c.nome === nome)?.nivel ?? 99) : 99;

  const clubes = [...pack.clubes].sort(
    (a, b) =>
      nivelDaLiga(a.competicao) - nivelDaLiga(b.competicao) ||
      b.reputacao - a.reputacao ||
      a.nome.localeCompare(b.nome),
  );

  const selecionado = clubes.find((c) => c.nome === clubeEscolhido) ?? null;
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
          Escolha o clube com o qual deseja jogar.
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
        <div style={{ ...estiloListaRolavel, display: "grid", gap: 8, alignContent: "start" }}>
          {clubes.map((clube) => {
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
                  gap: 14,
                  padding: "12px 16px",
                  textAlign: "left",
                  cursor: ocupado ? "wait" : "pointer",
                  font: "inherit",
                  color: TEMA.texto,
                  background: estaSelecionado ? "rgba(250,204,21,0.12)" : TEMA.painel,
                  border: `2px solid ${estaSelecionado ? TEMA.destaque : TEMA.borda}`,
                  borderRadius: 10,
                }}
              >
                <Escudo clube={clube} tamanho={48} />
                <span style={{ flex: 1 }}>
                  <strong style={{ fontSize: 17 }}>{clube.nome}</strong>
                  <br />
                  <small style={{ color: TEMA.textoSecundario }}>
                    {clube.competicao ?? "—"} · {clube.jogadores.length} jogadores
                  </small>
                </span>
                <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>
                  Rep. {clube.reputacao}
                </span>
              </button>
            );
          })}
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
