import type { CalendarioTemporada } from "./calendario-temporada";
import { adicionarDias, compararDatas, diaDaSemana } from "./datas";

/**
 * Calendário configurável por competição (task 7.4): cada competição define
 * sua janela de datas, dia da semana e intervalo entre rodadas — temporadas
 * europeias cruzando dois anos, ligas de sábado, pausas por competições
 * internacionais (datas excluídas) — sem depender do calendário anual fixo
 * de `criarCalendarioDaTemporada` (que segue para as ligas atuais).
 */
export interface ConfiguracaoDeCalendario {
  /** Início da janela da temporada (AAAA-MM-DD). */
  inicio: string;
  /** Fim da janela da temporada (AAAA-MM-DD); pode ser no ano seguinte. */
  fim: string;
  /** Dia da semana das rodadas: 0 = domingo … 6 = sábado. */
  diaDaSemana?: number;
  /** Dias entre rodadas (padrão 7). */
  intervaloDias?: number;
  /** Datas em que não há rodada (pausa de Copa do Mundo, feriados...): a rodada desliza para a próxima data válida. */
  datasExcluidas?: readonly string[];
  /** Janelas de transferência próprias; vazio quando não informado. */
  janelas?: CalendarioTemporada["janelas"];
}

/** Primeira data ≥ `aPartirDe` que cai no dia da semana pedido. */
export function primeiroDiaDaSemanaApos(aPartirDe: string, diaDaSemanaDesejado: number): string {
  if (
    !Number.isInteger(diaDaSemanaDesejado) ||
    diaDaSemanaDesejado < 0 ||
    diaDaSemanaDesejado > 6
  ) {
    throw new Error("O dia da semana deve ser um inteiro de 0 (domingo) a 6 (sábado).");
  }
  const diferenca = (diaDaSemanaDesejado - diaDaSemana(aPartirDe) + 7) % 7;
  return adicionarDias(aPartirDe, diferenca);
}

/**
 * Datas das rodadas dentro da janela configurada: a primeira no dia da
 * semana pedido a partir do início, as seguintes a cada `intervaloDias`,
 * deslizando para a próxima data válida quando cai numa data excluída.
 * Lança erro se a última rodada estourar o fim da janela.
 */
export function gerarDatasDeRodada(
  quantidadeDeRodadas: number,
  config: ConfiguracaoDeCalendario,
): string[] {
  if (!Number.isInteger(quantidadeDeRodadas) || quantidadeDeRodadas < 1) {
    throw new Error("O calendário precisa de pelo menos uma rodada.");
  }
  const intervalo = config.intervaloDias ?? 7;
  if (!Number.isInteger(intervalo) || intervalo < 1) {
    throw new Error("O intervalo entre rodadas precisa ser um inteiro ≥ 1 dia.");
  }
  if (compararDatas(config.fim, config.inicio) < 0) {
    throw new Error("O fim da temporada não pode ser antes do início.");
  }

  const excluidas = new Set(config.datasExcluidas ?? []);
  const datas: string[] = [];
  let atual = primeiroDiaDaSemanaApos(config.inicio, config.diaDaSemana ?? 0);
  while (datas.length < quantidadeDeRodadas) {
    if (excluidas.has(atual)) {
      atual = adicionarDias(atual, intervalo);
      continue;
    }
    datas.push(atual);
    atual = adicionarDias(atual, intervalo);
  }

  const ultima = datas[datas.length - 1]!;
  if (compararDatas(ultima, config.fim) > 0) {
    throw new Error(
      `${quantidadeDeRodadas} rodadas não cabem entre ${config.inicio} e ${config.fim} (última em ${ultima}).`,
    );
  }
  return datas;
}

/** Calendário completo (mesmo formato do atual) a partir da configuração. */
export function criarCalendarioConfiguravel(
  quantidadeDeRodadas: number,
  config: ConfiguracaoDeCalendario,
): CalendarioTemporada {
  return {
    ano: Number(config.inicio.slice(0, 4)),
    inicio: config.inicio,
    fim: config.fim,
    datasDasRodadas: gerarDatasDeRodada(quantidadeDeRodadas, config),
    janelas: config.janelas ?? [],
  };
}

export interface EventoDeCompeticao {
  data: string;
  competicaoId: string;
  etapaId: string;
  rodada: number;
}

/** Funde os eventos de várias competições num calendário único ordenado (data, competição, etapa, rodada). */
export function mesclarEventos(
  calendarios: readonly (readonly EventoDeCompeticao[])[],
): EventoDeCompeticao[] {
  return calendarios
    .flatMap((eventos) => [...eventos])
    .sort(
      (a, b) =>
        compararDatas(a.data, b.data) ||
        a.competicaoId.localeCompare(b.competicaoId) ||
        a.etapaId.localeCompare(b.etapaId) ||
        a.rodada - b.rodada,
    );
}

/** Próximo evento estritamente depois da data informada (ou null se o calendário acabou). */
export function proximoEventoMundial(
  eventos: readonly EventoDeCompeticao[],
  dataAtual: string,
): EventoDeCompeticao | null {
  return eventos.find((evento) => compararDatas(evento.data, dataAtual) > 0) ?? null;
}

export interface PartidaParaConflito {
  data: string;
  mandanteId: number;
  visitanteId: number;
}

export interface ConflitoDeData {
  data: string;
  clubeId: number;
  quantidadeDePartidas: number;
}

/**
 * Clubes com mais de uma partida na mesma data (conflito entre competições
 * simultâneas) — a orquestração usa isto para avisar/impedir o avanço com
 * pendência incompatível, em vez de deixar o clube jogar duas vezes no dia.
 */
export function conflitosDeData(partidas: readonly PartidaParaConflito[]): ConflitoDeData[] {
  const contagem = new Map<string, ConflitoDeData>();
  for (const partida of partidas) {
    for (const clubeId of [partida.mandanteId, partida.visitanteId]) {
      const chave = `${partida.data}|${clubeId}`;
      const atual = contagem.get(chave) ?? {
        data: partida.data,
        clubeId,
        quantidadeDePartidas: 0,
      };
      atual.quantidadeDePartidas += 1;
      contagem.set(chave, atual);
    }
  }
  return [...contagem.values()]
    .filter((item) => item.quantidadeDePartidas > 1)
    .sort((a, b) => compararDatas(a.data, b.data) || a.clubeId - b.clubeId);
}
