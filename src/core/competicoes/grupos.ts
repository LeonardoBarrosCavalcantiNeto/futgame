import { Aleatorio } from "../aleatorio";
import { embaralhar } from "../embaralhar";
import {
  calcularClassificacao,
  type LinhaClassificacao,
  type ResultadoJogo,
} from "./classificacao";
import { gerarRodadas, type Rodada } from "./round-robin";

/**
 * Mecanismo de grupos (task 7.3): sorteio determinístico dos grupos e
 * rodadas sincronizadas entre eles, reutilizando o round-robin por grupo.
 * A classificação de cada grupo é a tabela comum (`calcularClassificacao`)
 * restrita aos confrontos do grupo.
 */
export function sortearGrupos(
  clubes: readonly number[],
  quantidadeGrupos: number,
  seed: number,
): number[][] {
  if (new Set(clubes).size !== clubes.length) {
    throw new Error("O sorteio de grupos não aceita clubes repetidos.");
  }
  if (!Number.isInteger(quantidadeGrupos) || quantidadeGrupos < 1) {
    throw new Error(
      `A quantidade de grupos precisa ser um inteiro ≥ 1 (recebeu ${quantidadeGrupos}).`,
    );
  }
  if (quantidadeGrupos > clubes.length) {
    throw new Error("Há mais grupos do que clubes para sortear.");
  }

  const ordem = embaralhar(clubes, new Aleatorio(seed));
  const grupos: number[][] = Array.from({ length: quantidadeGrupos }, () => []);
  ordem.forEach((clube, indice) => {
    // Distribuição serpente (pote 1 no grupo 1, pote 2 no último...) para
    // tamanhos iguais ou diferindo em no máximo um clube por grupo.
    const ciclo = Math.floor(indice / quantidadeGrupos);
    const posicao = indice % quantidadeGrupos;
    const grupo = ciclo % 2 === 0 ? posicao : quantidadeGrupos - 1 - posicao;
    grupos[grupo]?.push(clube);
  });
  return grupos;
}

/**
 * Rodadas de uma fase de grupos: cada grupo joga suas rodadas de round-robin
 * (`turnos` por grupo), sincronizadas pela rodada global — a rodada global r
 * reúne a rodada r de todos os grupos, como num calendário real de grupos.
 */
export function gerarRodadasDeGrupos(
  grupos: readonly (readonly number[])[],
  turnos: number,
): Rodada[] {
  const rodadasPorGrupo = grupos.map((grupo) => gerarRodadas(grupo, turnos));
  const total = Math.max(0, ...rodadasPorGrupo.map((rodadas) => rodadas.length));
  const globais: Rodada[] = [];
  for (let r = 0; r < total; r++) {
    globais.push(rodadasPorGrupo.flatMap((rodadas) => rodadas[r] ?? []));
  }
  return globais;
}

/** Classificação de um grupo: só contam os jogos entre clubes do grupo. */
export function classificacaoDoGrupo(
  clubesDoGrupo: readonly number[],
  jogos: readonly ResultadoJogo[],
): LinhaClassificacao[] {
  const doGrupo = new Set(clubesDoGrupo);
  return calcularClassificacao(
    clubesDoGrupo,
    jogos.filter((jogo) => doGrupo.has(jogo.casa) && doGrupo.has(jogo.fora)),
  );
}

/** Clubes classificados de uma tabela de grupo (primeiros `quantidade`). */
export function classificadosDoGrupo(
  classificacao: readonly LinhaClassificacao[],
  quantidade: number,
): LinhaClassificacao[] {
  return classificacao.filter((linha) => linha.posicao <= quantidade);
}

/**
 * Melhores colocados entre grupos numa mesma posição (melhores terceiros,
 * segundos...): ordena pela mesma régua da tabela (pontos, vitórias, saldo,
 * gols pró) e desempata pelo menor id, de forma estável e determinística.
 */
export function melhoresColocadosPorPosicao(
  tabelasDosGrupos: readonly (readonly LinhaClassificacao[])[],
  posicao: number,
  quantidade: number,
): LinhaClassificacao[] {
  const candidatos = tabelasDosGrupos
    .map((tabela) => tabela.find((linha) => linha.posicao === posicao))
    .filter((linha): linha is LinhaClassificacao => linha !== undefined);
  return candidatos
    .sort(
      (a, b) =>
        b.pontos - a.pontos ||
        b.vitorias - a.vitorias ||
        b.saldo - a.saldo ||
        b.golsPro - a.golsPro ||
        a.clubeId - b.clubeId,
    )
    .slice(0, quantidade);
}
