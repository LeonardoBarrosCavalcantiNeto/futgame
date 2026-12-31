import type { Rodada } from "../competicoes/round-robin";
import type { NovaPartida } from "../modelos/partida";
import {
  adicionarDias,
  compararDatas,
  diaDaSemana,
  montarData,
  primeiroDiaDaSemanaDoMes,
} from "./datas";

export type TipoEventoCalendario = "JANELA_ABRE" | "JANELA_FECHA" | "RODADA" | "FIM_TEMPORADA";

/**
 * Modelo de temporada (9.47/9.48), declarado por país no pack: `ano-civil`
 * (1/jan–31/dez, padrão histórico) ou `europeia` (1/ago do ano A a 31/mai de
 * A+1, com a temporada chaveada pelo ano de início). Ausente = `ano-civil`.
 */
export type ModeloDeCalendario = "ano-civil" | "europeia";

/** Ano da chave da temporada em curso numa data, conforme o modelo (9.48). */
export function anoDaTemporadaEm(data: string, modelo?: ModeloDeCalendario | null): number {
  diaDaSemana(data); // valida formato e existência da data
  const ano = Number(data.slice(0, 4));
  const mes = Number(data.slice(5, 7));
  return modelo === "europeia" && mes < 8 ? ano - 1 : ano;
}

export interface EventoCalendario {
  data: string;
  tipo: TipoEventoCalendario;
  /** Só nos eventos do tipo RODADA. */
  rodada?: number;
}

export interface JanelaTransferencias {
  inicio: string;
  fim: string;
}

export interface CalendarioTemporada {
  ano: number;
  inicio: string;
  fim: string;
  datasDasRodadas: readonly string[];
  janelas: readonly JanelaTransferencias[];
}

export const DOMINGO = 0;
const MES_DA_PRIMEIRA_RODADA = 4;
const DIAS_ENTRE_RODADAS = 7;

export const SABADO = 6;

/** Padrões por tipo (9.41): liga de abril aos domingos; estadual de fevereiro às quartas. */
export interface OpcoesDoCalendario {
  /** Mês (1–12) da primeira rodada. */
  mesDaPrimeiraRodada?: number;
  /** Dia da semana (0 = domingo, 3 = quarta). */
  diaDaSemana?: number;
  /** Modelo da temporada (9.48); ausente = `ano-civil`. Mês/dia explícitos vencem o padrão do modelo. */
  modelo?: ModeloDeCalendario;
  /**
   * Rodadas extras no meio de semana (9.60, ex.: Championship de 46 rodadas):
   * N rodadas saem do ritmo semanal e caem na quarta-feira anterior a sábado
   * de referência espaçados pela temporada — as demais seguem semanais.
   */
  rodadasNoMeioDaSemana?: number;
}

const ORDEM_DO_TIPO: Record<TipoEventoCalendario, number> = {
  JANELA_ABRE: 0,
  JANELA_FECHA: 1,
  RODADA: 2,
  FIM_TEMPORADA: 3,
};

/**
 * Calendário de uma temporada de liga: rodadas aos domingos, a cada 7 dias, a partir do primeiro
 * domingo de abril, todos os jogos da rodada no mesmo dia. Janelas de transferência: 1/jan a 31/mar
 * e 1/jul a 31/ago. A temporada vai de 1/jan a 31/dez. Com `modelo: "europeia"` (9.48): segundo
 * sábado de agosto, janelas jul–ago e jan–mar do ano seguinte, temporada de 1/ago a 31/mai.
 */
