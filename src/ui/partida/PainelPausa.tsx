import { useState } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { FORMACOES } from "../../engine/formacoes";
import type { Escalacao, Formacao } from "../../engine/tipos-partida";
import type { Linhas, Mentalidade, Tatica } from "../../engine/tatica";
import { BarraEnergia } from "../elenco/BarraEnergia";
import { escalacaoNaFormacao } from "../escalacao/trocar-jogadores";
import type { TrocaDoIntervalo } from "./IntervaloMenu";

interface PainelPausaProps {
  escalacao: Escalacao;
  tatica: Tatica;
  /** Trocas já feitas nesta partida (para o limite de 3). */
  trocasFeitas: number;
  ocupado: boolean;
  /** A bola está parada agora (falta/gol/escanteio/lateral/intervalo)? Se não, a troca entra na próxima parada. */
  bolaParada: boolean;
  /** Chamado na hora, a cada clique de tática/formação (aplica sem precisar confirmar). */
  onTaticaChange: (tatica: Tatica, escalacao: Escalacao) => void;
  /** Chamado ao confirmar as substituições montadas (só com a bola parada). */
  onConfirmarSubstituicoes: (trocas: TrocaDoIntervalo[]) => void;
  onFechar: () => void;
  /** Fadiga por jogador (0–100) para a barrinha de energia. */
  fadigaPorJogador?: ReadonlyMap<number, number>;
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
        textTransform: "capitalize",
      }}
    >
      {children}
    </button>
  );
}

function JogadorNoCampo({
  jogador,
  numero,
  x,
  y,
  selecionado,
  desabilitado,
  saindo,
  fadiga,
  onClick,
}: {
  jogador: Jogador;
  numero: number;
  x: number;
  y: number;
  selecionado: boolean;
  desabilitado?: boolean;
  saindo?: boolean;
  fadiga?: number;
  onClick: () => void;
}) {
  const ehGoleiro = jogador.posicao === "GOL";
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
        gap: 1,
        background: "transparent",
        border: "none",
        cursor: desabilitado ? "not-allowed" : "pointer",
        color: "#fff",
        font: "inherit",
        padding: 0,
        zIndex: 2,
      }}
    >
      {/* Camisa simples: corpo arredondado com número no peito. */}
      <span
        style={{
          width: 34,
          height: 34,
          borderRadius: "10px 10px 14px 14px",
          background: ehGoleiro
            ? "linear-gradient(180deg,#22c55e,#15803d)"
            : "linear-gradient(180deg,#b91c1c,#7f1d1d)",
          border: selecionado ? "3px solid #facc15" : "2px solid rgba(255,255,255,0.9)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 13,
          fontWeight: 800,
          color: "#fff",
          textShadow: "0 1px 2px rgba(0,0,0,0.6)",
          boxShadow: "0 2px 6px rgba(0,0,0,0.45)",
          opacity: saindo ? 0.4 : 1,
        }}
      >
        {numero}
      </span>
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          textShadow: "0 1px 3px #000",
          maxWidth: 96,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {jogador.nome.split(" ").pop()}
      </span>
      <span style={{ fontSize: 10, opacity: 0.9, textShadow: "0 1px 2px #000" }}>
        OVR {calcularOvr(jogador)}
      </span>
      <BarraEnergia fadiga={fadiga ?? 0} />
    </button>
  );
}

/**
 * Painel de pausa no estilo dos jogos de futebol: campo com titulares nas vagas
 * e banco embaixo. Mentalidade/linhas/formação aplicam **na hora** do clique;
 * substituições só são montadas (e confirmadas) com a bola parada.
 */
