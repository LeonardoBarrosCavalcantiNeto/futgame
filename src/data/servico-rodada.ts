import type { Partida } from "../core/modelos/partida";
import type { StatusTemporada } from "../core/modelos/temporada";
import { resultadoParaGravar } from "../engine/eventos-para-gravar";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { simularPartidaRapida } from "../engine/simulacao-rapida";
import { escolherMentalidadeDaCPU, forcaMediaDoElenco } from "../engine/ia-tatica";
import type { Escalacao, ResultadoPartida } from "../engine/tipos-partida";
import { lancarFinancasDaPartida } from "./servico-financas";
import type { RepositoriosDaTemporada } from "./servico-temporada";

/** Como o serviço obtém a escalação de um clube (no app vem do banco; depois, da tática do jogador). */
export type EscalacaoDoClube = (clubeId: number) => Promise<Escalacao>;

export interface ResumoDaPartida {
  partidaId: number;
  mandanteId: number;
  visitanteId: number;
  golsMandante: number;
  golsVisitante: number;
}

export interface OpcoesDaRodada {
  /** Clube cuja partida o jogador vai ver em 2D: fica de fora e continua agendada. */
  exceto?: number;
}

type ResultadoGravavel = Pick<ResultadoPartida, "placar" | "eventos">;

/** NAO_INICIADA sem resultados, EM_ANDAMENTO com resultados e ENCERRADA sem partidas pendentes. */
export async function atualizarStatusDaTemporada(
  repositorios: RepositoriosDaTemporada,
  temporadaId: number,
): Promise<StatusTemporada> {
  const { partidas, temporadas } = repositorios;
  let status: StatusTemporada;
  if ((await partidas.proximaRodadaPendente(temporadaId)) === null) {
    status = "ENCERRADA";
  } else if ((await partidas.listarResultados(temporadaId)).length > 0) {
    status = "EM_ANDAMENTO";
  } else {
    status = "NAO_INICIADA";
  }
  await temporadas.atualizarStatus(temporadaId, status);
  return status;
}

async function gravar(
  repositorios: RepositoriosDaTemporada,
  partida: Partida,
  resultado: ResultadoGravavel,
  seed: number,
): Promise<void> {
  const gravavel = resultadoParaGravar(resultado, partida.mandanteId, partida.visitanteId, seed);
  await repositorios.partidas.registrarResultado(partida.id, gravavel);
  // Finanças só depois do resultado gravado (registrarResultado é retry-safe:
  // se falhar no meio, a partida segue AGENDADA e nada aqui roda).
  await lancarFinancasDaPartida(await repositorios.obterBanco(), {
    ...partida,
    golsMandante: gravavel.golsMandante,
    golsVisitante: gravavel.golsVisitante,
    seed,
    status: "FINALIZADA",
  });
}

/** Grava o resultado de uma partida já jogada, por exemplo a que o jogador viu em 2D. */
export async function gravarResultadoDaPartida(
  repositorios: RepositoriosDaTemporada,
  partida: Partida,
  resultado: ResultadoGravavel,
  seed: number,
): Promise<void> {
  await gravar(repositorios, partida, resultado, seed);
  await atualizarStatusDaTemporada(repositorios, partida.temporadaId);
}

/**
 * Joga a próxima rodada pendente em modo rápido e grava resultados e eventos.
 * Com `exceto`, a partida desse clube fica de fora e continua agendada.
 */
export async function jogarRodada(
  repositorios: RepositoriosDaTemporada,
  escalacaoDoClube: EscalacaoDoClube,
  temporadaId: number,
  rodada: number,
  opcoes: OpcoesDaRodada = {},
): Promise<ResumoDaPartida[]> {
  const { partidas } = repositorios;

  const pendente = await partidas.proximaRodadaPendente(temporadaId);
  if (pendente !== rodada) {
    throw new Error(
      `A próxima rodada a jogar é a ${pendente ?? "nenhuma (a temporada acabou)"}, não a ${rodada}.`,
    );
  }

  const daRodada = await partidas.listarDaRodada(temporadaId, rodada);
  const jogos = daRodada.filter(
    (partida) =>
      partida.status === "AGENDADA" &&
      partida.mandanteId !== opcoes.exceto &&
      partida.visitanteId !== opcoes.exceto,
  );

  const escalacoes = new Map<number, Escalacao>();
  const obter = async (clubeId: number): Promise<Escalacao> => {
    const guardada = escalacoes.get(clubeId);
    if (guardada) return guardada;
    const nova = await escalacaoDoClube(clubeId);
    escalacoes.set(clubeId, nova);
    return nova;
  };

  const resumos: ResumoDaPartida[] = [];
  for (const partida of jogos) {
    const seed = sementeDaPartida(partida.id);
    const escalacaoCasa = await obter(partida.mandanteId);
    const escalacaoFora = await obter(partida.visitanteId);
    // IA da CPU: mentalidade pela força relativa das duas escalações montadas.
    const forcaCasa = forcaMediaDoElenco([...escalacaoCasa.titulares, ...escalacaoCasa.reservas]);
    const forcaFora = forcaMediaDoElenco([...escalacaoFora.titulares, ...escalacaoFora.reservas]);
    const resultado = simularPartidaRapida(
      escalacaoCasa,
      escalacaoFora,
      seed,
      {
        CASA: {
          mentalidade: escolherMentalidadeDaCPU(forcaCasa, forcaFora),
          linhas: "normais",
        },
        FORA: {
          mentalidade: escolherMentalidadeDaCPU(forcaFora, forcaCasa),
          linhas: "normais",
        },
      },
      true, // ajusta no intervalo pelo placar
    );
    await gravar(repositorios, partida, resultado, seed);
    resumos.push({
      partidaId: partida.id,
      mandanteId: partida.mandanteId,
      visitanteId: partida.visitanteId,
      golsMandante: resultado.placar.casa,
      golsVisitante: resultado.placar.fora,
    });
  }

  await atualizarStatusDaTemporada(repositorios, temporadaId);
  return resumos;
}