export function criarCalendarioDaTemporada(
  ano: number,
  quantidadeDeRodadas: number,
  opcoes?: OpcoesDoCalendario,
): CalendarioTemporada {
  if (!Number.isInteger(quantidadeDeRodadas) || quantidadeDeRodadas < 1) {
    throw new Error("A temporada precisa de pelo menos uma rodada.");
  }

  const europeia = opcoes?.modelo === "europeia";
  let primeira = primeiroDiaDaSemanaDoMes(
    ano,
    opcoes?.mesDaPrimeiraRodada ?? (europeia ? 8 : MES_DA_PRIMEIRA_RODADA),
    opcoes?.diaDaSemana ?? (europeia ? SABADO : DOMINGO),
  );
  // Europeia sem ajuste explícito: SEGUNDO sábado de agosto (9.47).
  if (europeia && opcoes?.mesDaPrimeiraRodada === undefined && opcoes?.diaDaSemana === undefined) {
    primeira = adicionarDias(primeira, DIAS_ENTRE_RODADAS);
  }
  const extras = opcoes?.rodadasNoMeioDaSemana ?? 0;
  if (
    !Number.isInteger(extras) ||
    extras < 0 ||
    (extras > 0 && (extras >= quantidadeDeRodadas || quantidadeDeRodadas - extras < 2))
  ) {
    throw new Error(`Quantidade inválida de rodadas no meio de semana: ${extras}.`);
  }
  const base = Array.from({ length: quantidadeDeRodadas - extras }, (_, indice) =>
    adicionarDias(primeira, indice * DIAS_ENTRE_RODADAS),
  );
  const datasDasRodadas = [...base];
  for (let i = 0; i < extras; i++) {
    // Alvo espaçado uniformemente pela fase regular (nunca a 1ª rodada).
    const alvo = Math.floor(((i + 1) * base.length) / (extras + 1));
    const dataAlvo = base[alvo]!;
    const recuo = (diaDaSemana(dataAlvo) - 3 + 7) % 7 || 7;
    const dataExtra = adicionarDias(dataAlvo, -recuo);
    if (compararDatas(dataExtra, base[alvo - 1]!) <= 0 || compararDatas(dataExtra, dataAlvo) >= 0) {
      throw new Error("Rodadas no meio de semana não cabem entre as rodadas semanais.");
    }
    datasDasRodadas.push(dataExtra);
  }
  datasDasRodadas.sort(compararDatas);

  const fim = europeia ? montarData(ano + 1, 5, 31) : montarData(ano, 12, 31);
  const ultima = datasDasRodadas[datasDasRodadas.length - 1] ?? primeira;
  if (compararDatas(ultima, fim) >= 0) {
    throw new Error(`${quantidadeDeRodadas} rodadas não cabem na temporada de ${ano}.`);
  }

  return {
    ano,
    inicio: europeia ? montarData(ano, 8, 1) : montarData(ano, 1, 1),
    fim,
    datasDasRodadas,
    janelas: europeia
      ? [
          { inicio: montarData(ano, 7, 1), fim: montarData(ano, 8, 31) },
          { inicio: montarData(ano + 1, 1, 1), fim: montarData(ano + 1, 3, 31) },
        ]
      : [
          { inicio: montarData(ano, 1, 1), fim: montarData(ano, 3, 31) },
          { inicio: montarData(ano, 7, 1), fim: montarData(ano, 8, 31) },
        ],
  };
}

export function janelaDeTransferenciasAberta(
  calendario: CalendarioTemporada,
  data: string,
): boolean {
  return calendario.janelas.some(
    (janela) => compararDatas(data, janela.inicio) >= 0 && compararDatas(data, janela.fim) <= 0,
  );
}

/** Data da rodada (numeradas a partir de 1). */
export function dataDaRodada(calendario: CalendarioTemporada, rodada: number): string {
  const data = Number.isInteger(rodada) ? calendario.datasDasRodadas[rodada - 1] : undefined;
  if (data === undefined) throw new Error(`A rodada ${rodada} não existe nesta temporada.`);
  return data;
}

/** Todos os eventos da temporada em ordem de data (no mesmo dia: janela abre, janela fecha, rodada, fim). */
export function eventosDoCalendario(calendario: CalendarioTemporada): EventoCalendario[] {
  const eventos: EventoCalendario[] = [];
  for (const janela of calendario.janelas) {
    eventos.push({ data: janela.inicio, tipo: "JANELA_ABRE" });
    eventos.push({ data: janela.fim, tipo: "JANELA_FECHA" });
  }
  calendario.datasDasRodadas.forEach((data, indice) => {
    eventos.push({ data, tipo: "RODADA", rodada: indice + 1 });
  });
  eventos.push({ data: calendario.fim, tipo: "FIM_TEMPORADA" });

  return eventos.sort(
    (a, b) => compararDatas(a.data, b.data) || ORDEM_DO_TIPO[a.tipo] - ORDEM_DO_TIPO[b.tipo],
  );
}

/** Primeiro evento com data depois da data informada, ou null se não há mais nenhum. */
export function proximoEvento(
  calendario: CalendarioTemporada,
  dataAtual: string,
): EventoCalendario | null {
  return (
    eventosDoCalendario(calendario).find((evento) => compararDatas(evento.data, dataAtual) > 0) ??
    null
  );
}

/** Transforma as rodadas do round-robin nas partidas a agendar, cada rodada na data do calendário. */
export function montarPartidasDaTemporada(
  rodadas: readonly Rodada[],
  calendario: CalendarioTemporada,
): NovaPartida[] {
  if (rodadas.length !== calendario.datasDasRodadas.length) {
    throw new Error(
      `A tabela tem ${rodadas.length} rodadas, mas o calendário tem ${calendario.datasDasRodadas.length} datas.`,
    );
  }
  return rodadas.flatMap((rodada, indice) =>
    rodada.map((confronto) => ({
      rodada: indice + 1,
      data: dataDaRodada(calendario, indice + 1),
      mandanteId: confronto.casa,
      visitanteId: confronto.fora,
    })),
  );
}