export function PainelPausa({
  escalacao,
  tatica,
  trocasFeitas,
  ocupado,
  bolaParada,
  onTaticaChange,
  onConfirmarSubstituicoes,
  onFechar,
  fadigaPorJogador,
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
  // Pode montar a substituição a qualquer momento; ela só entra com a bola parada.
  const podeSubstituir = restantes > 0;

  const nomeDe = (id: number) =>
    [...escalacaoAtual.titulares, ...escalacaoAtual.reservas].find((j) => j.id === id)?.nome ??
    `Jogador ${id}`;

  function aplicarTatica(nova: Tatica, escalacao: Escalacao) {
    setTaticaAtual(nova);
    onTaticaChange(nova, escalacao);
  }

  function aoTrocarFormacao(formacao: Formacao) {
    if (formacao === escalacaoAtual.formacao) return;
    try {
      const elencoCompleto = [...escalacaoAtual.titulares, ...escalacaoAtual.reservas];
      const nova = escalacaoNaFormacao(elencoCompleto, escalacaoAtual, formacao);
      setEscalacaoAtual(nova);
      setTrocas([]);
      setSaiuSelecionado(null);
      aplicarTatica(taticaAtual, nova);
    } catch {
      // Sem jogador para alguma vaga: mantém a formação atual.
    }
  }

  function aoClicarTitular(id: number) {
    if (!podeSubstituir || saiuIds.has(id)) return;
    setSaiuSelecionado((atual) => (atual === id ? null : id));
  }

  function aoClicarReserva(id: number) {
    if (!podeSubstituir || saiuSelecionado === null || noLimite) return;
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
        borderRadius: 10,
        padding: "14px 16px",
        background: "linear-gradient(180deg,#111827,#0f172a)",
        display: "grid",
        gap: 12,
        boxShadow: "0 8px 30px rgba(0,0,0,0.45)",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Pausado</h2>
        <span style={{ opacity: 0.8, fontSize: 13 }}>
          {bolaParada ? "Bola parada" : "Bola em jogo"}
        </span>
      </div>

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
            onClick={() => aplicarTatica({ ...taticaAtual, mentalidade: nome }, escalacaoAtual)}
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
            onClick={() => aplicarTatica({ ...taticaAtual, linhas: nome }, escalacaoAtual)}
          >
            {nome}
          </BotaoAlt>
        ))}
      </div>

      {trocas.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <strong>
            Substituições montadas ({trocas.length}/{restantes}):
          </strong>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {trocas.map((troca) => (
              <li key={`${troca.saiuId}-${troca.entrouId}`}>
                Sai {nomeDe(troca.saiuId)} → entra {nomeDe(troca.entrouId)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Campo: faixas de grama + linhas, titulares nas vagas da formação. */}
      <div
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 680,
          aspectRatio: "105 / 68",
          margin: "0 auto",
          border: "2px solid rgba(255,255,255,0.9)",
          borderRadius: 6,
          overflow: "hidden",
          background: "repeating-linear-gradient(90deg,#2f8f3a 0 64px,#278032 64px 128px)",
          boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.25)",
        }}
      >
        {/* Linha do meio e círculos das áreas (só decoração) */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 0,
            bottom: 0,
            width: 2,
            background: "rgba(255,255,255,0.85)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 90,
            height: 90,
            transform: "translate(-50%,-50%)",
            border: "2px solid rgba(255,255,255,0.85)",
            borderRadius: "50%",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: 0,
            top: "50%",
            transform: "translateY(-50%)",
            width: "16%",
            height: "55%",
            border: "2px solid rgba(255,255,255,0.85)",
            borderRight: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: "50%",
            transform: "translateY(-50%)",
            width: "16%",
            height: "55%",
            border: "2px solid rgba(255,255,255,0.85)",
            borderLeft: "none",
          }}
        />
        {escalacaoAtual.titulares.map((jogador, indice) => {
          const vaga = vagas[indice];
          if (!vaga) return null;
          return (
            <JogadorNoCampo
              key={jogador.id}
              jogador={jogador}
              numero={indice + 1}
              x={vaga.x}
              y={vaga.y}
              selecionado={saiuSelecionado === jogador.id}
              saindo={saiuIds.has(jogador.id)}
              fadiga={fadigaPorJogador?.get(jogador.id)}
              desabilitado={!podeSubstituir || saiuIds.has(jogador.id) || ocupado}
              onClick={() => aoClicarTitular(jogador.id)}
            />
          );
        })}
      </div>

      <div>
        <strong>Banco:</strong>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
          {escalacaoAtual.reservas.map((jogador, indice) => (
            <button
              key={jogador.id}
              type="button"
              disabled={
                !podeSubstituir ||
                entrouIds.has(jogador.id) ||
                saiuSelecionado === null ||
                noLimite ||
                ocupado
              }
              onClick={() => aoClicarReserva(jogador.id)}
              title={`${jogador.nome} · ${jogador.posicao} · OVR ${calcularOvr(jogador)}`}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
                padding: "6px 8px",
                background: "transparent",
                border: "none",
                color: "#fff",
                font: "inherit",
                cursor:
                  !podeSubstituir ||
                  entrouIds.has(jogador.id) ||
                  saiuSelecionado === null ||
                  noLimite
                    ? "not-allowed"
                    : "pointer",
                opacity: entrouIds.has(jogador.id) ? 0.45 : 1,
              }}
            >
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "10px 10px 14px 14px",
                  background:
                    jogador.posicao === "GOL"
                      ? "linear-gradient(180deg,#22c55e,#15803d)"
                      : "linear-gradient(180deg,#1d4ed8,#1e3a8a)",
                  border: "2px solid rgba(255,255,255,0.85)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 800,
                  color: "#fff",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.45)",
                }}
              >
                {12 + indice}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  maxWidth: 92,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {jogador.nome.split(" ").pop()}
              </span>
              <span style={{ fontSize: 10, opacity: 0.85 }}>
                {jogador.posicao} · OVR {calcularOvr(jogador)}
              </span>
              <BarraEnergia fadiga={fadigaPorJogador?.get(jogador.id) ?? 0} />
            </button>
          ))}
          {escalacaoAtual.reservas.length === 0 && <span>Sem reservas.</span>}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          disabled={ocupado || trocas.length === 0}
          onClick={() => onConfirmarSubstituicoes(trocas)}
          style={{
            padding: "10px 16px",
            fontSize: 16,
            background: "#2563eb",
            color: "#e5e7eb",
            border: "1px solid #2563eb",
            borderRadius: 6,
            cursor: ocupado || trocas.length === 0 ? "not-allowed" : "pointer",
            opacity: trocas.length === 0 ? 0.55 : 1,
          }}
        >
          {bolaParada ? "Confirmar substituições" : "Agendar na próxima parada"}
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={onFechar}
          style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
        >
          Voltar ao jogo
        </button>
      </div>
    </div>
  );
}
