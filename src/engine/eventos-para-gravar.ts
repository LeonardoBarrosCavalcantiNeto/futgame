import type { EventoGravado, ResultadoParaGravar } from "../core/modelos/resultado-partida";
import type { EventoPartida, ResultadoPartida } from "./tipos-partida";

/**
 * Fica só com gols (e a assistência deles), cartões, substituições e lesões,
 * trocando CASA/FORA pelo id do clube. A assistência vira linha própria
 * `ASSISTENCIA` no mesmo minuto/clube do gol (9.23).
 */
export function eventosParaGravar(
  eventos: readonly EventoPartida[],
  mandanteId: number,
  visitanteId: number,
): EventoGravado[] {
  const gravados: EventoGravado[] = [];
  for (const evento of eventos) {
    if (
      evento.tipo !== "GOL" &&
      evento.tipo !== "CARTAO_AMARELO" &&
      evento.tipo !== "CARTAO_VERMELHO" &&
      evento.tipo !== "SUBSTITUICAO" &&
      evento.tipo !== "LESAO"
    ) {
      continue;
    }
    const gravado: EventoGravado = {
      minuto: evento.minuto,
      tipo: evento.tipo,
      jogadorId: evento.jogadorId,
      clubeId: evento.time === "CASA" ? mandanteId : visitanteId,
    };
    if (evento.tipo === "LESAO") {
      gravado.gravidadeLesao = evento.gravidadeLesao;
      gravado.diasLesao = evento.diasLesao;
    }
    gravados.push(gravado);
    if (evento.tipo === "GOL" && evento.assistId !== undefined) {
      gravados.push({
        minuto: evento.minuto,
        tipo: "ASSISTENCIA",
        jogadorId: evento.assistId,
        clubeId: gravado.clubeId,
      });
    }
  }
  return gravados;
}

export function resultadoParaGravar(
  resultado: Pick<ResultadoPartida, "placar" | "eventos">,
  mandanteId: number,
  visitanteId: number,
  seed: number,
): ResultadoParaGravar {
  return {
    golsMandante: resultado.placar.casa,
    golsVisitante: resultado.placar.fora,
    seed,
    eventos: eventosParaGravar(resultado.eventos, mandanteId, visitanteId),
  };
}
