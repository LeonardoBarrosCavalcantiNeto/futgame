import { useState } from "react";
import type { Pack } from "../../core/pack/schema-pack";

interface SelecaoClubeProps {
  pack: Pack;
  ocupado: boolean;
  erro: string | null;
  onConfirmar: (nomeTreinador: string, nomeClube: string) => void;
}

export function SelecaoClube({ pack, ocupado, erro, onConfirmar }: SelecaoClubeProps) {
  const [nomeTreinador, setNomeTreinador] = useState("");
  const [clubeEscolhido, setClubeEscolhido] = useState<string | null>(null);

  const nivelDaLiga = (nome: string) => pack.competicoes.find((c) => c.nome === nome)?.nivel ?? 99;

  const clubes = [...pack.clubes].sort(
    (a, b) =>
      nivelDaLiga(a.competicao) - nivelDaLiga(b.competicao) ||
      b.reputacao - a.reputacao ||
      a.nome.localeCompare(b.nome),
  );

  const nomeValido = nomeTreinador.trim().length > 0;
  const podeIniciar = nomeValido && clubeEscolhido !== null && !ocupado;

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 16 }}>
      <h1 style={{ margin: 0, fontSize: 28 }}>Nova carreira</h1>

      <label style={{ display: "grid", gap: 6 }}>
        <span>Nome do treinador</span>
        <input
          value={nomeTreinador}
          onChange={(e) => setNomeTreinador(e.target.value)}
          maxLength={40}
          disabled={ocupado}
          style={{ padding: 8, fontSize: 16, borderRadius: 6, border: "1px solid #4b5563" }}
        />
      </label>

      <div style={{ display: "grid", gap: 8 }}>
        <span>Escolha o clube</span>
        {clubes.map((clube) => {
          const selecionado = clube.nome === clubeEscolhido;
          return (
            <button
              key={clube.nome}
              type="button"
              disabled={ocupado}
              onClick={() => setClubeEscolhido(clube.nome)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: 12,
                textAlign: "left",
                cursor: "pointer",
                color: "inherit",
                background: selecionado ? "#1f2937" : "transparent",
                border: selecionado ? "2px solid #3b82f6" : "1px solid #4b5563",
                borderRadius: 8,
              }}
            >
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: clube.corPrimaria,
                  border: `5px solid ${clube.corSecundaria}`,
                  boxSizing: "border-box",
                  flexShrink: 0,
                }}
              />
              <span style={{ flex: 1 }}>
                <strong>{clube.nome}</strong> ({clube.sigla})
                <br />
                <small>
                  {clube.competicao} · {clube.jogadores.length} jogadores
                </small>
              </span>
              <span>Reputação {clube.reputacao}</span>
            </button>
          );
        })}
      </div>

      {erro && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erro}</p>}

      <button
        type="button"
        disabled={!podeIniciar}
        onClick={() => clubeEscolhido && onConfirmar(nomeTreinador.trim(), clubeEscolhido)}
        style={{
          padding: "10px 16px",
          fontSize: 16,
          cursor: podeIniciar ? "pointer" : "not-allowed",
        }}
      >
        {ocupado ? "Criando carreira..." : "Iniciar carreira"}
      </button>
    </div>
  );
}
