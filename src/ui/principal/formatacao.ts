import type { EventoCalendario } from "../../core/calendario/calendario-temporada";

/** "2027-04-04" -> "04/04/2027" (sem Date, para não depender de fuso). */
export function formatarData(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return dia && mes && ano ? `${dia}/${mes}/${ano}` : data;
}

export function descreverEvento(evento: EventoCalendario): string {
  switch (evento.tipo) {
    case "JANELA_ABRE":
      return "A janela de transferências abre";
    case "JANELA_FECHA":
      return "A janela de transferências fecha";
    case "RODADA":
      return `Rodada ${evento.rodada ?? "?"}`;
    case "FIM_TEMPORADA":
      return "Fim da temporada";
  }
}
