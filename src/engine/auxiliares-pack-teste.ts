import type { Jogador } from "../core/modelos/jogador";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "./montar-escalacao";
import type { Escalacao } from "./tipos-partida";

type JogadorDoPack = Pack["clubes"][number]["jogadores"][number];

export function jogadorDoPack(jogador: JogadorDoPack, id: number): Jogador {
  const base = {
    id,
    nome: jogador.nome,
    dataNascimento: jogador.dataNascimento,
    nacionalidade: jogador.nacionalidade,
    pe: jogador.pe,
    potencial: jogador.potencial,
    contrato: null,
  };
  if (jogador.posicao === "GOL" && "reflexos" in jogador.atributos) {
    const { velocidadeGol, ...resto } = jogador.atributos;
    return { ...base, posicao: "GOL", atributos: { ...resto, velocidade: velocidadeGol } };
  }
  if (jogador.posicao !== "GOL" && "ritmo" in jogador.atributos) {
    return { ...base, posicao: jogador.posicao, atributos: jogador.atributos };
  }
  throw new Error(`Atributos incompatíveis com a posição de ${jogador.nome}.`);
}

/**
 * Escalação 4-3-3 de cada clube da competição. O id do clube é a posição dele no pack mais um;
 * os ids dos jogadores são únicos entre todos os clubes (clube * 100 + posição no elenco + 1).
 */
export function escalacoesDaCompeticao(pack: Pack, competicao: string): Map<number, Escalacao> {
  const escalacoes = new Map<number, Escalacao>();
  pack.clubes.forEach((clube, indice) => {
    if (clube.competicao !== competicao) return;
    const clubeId = indice + 1;
    const elenco = clube.jogadores.map((jogador, k) =>
      jogadorDoPack(jogador, clubeId * 100 + k + 1),
    );
    escalacoes.set(clubeId, montarEscalacao(elenco, "4-3-3", clubeId));
  });
  return escalacoes;
}
