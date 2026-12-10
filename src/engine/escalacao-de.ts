import type { EscalacaoSalva } from "../core/modelos/escalacao-salva";
import type { Jogador } from "../core/modelos/jogador";
import { FORMACOES } from "./formacoes";
import type { Escalacao } from "./tipos-partida";

/**
 * Reconstrói a `Escalacao` do motor a partir dos ids salvos e do elenco do clube.
 * Lança erro se algum id salvo não está no elenco (jogador transferido/vendido) —
 * nesse caso quem chama deve remontar a escalação automaticamente.
 */
export function escalacaoDeIds(elenco: readonly Jogador[], salva: EscalacaoSalva): Escalacao {
  const porId = new Map(elenco.map((jogador) => [jogador.id, jogador] as const));
  const resolver = (id: number): Jogador => {
    const jogador = porId.get(id);
    if (!jogador) {
      throw new Error(`Jogador ${id} da escalação salva não está no elenco do clube.`);
    }
    return jogador;
  };

  return {
    clubeId: salva.clubeId,
    formacao: salva.formacao,
    titulares: salva.titulares.map(resolver),
    reservas: salva.reservas.map(resolver),
  };
}

/**
 * Valida uma escalação editada: 11 titulares, sem repetidos, todo mundo do elenco
 * e goleiro só por goleiro (a vaga de goleiro precisa de um GOL; jogador de linha
 * não pode ocupar a vaga do goleiro).
 */
export function validarEscalacao(
  elenco: readonly Jogador[],
  formacao: Escalacao["formacao"],
  titulares: readonly Jogador[],
  reservas: readonly Jogador[] = [],
): void {
  const vagas = FORMACOES[formacao];
  if (titulares.length !== vagas.length) {
    throw new Error(
      `A escalação precisa de ${vagas.length} titulares, recebeu ${titulares.length}.`,
    );
  }

  const ids = [...titulares, ...reservas].map((jogador) => jogador.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error("Jogador repetido na escalação.");
  }

  const doElenco = new Set(elenco.map((jogador) => jogador.id));
  for (const id of ids) {
    if (!doElenco.has(id)) {
      throw new Error(`Jogador ${id} não pertence ao elenco do clube.`);
    }
  }

  titulares.forEach((jogador, indice) => {
    const vaga = vagas[indice];
    if (!vaga) return;
    const precisaGoleiro = vaga.posicao === "GOL";
    if ((jogador.posicao === "GOL") !== precisaGoleiro) {
      throw new Error(
        `Vaga ${indice + 1} (${vaga.posicao}) não pode ser ocupada por ${jogador.nome} (${jogador.posicao}).`,
      );
    }
  });
}
