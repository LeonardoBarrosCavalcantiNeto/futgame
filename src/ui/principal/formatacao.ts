import type {
  EventoCalendario,
  ModeloDeCalendario,
} from "../../core/calendario/calendario-temporada";

/** Rótulo da temporada (9.50): europeia vira "2027-28"; civil, o ano seco. */
export function rotuloDaTemporada(ano: number, modelo?: ModeloDeCalendario | null): string {
  return modelo === "europeia" ? `${ano}-${String(ano + 1).slice(2)}` : `${ano}`;
}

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
