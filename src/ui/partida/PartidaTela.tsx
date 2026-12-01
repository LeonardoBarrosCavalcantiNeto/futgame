import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Cena } from "../../engine/cena";
import { descreverEvento } from "../../engine/descrever-evento";
import { formatarRelogio, situacaoDoPainel, type SituacaoDoPainel } from "../../engine/painel";
import type { EventoPartida, Lado, TipoEvento } from "../../engine/tipos-partida";
import { PartidaCampo, type EstiloJogador } from "../campo/PartidaCampo";
import { VELOCIDADES, type Velocidade } from "../campo/relogio";

const MAXIMO_NO_FEED = 14;

interface PartidaTelaProps {
  cena: Cena;
  eventos: readonly EventoPartida[];
  estilos: ReadonlyMap<number, EstiloJogador>;
  nomes: ReadonlyMap<number, string>;
  nomesDosTimes: Record<Lado, string>;
}

const estiloTela: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
  height: "100%",
  padding: 12,
  boxSizing: "border-box",
  background: "#0f172a",
  color: "#e5e7eb",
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
const estiloRelogio: CSSProperties = { fontSize: 16, color: "#94a3b8" };

const estiloCorpo: CSSProperties = { display: "flex", gap: 12, flex: 1, minHeight: 0 };
const estiloCampo: CSSProperties = { flex: 1, minWidth: 0, minHeight: 0 };

const estiloFeed: CSSProperties = {
  width: 280,
  overflowY: "auto",
  padding: 8,
  boxSizing: "border-box",
  background: "#111827",
  borderRadius: 6,
  fontSize: 14,
};

const estiloEvento: CSSProperties = { padding: "4px 0", borderBottom: "1px solid #1f2937" };
const estiloVazio: CSSProperties = { color: "#64748b", margin: 0 };

const estiloControles: CSSProperties = { display: "flex", justifyContent: "center", gap: 8 };

const estiloBotao: CSSProperties = {
  padding: "6px 14px",
  border: "1px solid #334155",
  borderRadius: 6,
  background: "#1e293b",
  color: "#e5e7eb",
  cursor: "pointer",
};

const estiloBotaoAtivo: CSSProperties = { background: "#2563eb", borderColor: "#2563eb" };

function estiloDoEvento(tipo: TipoEvento): CSSProperties {
  switch (tipo) {
    case "GOL":
      return { ...estiloEvento, fontWeight: 700, color: "#4ade80" };
    case "CARTAO_AMARELO":
      return { ...estiloEvento, color: "#facc15" };
    case "CARTAO_VERMELHO":
      return { ...estiloEvento, color: "#f87171" };
    default:
      return estiloEvento;
  }
}

export function PartidaTela({ cena, eventos, estilos, nomes, nomesDosTimes }: PartidaTelaProps) {
  const [velocidade, setVelocidade] = useState<Velocidade>(2);
  const [pausado, setPausado] = useState(false);
  const [situacao, setSituacao] = useState<SituacaoDoPainel>(() =>
    situacaoDoPainel(cena, eventos, 0),
  );
  const ultimaChave = useRef("");

  const aoAvancar = useCallback(
    (tempoMs: number) => {
      const atual = situacaoDoPainel(cena, eventos, tempoMs);
      const chave = `${Math.floor(atual.segundos)}|${atual.eventos.length}|${atual.fim}`;
      if (chave === ultimaChave.current) return;
      ultimaChave.current = chave;
      setSituacao(atual);
    },
    [cena, eventos],
  );

  const recentes = useMemo(
    () => situacao.eventos.slice(-MAXIMO_NO_FEED).reverse(),
    [situacao.eventos],
  );

  return (
    <div style={estiloTela}>
      <header style={estiloCabecalho}>
        <span style={estiloTimeDaCasa}>{nomesDosTimes.CASA}</span>
        <div style={estiloCentro}>
          <span style={estiloPlacar}>
            {situacao.placar.casa} x {situacao.placar.fora}
          </span>
          <span style={estiloRelogio}>
            {situacao.fim ? "Fim de jogo" : formatarRelogio(situacao.segundos)}
          </span>
        </div>
        <span style={estiloTimeDeFora}>{nomesDosTimes.FORA}</span>
      </header>

      <div style={estiloCorpo}>
        <div style={estiloCampo}>
          <PartidaCampo
            reprodutor={cena}
            estilos={estilos}
            velocidade={velocidade}
            pausado={pausado}
            onTempo={aoAvancar}
          />
        </div>
        <aside style={estiloFeed}>
          {recentes.length === 0 ? (
            <p style={estiloVazio}>A bola vai rolar...</p>
          ) : (
            recentes.map((evento) => (
              <div
                key={`${evento.tick}-${evento.tipo}-${evento.time}-${evento.jogadorId ?? "x"}`}
                style={estiloDoEvento(evento.tipo)}
              >
                {descreverEvento(evento, nomes, nomesDosTimes)}
              </div>
            ))
          )}
        </aside>
      </div>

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
      </footer>
    </div>
  );
}
