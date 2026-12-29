import { useState, type CSSProperties } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { TATICA_PADRAO, type Linhas, type Mentalidade, type Tatica } from "../../engine/tatica";
import type { Escalacao, Formacao } from "../../engine/tipos-partida";
import { linhasDeAtributo } from "../elenco/detalhe-jogador";
import {
  estiloBotaoDestaque,
  estiloBotaoSecundario,
  estiloCard,
  estiloListaRolavel,
  TEMA,
} from "../tema";
import { CampoEscalacao } from "./CampoEscalacao";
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

const ROTULO_POSICAO: Record<Jogador["posicao"], string> = {
  GOL: "Goleiro",
  ZAG: "Zagueiro",
  LD: "Lateral direito",
  LE: "Lateral esquerdo",
  VOL: "Volante",
  MC: "Meia central",
  MEI: "Meia ofensivo",
  PON: "Ponta",
  ATA: "Atacante",
};

function estiloChip(ativo: boolean, ocupado: boolean): CSSProperties {
  return {
    padding: "6px 12px",
    borderRadius: 8,
    border: `1px solid ${ativo ? TEMA.destaque : TEMA.borda}`,
    background: ativo ? TEMA.destaque : "transparent",
    color: ativo ? TEMA.destaqueTexto : TEMA.textoSecundario,
    fontWeight: ativo ? 700 : 500,
    cursor: ocupado ? "wait" : "pointer",
  };
}

function FichaDoJogador({ jogador, numero }: { jogador: Jogador; numero: number }) {
  const atributos = linhasDeAtributo(jogador);

  return (
    <section style={estiloCard}>
      <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
        <strong style={{ fontSize: 34, color: TEMA.texto }}>{numero}</strong>
        <div>
          <h3 style={{ margin: 0, fontSize: 17 }}>{jogador.nome}</h3>
          <p style={{ margin: "2px 0 0", color: TEMA.textoSecundario, fontSize: 13 }}>
            {ROTULO_POSICAO[jogador.posicao]}
          </p>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginTop: 14,
          borderTop: `1px solid ${TEMA.borda}`,
          paddingTop: 10,
        }}
      >
        <span style={{ color: TEMA.textoSecundario, fontWeight: 700 }}>GER</span>
        <strong style={{ fontSize: 30, color: TEMA.destaque }}>{calcularOvr(jogador)}</strong>
      </div>

      <div style={{ marginTop: 8 }}>
        {atributos.map((atributo) => (
          <div
            key={atributo.rotulo}
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "4px 0",
              borderBottom: `1px solid ${TEMA.borda}`,
              fontSize: 14,
            }}
          >
            <span style={{ color: TEMA.textoSecundario }}>{atributo.rotulo}</span>
            <strong>{atributo.valor}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Editor da escalação no estilo do esboço: campo com os titulares nas vagas,
 * banco ao lado e ficha do jogador em destaque. Clique num titular (campo ou
 * banco) para trocar; trocar de formação reaproveita quem dá.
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

  const jogadorDaFicha =
    selecionado?.tipo === "titular"
      ? escalacao.titulares[selecionado.indice]
      : selecionado?.tipo === "reserva"
        ? escalacao.reservas[selecionado.indice]
        : escalacao.titulares[0];
  const numeroDaFicha =
    selecionado?.tipo === "reserva" ? 12 + selecionado.indice : (selecionado?.indice ?? 0) + 1;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>Formação:</span>
        {FORMACOES_LISTA.map((nome) => (
          <button
            key={nome}
            type="button"
            disabled={ocupado}
            onClick={() => aoTrocarFormacao(nome)}
            style={estiloChip(nome === escalacao.formacao, ocupado)}
          >
            {nome}
          </button>
        ))}
        <span style={{ color: TEMA.textoSecundario, fontSize: 13, marginLeft: 12 }}>
          Mentalidade:
        </span>
        {MENTALIDADES.map((nome) => (
          <button
            key={nome}
            type="button"
            disabled={ocupado}
            onClick={() => onTaticaChange?.({ ...tatica, mentalidade: nome })}
            style={estiloChip(nome === tatica.mentalidade, ocupado)}
          >
            {nome}
          </button>
        ))}
        <span style={{ color: TEMA.textoSecundario, fontSize: 13, marginLeft: 12 }}>Linhas:</span>
        {LINHAS_LISTA.map((nome) => (
          <button
            key={nome}
            type="button"
            disabled={ocupado}
            onClick={() => onTaticaChange?.({ ...tatica, linhas: nome })}
            style={estiloChip(nome === tatica.linhas, ocupado)}
          >
            {nome}
          </button>
        ))}
      </div>

      {aviso && <p style={{ color: TEMA.erro, margin: 0 }}>Aviso: {aviso}</p>}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.7fr) minmax(200px, 0.8fr) minmax(220px, 0.9fr)",
          gap: 14,
          alignItems: "start",
        }}
      >
        <CampoEscalacao
          titulares={escalacao.titulares}
          formacao={escalacao.formacao}
          selecionadoIndice={selecionado?.tipo === "titular" ? selecionado.indice : null}
          indisponiveis={indisponiveis}
          onClickTitular={(indice) => aoClicar({ tipo: "titular", indice })}
        />

        <section style={estiloCard}>
          <h2 style={{ fontSize: 17, margin: "0 0 10px" }}>🚌 Banco de Reservas</h2>
          <div style={{ ...estiloListaRolavel, maxHeight: "46vh" }}>
            {escalacao.reservas.length === 0 ? (
              <p style={{ margin: 0, color: TEMA.textoSecundario }}>Sem reservas.</p>
            ) : (
              escalacao.reservas.map((jogador, indice) => {
                const desabilitado = indisponiveis.has(jogador.id);
                return (
                  <button
                    key={jogador.id}
                    type="button"
                    disabled={desabilitado}
                    onClick={() => aoClicar({ tipo: "reserva", indice })}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "7px 10px",
                      borderRadius: 8,
                      border: estaSelecionado({ tipo: "reserva", indice })
                        ? `1px solid ${TEMA.destaque}`
                        : "1px solid transparent",
                      background: estaSelecionado({ tipo: "reserva", indice })
                        ? TEMA.destaqueSuave
                        : "transparent",
                      color: TEMA.texto,
                      font: "inherit",
                      textAlign: "left",
                      cursor: desabilitado ? "not-allowed" : "pointer",
                      opacity: desabilitado ? TEMA.opacidadeDesabilitado : 1,
                    }}
                  >
                    <span>
                      <strong style={{ color: TEMA.textoSecundario, marginRight: 8 }}>
                        {12 + indice}
                      </strong>
                      {jogador.nome}
                      {desabilitado && (
                        <span style={{ color: TEMA.erro, fontSize: 12 }}> · indisponível</span>
                      )}
                    </span>
                    <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>
                      {jogador.posicao} · {calcularOvr(jogador)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {jogadorDaFicha && <FichaDoJogador jogador={jogadorDaFicha} numero={numeroDaFicha} />}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "space-between" }}>
        <button
          type="button"
          disabled={ocupado}
          onClick={onSalvar}
          style={{ ...estiloBotaoSecundario, cursor: ocupado ? "wait" : "pointer" }}
        >
          {ocupado ? "Salvando..." : "Salvar escalação"}
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={onJogar}
          style={{ ...estiloBotaoDestaque, cursor: ocupado ? "wait" : "pointer" }}
        >
          {ocupado ? "Preparando partida..." : "Confirmar Escalação ›"}
        </button>
      </div>
    </div>
  );
}
