import { useState, type CSSProperties } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { FORMACOES } from "../../engine/formacoes";
import { TATICA_PADRAO, type Linhas, type Mentalidade, type Tatica } from "../../engine/tatica";
import type { Escalacao, Formacao } from "../../engine/tipos-partida";
import {
  escalacaoNaFormacao,
  trocarTitularComReserva,
  type PosicaoNaEscalacao,
} from "./trocar-jogadores";

interface EscalacaoEditorProps {
  elenco: Jogador[];
  escalacao: Escalacao;
  ocupado: boolean;
  onChange: (escalacao: Escalacao) => void;
  onSalvar: () => void;
  onJogar: () => void;
  /** Tática atual (mentalidade/linhas); salva junto com a escalação. */
  tatica?: Tatica;
  onTaticaChange?: (tatica: Tatica) => void;
  /** Jogadores indisponíveis agora (suspensos/lesionados): não dá para escolhê-los. */
  indisponiveis?: ReadonlySet<number>;
}

const FORMACOES_LISTA: readonly Formacao[] = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2"];
const MENTALIDADES: readonly Mentalidade[] = ["defensiva", "equilibrada", "ofensiva"];
const LINHAS_LISTA: readonly Linhas[] = ["recuadas", "normais", "adiantadas"];

function LinhaEditavel({
  numero,
  jogador,
  selecionado,
  motivo,
  onClick,
}: {
  numero: number;
  jogador: Jogador;
  selecionado: boolean;
  /** Se presente, o jogador está indisponível (suspenso/lesionado) e não é escolhível. */
  motivo?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={motivo !== undefined}
      onClick={onClick}
      style={{
        display: "grid",
        gridTemplateColumns: "32px 48px 1fr 48px",
        gap: 8,
        padding: "6px 10px",
        borderBottom: "1px solid #374151",
        borderTop: "none",
        borderLeft: "none",
        borderRight: "none",
        background: selecionado ? "#1e3a5f" : "transparent",
        color: "inherit",
        font: "inherit",
        textAlign: "left",
        width: "100%",
        boxSizing: "border-box",
        cursor: motivo !== undefined ? "not-allowed" : "pointer",
        opacity: motivo !== undefined ? 0.55 : 1,
      }}
    >
      <span>{numero}</span>
      <strong>{jogador.posicao}</strong>
      <span>
        {jogador.nome}
        {motivo && <span style={{ color: "#f87171" }}> · {motivo}</span>}
      </span>
      <span style={{ textAlign: "right" }}>{calcularOvr(jogador)}</span>
    </button>
  );
}

/**
 * Editor da escalação: clique num titular e num reserva para trocar;
 * trocar de formação reaproveita quem dá. O botão Salvar grava no banco.
 */
