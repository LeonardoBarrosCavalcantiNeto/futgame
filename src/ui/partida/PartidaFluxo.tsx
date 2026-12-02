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
}

/** Mostra a partida e, quando o jogador pedir, a tela de resultado. */
export function PartidaFluxo({ resultado, onVoltar, ...partida }: PartidaFluxoProps) {
  const [verResultado, setVerResultado] = useState(false);

  if (verResultado) {
    return (
      <ResultadoTela
        resultado={resultado}
        nomesDosTimes={partida.nomesDosTimes}
        onVoltar={onVoltar}
      />
    );
  }

  return <PartidaTela {...partida} onFim={() => setVerResultado(true)} />;
}
