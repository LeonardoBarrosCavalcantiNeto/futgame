import { datasDaCopa, type FaseDaCopa } from "../core/copa/chaveamento";
import { adicionarDias } from "../core/calendario/datas";
import { quantidadeDeRodadas } from "../core/competicoes/eliminatorias";
import type { ConfiguracaoDeCopa } from "./servico-copa-generica";

/**
 * Configuração da Copa do Brasil no sistema genérico (task 7.6/7.8):
 * 40 participantes (Série A + Série B) entram por mérito — a Série A como
 * primeiras sementes, recebendo byes até a chave fechar em potência de
 * dois (a matemática fecha: 40 → chave de 64 com 24 byes → 32 clubes na
 * rodada decisiva). Fases: preliminar em jogo único, da rodada de 32 em
 * diante ida e volta, final única em campo neutro — lidas das datas reais
 * de `datasDaCopa`, sem inventar formato novo.
 */
export interface DadosDaCopaGenerica {
  config: ConfiguracaoDeCopa;
  participantesOrdenados: number[];
  totalDeFases: number;
}

/**
 * Ordem de mérito para a entrada escalonada: clubes da Série A primeiro
 * (na ordem dada), depois os da Série B. Com menos ligas, usa o que houver.
 */
export function ordemDeEntradaDaCopa(clubesPorNivel: readonly (readonly number[])[]): number[] {
  return clubesPorNivel.flatMap((clubes) => [...clubes]);
}

/**
 * Configuração completa da Copa para um ano, dado o número de participantes.
 *
 * Datas: as fases são ancoradas nas datas reais (`datasDaCopa`) pela fase
 * equivalente contada do fim da chave (a rodada de 32 corresponde às
 * "oitavas" reais quando há 6 fases, e assim por diante). Fases anteriores
 * à primeira âncora recuam semanalmente a partir dela — quartas-feiras, o
 * dia de jogo da copa — de modo que a ordem das datas é sempre crescente e
 * o avanço nunca tenta jogar uma fase antes das anteriores existirem.
 */
export function configuracaoDaCopaDoAno(
  ano: number,
  totalParticipantes: number,
): ConfiguracaoDeCopa {
  const totalDeFases = quantidadeDeRodadas(totalParticipantes);
  return {
    // Preliminar/de entrada em jogo único; rodadas seguintes ida e volta; final única.
    formatosPorFase: Array.from({ length: totalDeFases }, (_, indice) =>
      indice === 0 || indice === totalDeFases - 1 ? "jogo-unico" : "ida-volta",
    ) as ConfiguracaoDeCopa["formatosPorFase"],
    campoNeutroNaFinal: true,
    datasPorFase: datasPorFaseParaTotal(ano, totalDeFases),
  };
}

/** Datas por fase ancoradas nas datas reais da copa, contadas do fim da chave. */
function datasPorFaseParaTotal(ano: number, totalDeFases: number): string[][] {
  const datas = datasDaCopa(ano);

  // Âncoras reais por distância até a final (0 = final, 1 = semis, ...).
  const ancorasReais: FaseDaCopa[] = ["final", "semis", "quartas", "oitavas", "primeira"];
  const datasPorFase: string[][] = Array.from({ length: totalDeFases }, () => []);

  for (let fase = 0; fase < totalDeFases; fase++) {
    const distanciaAteFinal = totalDeFases - 1 - fase;
    const faseReal = ancorasReais[distanciaAteFinal];
    if (faseReal) {
      datasPorFase[fase] = [...datas[faseReal]];
    }
  }
  // Fases sem âncora real (chave maior que 5 fases): recuam de 7 em 7 dias a
  // partir da primeira fase com âncora, por perna.
  const primeiraComAncora = datasPorFase.findIndex((d) => d.length > 0);
  if (primeiraComAncora > 0) {
    const base = datasPorFase[primeiraComAncora]!;
    for (let fase = primeiraComAncora - 1; fase >= 0; fase--) {
      const recuoSemanas = primeiraComAncora - fase;
      datasPorFase[fase] = base.map((data) => adicionarDias(data, -7 * recuoSemanas));
    }
  }
  // Qualquer fase ainda sem datas (chave menor que o mapa) herda a anterior + 7 dias.
  for (let fase = 1; fase < totalDeFases; fase++) {
    if (datasPorFase[fase]!.length === 0) {
      datasPorFase[fase] = datasPorFase[fase - 1]!.map((data) => adicionarDias(data, 7));
    }
  }
  return datasPorFase;
}

/**
 * Configuração da copa nacional declarada no pack (9.5): regra única de
 * entrada tardia — a primeira divisão só entra na chave principal (menor
 * potência de dois estritamente maior que a entrada: 20 clubes → chave de
 * 32); todas as divisões abaixo jogam preliminares em jogo único com byes
 * por mérito até restarem os sobreviventes que fecham a chave. Chave ida e
 * volta, final única em campo neutro (datas reais ancoradas do fim).
 */
export function configuracaoDaCopaNacional(
  ano: number,
  clubesDaEntrada: readonly number[],
  clubesInferiores: readonly number[],
): ConfiguracaoDeCopa {
  if (clubesDaEntrada.length < 2) {
    throw new Error("A copa nacional precisa de ao menos 2 clubes na primeira divisão.");
  }
  let tamanhoDaChave = 1;
  while (tamanhoDaChave <= clubesDaEntrada.length) tamanhoDaChave *= 2;
  const sobreviventesNecessarios = tamanhoDaChave - clubesDaEntrada.length;
  if (clubesInferiores.length > 0 && clubesInferiores.length < sobreviventesNecessarios) {
    throw new Error(
      `As divisões inferiores não produzem sobreviventes suficientes para a chave de ${tamanhoDaChave}: ` +
        `precisam de ao menos ${sobreviventesNecessarios}, há ${clubesInferiores.length}.`,
    );
  }

  const confrontosPreliminares: number[] = [];
  let noPool = clubesInferiores.length;
  while (noPool > sobreviventesNecessarios) {
    const confrontos = Math.min(Math.floor(noPool / 2), noPool - sobreviventesNecessarios);
    confrontosPreliminares.push(confrontos);
    noPool -= confrontos;
  }

  const rodadasPrincipais = Math.log2(tamanhoDaChave);
  const totalDeFases = confrontosPreliminares.length + rodadasPrincipais;
  return {
    formatosPorFase: [
      ...Array.from({ length: confrontosPreliminares.length }, () => "jogo-unico" as const),
      ...(rodadasPrincipais === 1
        ? (["jogo-unico"] as const)
        : [
            ...Array.from({ length: rodadasPrincipais - 1 }, () => "ida-volta" as const),
            "jogo-unico" as const,
          ]),
    ],
    campoNeutroNaFinal: true,
    datasPorFase: datasPorFaseParaTotal(ano, totalDeFases),
    entradaTardia: {
      fase: confrontosPreliminares.length,
      clubes: [...clubesDaEntrada],
      confrontosPreliminares,
      sobreviventesNecessarios,
    },
  };
}
