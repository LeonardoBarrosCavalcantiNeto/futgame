import { useState } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { FORMACOES } from "../../engine/formacoes";
import type { Escalacao, Formacao } from "../../engine/tipos-partida";
import type { Linhas, Mentalidade, Tatica } from "../../engine/tatica";
import { escalacaoNaFormacao } from "../escalacao/trocar-jogadores";
import type { TrocaDoIntervalo } from "./IntervaloMenu";

interface PainelPausaProps {
  escalacao: Escalacao;
  tatica: Tatica;
  /** Trocas já feitas nesta partida (para o limite de 3). */
  trocasFeitas: number;
  ocupado: boolean;
  onConfirmar: (trocas: TrocaDoIntervalo[], tatica: Tatica, novaEscalacao: Escalacao) => void;
  onFechar: () => void;
}

const MENTALIDADES: readonly Mentalidade[] = ["defensiva", "equilibrada", "ofensiva"];
const LINHAS_LISTA: readonly Linhas[] = ["recuadas", "normais", "adiantadas"];
const FORMACOES_LISTA: readonly Formacao[] = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2"];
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

function JogadorNoCampo({
  jogador,
  x,
  y,
  selecionado,
  desabilitado,
  marcandoSaida,
  onClick,
}: {
  jogador: Jogador;
  x: number;
  y: number;
  selecionado: boolean;
  desabilitado?: boolean;
  marcandoSaida?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={desabilitado}
      onClick={onClick}
      title={`${jogador.nome} · ${jogador.posicao} · OVR ${calcularOvr(jogador)}`}
      style={{
        position: "absolute",
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        transform: "translate(-50%, -50%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 2,
        background: "transparent",
        border: "none",
        cursor: desabilitado ? "not-allowed" : "pointer",
        color: "#fff",
        font: "inherit",
        padding: 0,
      }}
    >
      <span
        style={{
          width: 30,
          height: 30,
          borderRadius: "50%",
          background: jogador.posicao === "GOL" ? "#16a34a" : "#dc2626",
          border: selecionado ? "3px solid #facc15" : "2px solid #fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 12,
          fontWeight: 700,
          boxShadow: "0 1px 4px rgba(0,0,0,0.5)",
          opacity: marcandoSaida ? 0.45 : 1,
        }}
      >
        {calcularOvr(jogador)}
      </span>
      <span
        style={{
          fontSize: 11,
          fontWeight: 600,
          textShadow: "0 1px 2px #000",
          maxWidth: 92,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {jogador.nome.split(" ").pop()}
      </span>
    </button>
  );
}

/**
 * Painel da pausa no estilo dos jogos de futebol: campo com os titulares nas vagas
 * e banco embaixo. Clique num titular e num reserva para trocar; dá para mudar
 * formação e tática durante o jogo. Confirmar re-simula a partir do tick atual.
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
  const [escalacaoAtual, setEscalacaoAtual] = useState<Escalacao>(escalacao);

  const restantes = MAXIMO - trocasFeitas;
  const noLimite = trocas.length >= restantes;
  const saiuIds = new Set(trocas.map((t) => t.saiuId));
  const entrouIds = new Set(trocas.map((t) => t.entrouId));
  const vagas = FORMACOES[escalacaoAtual.formacao];

  const nomeDe = (id: number) =>
    [...escalacaoAtual.titulares, ...escalacaoAtual.reservas].find((j) => j.id === id)?.nome ??
    `Jogador ${id}`;

  function aoTrocarFormacao(formacao: Formacao) {
    if (formacao === escalacaoAtual.formacao) return;
    try {
      // Elenco completo = titulares + reservas atuais (para reaproveitar quem dá).
      const elencoCompleto = [...escalacaoAtual.titulares, ...escalacaoAtual.reservas];
      setEscalacaoAtual(escalacaoNaFormacao(elencoCompleto, escalacaoAtual, formacao));
      setTrocas([]);
      setSaiuSelecionado(null);
    } catch {
      // Sem jogador para alguma vaga: mantém a formação atual.
    }
  }

  function aoClicarTitular(id: number) {
    if (saiuIds.has(id)) return;
    setSaiuSelecionado((atual) => (atual === id ? null : id));
  }

  function aoClicarReserva(id: number) {
    if (saiuSelecionado === null || noLimite) return;
    const quemSai = escalacaoAtual.titulares.find((j) => j.id === saiuSelecionado);
    const quemEntra = escalacaoAtual.reservas.find((j) => j.id === id);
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
        <span>Formação:</span>
        {FORMACOES_LISTA.map((nome) => (
          <BotaoAlt
            key={nome}
            ativo={nome === escalacaoAtual.formacao}
            disabled={ocupado}
            onClick={() => aoTrocarFormacao(nome)}
          >
            {nome}
          </BotaoAlt>
        ))}
        <span style={{ marginLeft: 12 }}>Mentalidade:</span>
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
        Clique num titular no campo e depois num reserva no banco (restam{" "}
        {restantes - trocas.length} substituições).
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

      <div
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 640,
          aspectRatio: "105 / 68",
          margin: "0 auto",
          background: "#2e7d32",
          border: "2px solid #e5e7eb",
          borderRadius: 6,
          overflow: "hidden",
        }}
      >
        {escalacaoAtual.titulares.map((jogador, indice) => {
          const vaga = vagas[indice];
          if (!vaga) return null;
          return (
            <JogadorNoCampo
              key={jogador.id}
              jogador={jogador}
              x={vaga.x}
              y={vaga.y}
              selecionado={saiuSelecionado === jogador.id}
              marcandoSaida={saiuIds.has(jogador.id)}
              desabilitado={saiuIds.has(jogador.id) || ocupado}
              onClick={() => aoClicarTitular(jogador.id)}
            />
          );
        })}
      </div>

      <div>
        <strong>Banco (clique em quem entra):</strong>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
          {escalacaoAtual.reservas.map((jogador) => (
            <button
              key={jogador.id}
              type="button"
              disabled={
                entrouIds.has(jogador.id) || saiuSelecionado === null || noLimite || ocupado
              }
              onClick={() => aoClicarReserva(jogador.id)}
              style={{
                padding: "6px 10px",
                border: "1px solid #334155",
                borderRadius: 6,
                background: "#1e293b",
                color: "#e5e7eb",
                cursor:
                  entrouIds.has(jogador.id) || saiuSelecionado === null || noLimite
                    ? "not-allowed"
                    : "pointer",
                opacity: entrouIds.has(jogador.id) ? 0.5 : 1,
              }}
            >
              {jogador.posicao} · {jogador.nome} ({calcularOvr(jogador)})
            </button>
          ))}
          {escalacaoAtual.reservas.length === 0 && <span>Sem reservas.</span>}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => onConfirmar(trocas, taticaAtual, escalacaoAtual)}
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
