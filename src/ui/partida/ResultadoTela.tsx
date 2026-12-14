import type { CSSProperties } from "react";
import type { Lado, ResultadoPartida } from "../../engine/tipos-partida";
import { estiloBotaoSecundario, TEMA } from "../tema";

interface ResultadoTelaProps {
  resultado: ResultadoPartida;
  nomesDosTimes: Record<Lado, string>;
  onVoltar: () => void;
}

const estiloLinha: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 160px 1fr",
  padding: "8px 12px",
  borderBottom: `1px solid ${TEMA.borda}`,
};

function Linha({
  casa,
  titulo,
  fora,
}: {
  casa: string | number;
  titulo: string;
  fora: string | number;
}) {
  return (
    <div style={estiloLinha}>
      <strong style={{ textAlign: "right" }}>{casa}</strong>
      <span style={{ textAlign: "center", color: TEMA.textoSecundario }}>{titulo}</span>
      <strong style={{ textAlign: "left" }}>{fora}</strong>
    </div>
  );
}

export function ResultadoTela({ resultado, nomesDosTimes, onVoltar }: ResultadoTelaProps) {
  const { placar, estatisticas, eventos } = resultado;
  const totalPosse = estatisticas.CASA.posseTicks + estatisticas.FORA.posseTicks;
  const posse = (lado: Lado) =>
    totalPosse === 0 ? "0%" : `${Math.round((100 * estatisticas[lado].posseTicks) / totalPosse)}%`;
  const cartoes = (lado: Lado, tipo: "CARTAO_AMARELO" | "CARTAO_VERMELHO") =>
    eventos.filter((e) => e.time === lado && e.tipo === tipo).length;

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 16 }}>
      <h1 style={{ margin: 0, fontSize: 28, textAlign: "center" }}>Fim de jogo</h1>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
          gap: 16,
        }}
      >
        <span style={{ textAlign: "right", fontSize: 22, fontWeight: 600 }}>
          {nomesDosTimes.CASA}
        </span>
        <span style={{ fontSize: 40, fontWeight: 700, color: TEMA.destaque }}>
          {placar.casa} x {placar.fora}
        </span>
        <span style={{ textAlign: "left", fontSize: 22, fontWeight: 600 }}>
          {nomesDosTimes.FORA}
        </span>
      </div>

      <div style={{ border: `1px solid ${TEMA.borda}`, borderRadius: 10, background: TEMA.painel }}>
        <Linha casa={posse("CASA")} titulo="Posse de bola" fora={posse("FORA")} />
        <Linha
          casa={estatisticas.CASA.finalizacoes}
          titulo="Finalizações"
          fora={estatisticas.FORA.finalizacoes}
        />
        <Linha
          casa={estatisticas.CASA.finalizacoesNoAlvo}
          titulo="No alvo"
          fora={estatisticas.FORA.finalizacoesNoAlvo}
        />
        <Linha
          casa={estatisticas.CASA.escanteios}
          titulo="Escanteios"
          fora={estatisticas.FORA.escanteios}
        />
        <Linha casa={estatisticas.CASA.faltas} titulo="Faltas" fora={estatisticas.FORA.faltas} />
        <Linha
          casa={cartoes("CASA", "CARTAO_AMARELO")}
          titulo="Amarelos"
          fora={cartoes("FORA", "CARTAO_AMARELO")}
        />
        <Linha
          casa={cartoes("CASA", "CARTAO_VERMELHO")}
          titulo="Vermelhos"
          fora={cartoes("FORA", "CARTAO_VERMELHO")}
        />
      </div>

      <button type="button" onClick={onVoltar} style={estiloBotaoSecundario}>
        ← Voltar à tela principal
      </button>
    </div>
  );
}
