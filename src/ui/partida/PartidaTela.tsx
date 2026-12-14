import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Cena } from "../../engine/cena";
import { descreverEvento } from "../../engine/descrever-evento";
import { formatarRelogio, situacaoDoPainel, type SituacaoDoPainel } from "../../engine/painel";
import {
  TICKS_POR_PARTIDA,
  type EventoPartida,
  type Lado,
  type TipoEvento,
} from "../../engine/tipos-partida";
import { PartidaCampo, type EstiloJogador } from "../campo/PartidaCampo";
import { estiloDoEvento } from "./feed";
import { TEMA } from "../tema";
import { VELOCIDADES, type Velocidade } from "../campo/relogio";

/** Duração do intervalo, em ms de partida (6 s no 1x, menos nas velocidades maiores). */
const ESPERA_DO_INTERVALO_MS = 6000;

interface PartidaTelaProps {
  cena: Cena;
  eventos: readonly EventoPartida[];
  estilos: ReadonlyMap<number, EstiloJogador>;
  nomes: ReadonlyMap<number, string>;
  nomesDosTimes: Record<Lado, string>;
  onFim: () => void;
  /** Tempo (ms) em que retomar a reprodução (ao trocar de cena no intervalo). */
  tempoInicialMs?: number;
  /** Marca o intervalo como já feito (ao retomar depois do menu). */
  intervaloJaFeito?: boolean;
  /** Se presente, mostra o menu de substituições no intervalo (só o treinador). */
  menuDoIntervalo?: React.ReactNode;
  /** Se presente, pausa e mostra o menu quando o goleiro do treinador é expulso. */
  menuDoGoleiroExpulso?: React.ReactNode;
  /** tick do vermelho do goleiro (para saber quando mostrar o menu). */
  tickDoVermelhoDoGoleiro?: number;
  /** Renderizado quando o jogador pausa (substituições/tática a qualquer momento). */
  painelDaPausa?: (
    tickAtual: number,
    bolaParada: boolean,
    fechar: () => void,
    origem: "pausa" | "intervalo",
  ) => React.ReactNode;
}

const estiloTela: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
  flex: 1,
  minHeight: 0,
  height: "100%",
  padding: 12,
  boxSizing: "border-box",
  background: TEMA.fundo,
  color: TEMA.texto,
  borderRadius: 8,
  fontFamily: "system-ui, sans-serif",
};

const estiloCabecalho: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr auto 1fr",
  alignItems: "center",
  gap: 16,
};

const estiloTimeDaCasa: CSSProperties = { textAlign: "right", fontSize: 20, fontWeight: 600 };
const estiloTimeDeFora: CSSProperties = { textAlign: "left", fontSize: 20, fontWeight: 600 };

const estiloCentro: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  minWidth: 120,
};

const estiloPlacar: CSSProperties = { fontSize: 32, fontWeight: 700, lineHeight: 1.1 };
const estiloRelogio: CSSProperties = { fontSize: 16, color: TEMA.textoSecundario };

const estiloCorpo: CSSProperties = { display: "flex", gap: 12, flex: 1, minHeight: 0 };
const estiloCampo: CSSProperties = { flex: 1, minWidth: 0, minHeight: 0 };

const estiloFeed: CSSProperties = {
  width: 260,
  height: "min(260px, 40vh)",
  flexShrink: 0,
  overflowY: "auto",
  padding: 8,
  boxSizing: "border-box",
  background: TEMA.painel,
  border: `1px solid ${TEMA.borda}`,
  borderRadius: 8,
  fontSize: 14,
};

const estiloEvento: CSSProperties = { padding: "4px 0", borderBottom: `1px solid ${TEMA.borda}` };
const estiloVazio: CSSProperties = { color: TEMA.textoSecundario, margin: 0 };

const estiloControles: CSSProperties = { display: "flex", justifyContent: "center", gap: 8 };

const estiloBotao: CSSProperties = {
  padding: "6px 14px",
  border: `1px solid ${TEMA.borda}`,
  borderRadius: 8,
  background: "transparent",
  color: TEMA.texto,
  cursor: "pointer",
};

const estiloBotaoAtivo: CSSProperties = {
  background: TEMA.destaque,
  borderColor: TEMA.destaque,
  color: TEMA.destaqueTexto,
  fontWeight: 700,
};

function estiloDoEventoNaTela(tipo: TipoEvento): CSSProperties {
  const estilo = estiloDoEvento(tipo);
  return {
    ...estiloEvento,
    color: estilo.cor,
    fontWeight: estilo.destaque ? 700 : 400,
  };
}

function textoDoRelogio(situacao: SituacaoDoPainel, emIntervalo: boolean): string {
  if (situacao.fim) return "Fim de jogo";
  if (emIntervalo) return "Intervalo";
  const tempo = situacao.tick < TICKS_POR_PARTIDA / 2 ? "1º tempo" : "2º tempo";
  return `${formatarRelogio(situacao.segundos)} · ${tempo}`;
}

