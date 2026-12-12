import { ehGoleiro } from "../core/modelos/jogador";
import type { Escalacao } from "./tipos-partida";

/** Máximo de substituições por time (3 por lado, 6 no jogo todo). */
export const MAXIMO_POR_TIME = 3;

export interface Substituicao {
  /** Id do jogador que sai (precisa estar em campo). */
  saiuId: number;
  /** Id do jogador que entra (precisa estar entre os reservas). */
  entrouId: number;
}

/**
 * Valida as substituições do intervalo de um time contra a escalação atual:
 * no máximo `MAXIMO_POR_TIME`, quem sai em campo, quem entra entre os reservas,
 * ninguém duas vezes, expulso não sai nem entra, e goleiro só por goleiro
 * (a vaga do goleiro exige um GOL, como nas escalações).
 */
export function validarSubstituicoes(
  escalacao: Escalacao,
  substituicoes: readonly Substituicao[],
  expulsos: ReadonlySet<number> = new Set(),
): void {
  if (!Array.isArray(substituicoes)) {
    throw new Error("As substituições precisam ser uma lista.");
  }
  if (substituicoesExcedemLimite(substituicoes)) {
    throw new Error(`No máximo ${MAXIMO_POR_TIME} substituições por time foram permitidas.`);
  }

  const emCampo = new Map(escalacao.titulares.map((jogador) => [jogador.id, jogador] as const));
  const noBanco = new Map(escalacao.reservas.map((jogador) => [jogador.id, jogador] as const));

  const saidas = new Set<number>();
  const entradas = new Set<number>();

  for (const substituicao of substituicoes) {
    if (saidas.has(substituicao.saiuId)) {
      throw new Error(`O jogador ${substituicao.saiuId} sairia duas vezes.`);
    }
    if (entradas.has(substituicao.entrouId)) {
      throw new Error(`O jogador ${substituicao.entrouId} entraria duas vezes.`);
    }
    saidas.add(substituicao.saiuId);
    entradas.add(substituicao.entrouId);

    const quemSai = emCampo.get(substituicao.saiuId);
    if (!quemSai) {
      throw new Error(`O jogador ${substituicao.saiuId} não está em campo.`);
    }
    if (expulsos.has(quemSai.id)) {
      throw new Error(`O jogador ${quemSai.nome} foi expulso e não pode ser substituído.`);
    }

    const quemEntra = noBanco.get(substituicao.entrouId);
    if (!quemEntra) {
      throw new Error(`O jogador ${substituicao.entrouId} não está entre os reservas.`);
    }
    if (expulsos.has(quemEntra.id)) {
      throw new Error(`O jogador ${quemEntra.nome} foi expulso e não pode entrar.`);
    }

    if (ehGoleiro(quemSai) !== ehGoleiro(quemEntra)) {
      throw new Error(
        `Substituição inválida: ${quemSai.nome} (${quemSai.posicao}) por ${quemEntra.nome} (${quemEntra.posicao}). Goleiro só sai por goleiro.`,
      );
    }
  }
}

function substituicoesExcedemLimite(substituicoes: readonly Substituicao[]): boolean {
  return substituicoes.length > MAXIMO_POR_TIME;
}

/**
 * Aplica as substituições (já validadas) devolvendo uma escalação nova, sem mutar
 * a original: quem entra ocupa a vaga de quem sai; quem sai vai para o banco no
 * lugar de quem entrou. Lança erro se a validação falhar.
 */
export function aplicarSubstituicoes(
  escalacao: Escalacao,
  substituicoes: readonly Substituicao[],
  expulsos: ReadonlySet<number> = new Set(),
): Escalacao {
  validarSubstituicoes(escalacao, substituicoes, expulsos);

  const titulares = [...escalacao.titulares];
  const reservas = [...escalacao.reservas];
  const porId = new Map(
    [...escalacao.titulares, ...escalacao.reservas].map(
      (jogador) => [jogador.id, jogador] as const,
    ),
  );

  for (const substituicao of substituicoes) {
    const indiceTitular = titulares.findIndex((jogador) => jogador.id === substituicao.saiuId);
    const indiceReserva = reservas.findIndex((jogador) => jogador.id === substituicao.entrouId);
    const quemSai = porId.get(substituicao.saiuId);
    const quemEntra = porId.get(substituicao.entrouId);
    if (indiceTitular < 0 || indiceReserva < 0 || !quemSai || !quemEntra) {
      throw new Error("Substituição inválida ao aplicar.");
    }
    titulares[indiceTitular] = quemEntra;
    reservas[indiceReserva] = quemSai;
  }

  return { ...escalacao, titulares, reservas };
}
