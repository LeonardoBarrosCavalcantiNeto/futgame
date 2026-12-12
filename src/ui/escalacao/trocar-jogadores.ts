import type { Jogador } from "../../core/modelos/jogador";
import { FORMACOES } from "../../engine/formacoes";
import type { Escalacao, Formacao } from "../../engine/tipos-partida";

export type PosicaoNaEscalacao =
  { tipo: "titular"; indice: number } | { tipo: "reserva"; indice: number };

/** Troca o titular da vaga `indice` pelo reserva `indiceReserva` (os dois se invertem). */
export function trocarTitularComReserva(
  escalacao: Escalacao,
  indiceTitular: number,
  indiceReserva: number,
): Escalacao {
  const reservas = [...escalacao.reservas];
  const titulares = [...escalacao.titulares];
  const tamanhoVaga = FORMACOES[escalacao.formacao].length;
  if (indiceTitular < 0 || indiceTitular >= tamanhoVaga) {
    throw new Error(`Vaga de titular inválida: ${indiceTitular}.`);
  }
  if (indiceReserva < 0 || indiceReserva >= reservas.length) {
    throw new Error(`Reserva inválido: ${indiceReserva}.`);
  }
  const reserva = reservas[indiceReserva];
  const titular = titulares[indiceTitular];
  if (!reserva || !titular) {
    throw new Error("Troca inválida: titular ou reserva não encontrado.");
  }
  titulares[indiceTitular] = reserva;
  reservas[indiceReserva] = titular;
  return { ...escalacao, titulares, reservas };
}

function nomeDaPosicao(posicao: Jogador["posicao"]): string {
  return posicao;
}

/**
 * Monta a escalação na nova formação reaproveitando quem já está no time:
 * primeiro quem joga na posição exata da vaga (titulares atuais primeiro),
 * depois o melhor restante que não seja goleiro na vaga do goleiro (e vice-versa).
 * Quem sobra vira reserva, na ordem em que estava.
 */
export function escalacaoNaFormacao(
  elenco: readonly Jogador[],
  atual: Escalacao,
  novaFormacao: Formacao,
): Escalacao {
  const vagas = FORMACOES[novaFormacao];
  const ordemAtual = [...atual.titulares, ...atual.reservas];
  const usados = new Set<number>();
  const titulares: (Jogador | null)[] = vagas.map(() => null);

  const escolher = (predicado: (jogador: Jogador) => boolean): Jogador | undefined =>
    ordemAtual.find((jogador) => !usados.has(jogador.id) && predicado(jogador));

  vagas.forEach((vaga, indice) => {
    const achado = escolher((jogador) => jogador.posicao === vaga.posicao);
    if (achado) {
      titulares[indice] = achado;
      usados.add(achado.id);
    }
  });

  vagas.forEach((vaga, indice) => {
    if (titulares[indice]) return;
    const precisaGoleiro = vaga.posicao === "GOL";
    const achado = escolher((jogador) => (jogador.posicao === "GOL") === precisaGoleiro);
    if (!achado) {
      throw new Error(
        `Não há jogador para a vaga ${indice + 1} (${nomeDaPosicao(vaga.posicao)}) na formação ${novaFormacao}.`,
      );
    }
    titulares[indice] = achado;
    usados.add(achado.id);
  });

  const reservas = elenco.filter((jogador) => !usados.has(jogador.id));
  return {
    clubeId: atual.clubeId,
    formacao: novaFormacao,
    titulares: titulares.filter((jogador): jogador is Jogador => jogador !== null),
    reservas,
  };
}