export function PartidaTela({
  cena,
  eventos,
  estilos,
  nomes,
  nomesDosTimes,
  onFim,
  tempoInicialMs,
  intervaloJaFeito,
  menuDoIntervalo,
  menuDoGoleiroExpulso,
  tickDoVermelhoDoGoleiro,
  painelDaPausa,
}: PartidaTelaProps) {
  const [velocidade, setVelocidade] = useState<Velocidade>(2);
  const [pausado, setPausado] = useState(false);
  const [situacao, setSituacao] = useState<SituacaoDoPainel>(() =>
    situacaoDoPainel(cena, eventos, 0),
  );
  const [emIntervalo, setEmIntervalo] = useState(false);
  const ultimaChave = useRef("");

  const intervalo = useMemo(
    () => ({
      tempoMs: cena.inicioDoTickMs(TICKS_POR_PARTIDA / 2),
      esperaMs: ESPERA_DO_INTERVALO_MS,
    }),
    [cena],
  );

  const aoAvancar = useCallback(
    (tempoMs: number, noIntervalo: boolean) => {
      const atual = situacaoDoPainel(cena, eventos, tempoMs);
      const chave = `${Math.floor(atual.segundos)}|${atual.eventos.length}|${atual.fim}|${noIntervalo}`;
      if (chave === ultimaChave.current) return;
      ultimaChave.current = chave;
      setSituacao(atual);
      setEmIntervalo(noIntervalo);
    },
    [cena, eventos],
  );

  const recentes = useMemo(() => [...situacao.eventos].reverse(), [situacao.eventos]);
  const mostrarMenu = Boolean(menuDoIntervalo) && emIntervalo && !situacao.fim;
  const mostrarMenuDoGoleiro =
    Boolean(menuDoGoleiroExpulso) &&
    tickDoVermelhoDoGoleiro !== undefined &&
    situacao.tick >= tickDoVermelhoDoGoleiro &&
    !situacao.fim;
  const mostrarPainel =
    Boolean(painelDaPausa) && (pausado || mostrarMenu) && !mostrarMenuDoGoleiro && !situacao.fim;
  const bolaParadaAgora = situacao.bolaParada || emIntervalo;

  return (
    <div style={estiloTela}>
      <header style={estiloCabecalho}>
        <span style={estiloTimeDaCasa}>{nomesDosTimes.CASA}</span>
        <div style={estiloCentro}>
          <span style={estiloPlacar}>
            {situacao.placar.casa} x {situacao.placar.fora}
          </span>
          <span style={estiloRelogio}>{textoDoRelogio(situacao, emIntervalo)}</span>
        </div>
        <span style={estiloTimeDeFora}>{nomesDosTimes.FORA}</span>
      </header>

      <div style={estiloCorpo}>
        <div style={estiloCampo}>
          <PartidaCampo
            reprodutor={cena}
            estilos={estilos}
            velocidade={velocidade}
            pausado={pausado || mostrarMenu || mostrarMenuDoGoleiro || mostrarPainel}
            intervalo={intervalo}
            onTempo={aoAvancar}
            tempoInicialMs={tempoInicialMs}
            intervaloJaFeito={intervaloJaFeito}
          />
        </div>
        <aside style={estiloFeed}>
          {recentes.length === 0 ? (
            <p style={estiloVazio}>A bola vai rolar...</p>
          ) : (
            recentes.map((evento) => (
              <div
                key={`${evento.tick}-${evento.tipo}-${evento.time}-${evento.jogadorId ?? "x"}`}
                style={estiloDoEventoNaTela(evento.tipo)}
              >
                {estiloDoEvento(evento.tipo).icone} {descreverEvento(evento, nomes, nomesDosTimes)}
              </div>
            ))
          )}
        </aside>
      </div>

      {mostrarMenuDoGoleiro && menuDoGoleiroExpulso}
      {mostrarPainel &&
        painelDaPausa?.(
          situacao.tick,
          bolaParadaAgora,
          () => setPausado(false),
          mostrarMenu && !pausado ? "intervalo" : "pausa",
        )}

      <footer style={estiloControles}>
        <button
          type="button"
          style={estiloBotao}
          disabled={situacao.fim}
          onClick={() => setPausado((atual) => !atual)}
        >
          {pausado ? "Continuar" : "Pausar"}
        </button>
        {VELOCIDADES.map((opcao) => (
          <button
            key={opcao}
            type="button"
            style={opcao === velocidade ? { ...estiloBotao, ...estiloBotaoAtivo } : estiloBotao}
            onClick={() => setVelocidade(opcao)}
          >
            {opcao}x
          </button>
        ))}
        {situacao.fim && (
          <button type="button" style={{ ...estiloBotao, ...estiloBotaoAtivo }} onClick={onFim}>
            Ver resultado
          </button>
        )}
      </footer>
    </div>
  );
}
