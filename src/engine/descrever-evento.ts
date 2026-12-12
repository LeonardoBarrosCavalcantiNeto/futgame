import type { Escalacao, EventoPartida, Lado, TipoEvento } from "./tipos-partida";

export type NomesDosJogadores = ReadonlyMap<number, string>;

const JOGADOR_DESCONHECIDO = "um jogador";

/** Mapa id → nome de todos os jogadores das duas escalações (titulares e reservas). */
export function nomesDosJogadores(escalacoes: Record<Lado, Escalacao>): Map<number, string> {
  const nomes = new Map<number, string>();
  for (const lado of ["CASA", "FORA"] as const) {
    const { titulares, reservas } = escalacoes[lado];
    for (const jogador of [...titulares, ...reservas]) {
      nomes.set(jogador.id, jogador.nome);
    }
  }
  return nomes;
}

const DESCRICAO: Record<TipoEvento, (jogador: string, time: string) => string> = {
  GOL: (jogador) => `Gol de ${jogador}`,
  DEFESA_GOLEIRO: (jogador) => `Defesa de ${jogador}`,
  CHUTE_PARA_FORA: (jogador) => `Chute para fora de ${jogador}`,
  ESCANTEIO: (_jogador, time) => `Escanteio para ${time}`,
  FALTA: (jogador) => `Falta de ${jogador}`,
  CARTAO_AMARELO: (jogador) => `Cartão amarelo para ${jogador}`,
  CARTAO_VERMELHO: (jogador) => `Cartão vermelho para ${jogador}`,
  SUBSTITUICAO: (jogador) => `Entra ${jogador}`,
  LESAO: (jogador) => `Lesão de ${jogador}`,
};

/** Texto do evento para o feed, com o minuto corrido (1' a 90'). */
export function descreverEvento(
  evento: EventoPartida,
  nomes: NomesDosJogadores,
  nomesDosTimes: Record<Lado, string>,
): string {
  const jogador =
    evento.jogadorId === null
      ? JOGADOR_DESCONHECIDO
      : (nomes.get(evento.jogadorId) ?? JOGADOR_DESCONHECIDO);
  return `${evento.minuto + 1}' ${DESCRICAO[evento.tipo](jogador, nomesDosTimes[evento.time])}`;
}
