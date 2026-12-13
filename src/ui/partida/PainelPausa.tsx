import { useState } from "react";
import type { Escalacao } from "../../engine/tipos-partida";
import type { Linhas, Mentalidade, Tatica } from "../../engine/tatica";
import type { TrocaDoIntervalo } from "./IntervaloMenu";

interface PainelPausaProps {
  escalacao: Escalacao;
  tatica: Tatica;
  /** Trocas já feitas nesta partida (para o limite de 3). */
  trocasFeitas: number;
  ocupado: boolean;
  onConfirmar: (trocas: TrocaDoIntervalo[], tatica: Tatica) => void;
  onFechar: () => void;
}

const MENTALIDADES: readonly Mentalidade[] = ["defensiva", "equilibrada", "ofensiva"];
const LINHAS_LISTA: readonly Linhas[] = ["recuadas", "normais", "adiantadas"];
const MAXIMO = 3;

function BotaoAlt({
  ativo,
  disabled,
  onClick,
  children,
}: {
  ativo: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: "6px 12px",
        border: "1px solid #334155",
        borderRadius: 6,
        background: ativo ? "#2563eb" : "#1e293b",
        color: "#e5e7eb",
        cursor: disabled ? "wait" : "pointer",
      }}
    >
      {children}
    </button>
  );
}

/**
 * Painel da pausa (botão Pausar): substituições e troca de tática a qualquer
 * momento. Confirmar re-simula a partir do tick atual com a mesma seed.
 */
export function PainelPausa({
  escalacao,
  tatica,
  trocasFeitas,
  ocupado,
  onConfirmar,
  onFechar,
}: PainelPausaProps) {
  const [trocas, setTrocas] = useState<TrocaDoIntervalo[]>([]);
  const [saiuSelecionado, setSaiuSelecionado] = useState<number | null>(null);
  const [taticaAtual, setTaticaAtual] = useState<Tatica>(tatica);

  const restantes = MAXIMO - trocasFeitas;
  const noLimite = trocas.length >= restantes;
  const saiuIds = new Set(trocas.map((t) => t.saiuId));
  const entrouIds = new Set(trocas.map((t) => t.entrouId));

  const nomeDe = (id: number) =>
    [...escalacao.titulares, ...escalacao.reservas].find((j) => j.id === id)?.nome ??
    `Jogador ${id}`;

  function aoClicarTitular(id: number) {
    setSaiuSelecionado((atual) => (atual === id ? null : id));
  }

  function aoClicarReserva(id: number) {
    if (saiuSelecionado === null || noLimite) return;
    const quemSai = escalacao.titulares.find((j) => j.id === saiuSelecionado);
    const quemEntra = escalacao.reservas.find((j) => j.id === id);
    if (!quemSai || !quemEntra) return;
    if ((quemEntra.posicao === "GOL") !== (quemSai.posicao === "GOL")) return;
    setTrocas((atual) => [...atual, { saiuId: saiuSelecionado, entrouId: id }]);
    setSaiuSelecionado(null);
  }

  return (
    <div
      style={{
        border: "1px solid #2563eb",
        borderRadius: 8,
        padding: "12px 16px",
        background: "#0f172a",
        display: "grid",
        gap: 12,
      }}
    >
      <h2 style={{ margin: 0, fontSize: 20 }}>Pausado — ajustes do treinador</h2>

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span>Mentalidade:</span>
        {MENTALIDADES.map((nome) => (
          <BotaoAlt
            key={nome}
            ativo={nome === taticaAtual.mentalidade}
            disabled={ocupado}
            onClick={() => setTaticaAtual({ ...taticaAtual, mentalidade: nome })}
          >
            {nome}
          </BotaoAlt>
        ))}
        <span style={{ marginLeft: 12 }}>Linhas:</span>
        {LINHAS_LISTA.map((nome) => (
          <BotaoAlt
            key={nome}
            ativo={nome === taticaAtual.linhas}
            disabled={ocupado}
            onClick={() => setTaticaAtual({ ...taticaAtual, linhas: nome })}
          >
            {nome}
          </BotaoAlt>
        ))}
      </div>

      <p style={{ margin: 0, opacity: 0.85 }}>
        Substituições restantes: {restantes - trocas.length} de {MAXIMO}. Clique num titular e
        depois num reserva.
      </p>

      {trocas.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {trocas.map((troca) => (
            <li key={`${troca.saiuId}-${troca.entrouId}`}>
              Sai {nomeDe(troca.saiuId)} → entra {nomeDe(troca.entrouId)}
            </li>
          ))}
        </ul>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <section>
          <h3 style={{ fontSize: 16, margin: "0 0 8px" }}>Em campo</h3>
          <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
            {escalacao.titulares.map((jogador) => (
              <button
                key={jogador.id}
                type="button"
                disabled={saiuIds.has(jogador.id) || ocupado}
                onClick={() => aoClicarTitular(jogador.id)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  padding: "6px 10px",
                  background: saiuSelecionado === jogador.id ? "#1e3a5f" : "transparent",
                  color: "inherit",
                  border: "none",
                  borderBottom: "1px solid #374151",
                  cursor: "pointer",
                  font: "inherit",
                }}
              >
                {jogador.posicao} · {jogador.nome}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3 style={{ fontSize: 16, margin: "0 0 8px" }}>Banco</h3>
          <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
            {escalacao.reservas.map((jogador) => (
              <button
                key={jogador.id}
                type="button"
                disabled={
                  entrouIds.has(jogador.id) || saiuSelecionado === null || noLimite || ocupado
                }
                onClick={() => aoClicarReserva(jogador.id)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  padding: "6px 10px",
                  background: "transparent",
                  color: "inherit",
                  border: "none",
                  borderBottom: "1px solid #374151",
                  cursor: "pointer",
                  font: "inherit",
                  opacity: entrouIds.has(jogador.id) ? 0.5 : 1,
                }}
              >
                {jogador.posicao} · {jogador.nome}
              </button>
            ))}
          </div>
        </section>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => onConfirmar(trocas, taticaAtual)}
          style={{
            padding: "10px 16px",
            fontSize: 16,
            background: "#2563eb",
            color: "#e5e7eb",
            border: "1px solid #2563eb",
            borderRadius: 6,
            cursor: ocupado ? "wait" : "pointer",
          }}
        >
          Confirmar e continuar
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={onFechar}
          style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
        >
          Fechar sem aplicar
        </button>
      </div>
    </div>
  );
}
