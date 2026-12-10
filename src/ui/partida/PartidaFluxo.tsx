import { useState } from "react";
import type { Cena } from "../../engine/cena";
import type { EventoPartida, Lado, ResultadoPartida } from "../../engine/tipos-partida";
import type { EstiloJogador } from "../campo/PartidaCampo";
import { PartidaTela } from "./PartidaTela";
import { ResultadoTela } from "./ResultadoTela";

interface PartidaFluxoProps {
  cena: Cena;
  eventos: readonly EventoPartida[];
  estilos: ReadonlyMap<number, EstiloJogador>;
  nomes: ReadonlyMap<number, string>;
  nomesDosTimes: Record<Lado, string>;
  resultado: ResultadoPartida;
  onVoltar: () => void;
  /**
   * Chamado uma única vez quando a partida termina, antes de mostrar o resultado
   * (no app, grava o resultado no banco). Se lançar erro, o resultado não abre
   * e o jogador pode tentar de novo em "Ver resultado".
   */
  onTerminar?: () => Promise<void>;
}

/** Mostra a partida e, quando o jogador pedir, a tela de resultado. */
export function PartidaFluxo({ resultado, onVoltar, onTerminar, ...partida }: PartidaFluxoProps) {
  const [verResultado, setVerResultado] = useState(false);
  const [erroAoTerminar, setErroAoTerminar] = useState<string | null>(null);
  const [terminou, setTerminou] = useState(false);

  async function aoTerminar() {
    if (onTerminar && !terminou) {
      try {
        await onTerminar();
        setTerminou(true);
        setErroAoTerminar(null);
      } catch (e) {
        setErroAoTerminar(e instanceof Error ? e.message : String(e));
        return;
      }
    }
    setVerResultado(true);
  }

  if (verResultado) {
    return (
      <ResultadoTela
        resultado={resultado}
        nomesDosTimes={partida.nomesDosTimes}
        onVoltar={onVoltar}
      />
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        flex: 1,
        minHeight: 0,
        height: "100%",
      }}
    >
      {erroAoTerminar && (
        <p style={{ color: "#f87171", margin: 0 }}>
          Erro ao gravar a partida: {erroAoTerminar} Clique em "Ver resultado" para tentar de novo.
        </p>
      )}
      <PartidaTela
        {...partida}
        onFim={() => {
          void aoTerminar();
        }}
      />
    </div>
  );
}