export function EscalacaoEditor({
  elenco,
  escalacao,
  ocupado,
  onChange,
  onSalvar,
  onJogar,
  tatica = TATICA_PADRAO,
  onTaticaChange,
  indisponiveis = new Set(),
}: EscalacaoEditorProps) {
  const [selecionado, setSelecionado] = useState<PosicaoNaEscalacao | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const vagas = FORMACOES[escalacao.formacao];

  function aoClicar(posicao: PosicaoNaEscalacao) {
    setAviso(null);
    if (!selecionado) {
      setSelecionado(posicao);
      return;
    }
    if (selecionado.tipo === posicao.tipo && selecionado.indice === posicao.indice) {
      setSelecionado(null);
      return;
    }

    const titularIndice =
      selecionado.tipo === "titular"
        ? selecionado.indice
        : posicao.tipo === "titular"
          ? posicao.indice
          : null;
    const reservaIndice =
      selecionado.tipo === "reserva"
        ? selecionado.indice
        : posicao.tipo === "reserva"
          ? posicao.indice
          : null;

    if (titularIndice !== null && reservaIndice !== null) {
      try {
        onChange(trocarTitularComReserva(escalacao, titularIndice, reservaIndice));
      } catch (e) {
        setAviso(e instanceof Error ? e.message : String(e));
      }
    } else {
      setAviso("Escolha um titular e um reserva para trocar.");
    }
    setSelecionado(null);
  }

  function aoTrocarFormacao(formacao: Formacao) {
    setAviso(null);
    if (formacao === escalacao.formacao) return;
    try {
      onChange(escalacaoNaFormacao(elenco, escalacao, formacao));
      setSelecionado(null);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : String(e));
    }
  }

  const estaSelecionado = (posicao: PosicaoNaEscalacao) =>
    selecionado !== null &&
    selecionado.tipo === posicao.tipo &&
    selecionado.indice === posicao.indice;

  const estiloBotaoAlt = (ativo: boolean): CSSProperties => ({
    padding: "6px 12px",
    border: "1px solid #334155",
    borderRadius: 6,
    background: ativo ? "#2563eb" : "#1e293b",
    color: "#e5e7eb",
    cursor: ocupado ? "wait" : "pointer",
  });

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span>Mentalidade:</span>
        {MENTALIDADES.map((nome) => (
          <button
            key={nome}
            type="button"
            disabled={ocupado}
            onClick={() => onTaticaChange?.({ ...tatica, mentalidade: nome })}
            style={estiloBotaoAlt(nome === tatica.mentalidade)}
          >
            {nome}
          </button>
        ))}
        <span style={{ marginLeft: 12 }}>Linhas:</span>
        {LINHAS_LISTA.map((nome) => (
          <button
            key={nome}
            type="button"
            disabled={ocupado}
            onClick={() => onTaticaChange?.({ ...tatica, linhas: nome })}
            style={estiloBotaoAlt(nome === tatica.linhas)}
          >
            {nome}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span>Formação:</span>
        {FORMACOES_LISTA.map((nome) => (
          <button
            key={nome}
            type="button"
            disabled={ocupado}
            onClick={() => aoTrocarFormacao(nome)}
            style={{
              padding: "6px 12px",
              border: "1px solid #334155",
              borderRadius: 6,
              background: nome === escalacao.formacao ? "#2563eb" : "#1e293b",
              color: "#e5e7eb",
              cursor: ocupado ? "wait" : "pointer",
            }}
          >
            {nome}
          </button>
        ))}
      </div>

      <p style={{ margin: 0, opacity: 0.8 }}>
        Clique num titular e num reserva para trocar. Depois clique em Salvar.
      </p>
      {aviso && <p style={{ color: "#f87171", margin: 0 }}>Aviso: {aviso}</p>}

      <section>
        <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Titulares</h2>
        <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
          {escalacao.titulares.map((jogador, indice) => (
            <LinhaEditavel
              key={jogador.id}
              numero={indice + 1}
              jogador={jogador}
              selecionado={estaSelecionado({ tipo: "titular", indice })}
              motivo={indisponiveis.has(jogador.id) ? "indisponível" : undefined}
              onClick={() => aoClicar({ tipo: "titular", indice })}
            />
          ))}
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Reservas</h2>
        <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
          {escalacao.reservas.length === 0 ? (
            <p style={{ margin: 0, padding: "8px 10px", opacity: 0.8 }}>
              Sem reservas. Todos os jogadores do elenco estão em campo.
            </p>
          ) : (
            escalacao.reservas.map((jogador, indice) => (
              <LinhaEditavel
                key={jogador.id}
                numero={12 + indice}
                jogador={jogador}
                selecionado={estaSelecionado({ tipo: "reserva", indice })}
                motivo={indisponiveis.has(jogador.id) ? "indisponível" : undefined}
                onClick={() => aoClicar({ tipo: "reserva", indice })}
              />
            ))
          )}
        </div>
      </section>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          disabled={ocupado}
          onClick={onSalvar}
          style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
        >
          {ocupado ? "Salvando..." : "Salvar escalação"}
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={onJogar}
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
          {ocupado ? "Preparando partida..." : "Jogar partida"}
        </button>
      </div>

      <p style={{ margin: 0, opacity: 0.7, fontSize: 13 }}>
        Vagas da formação atual: {vagas.map((vaga) => vaga.posicao).join(", ")}.
      </p>
    </div>
  );
}
