import type { Partida } from "../../core/modelos/partida";
import { clubeRepositorio } from "../../data/repositorios/clube-repositorio";
import { escalacaoDoClubeNoBanco } from "../../data/servico-carreira";
import { criarCena } from "../../engine/cena";
import { nomesDosJogadores } from "../../engine/descrever-evento";
import { simularPartida } from "../../engine/partida";
import { sementeDaPartida } from "../../engine/semente-da-partida";
import type { Escalacao, EventoPartida, Lado, ResultadoPartida } from "../../engine/tipos-partida";
import type { EstiloJogador } from "../campo/PartidaCampo";

export interface PartidaPronta {
  /** Partida do calendário que será jogada (e gravada ao fim). */
  partida: Partida;
  semente: number;
  cena: ReturnType<typeof criarCena>;
  eventos: EventoPartida[];
  resultado: ResultadoPartida;
  estilos: ReadonlyMap<number, EstiloJogador>;
  nomes: ReturnType<typeof nomesDosJogadores>;
  nomesDosTimes: Record<Lado, string>;
  /** Escalação inicial de cada lado (para montar as substituições do intervalo). */
  escalacoes: Record<Lado, Escalacao>;
  /** Lado do clube do treinador (quem pode substituir no intervalo). */
  ladoDoTreinador: Lado;
  /** Tática do treinador (mantida nas re-simulações do intervalo/goleiro). */
  taticaDoTreinador?: import("../../engine/tatica").Tatica;
  /** Instruções individuais do treinador (desvio de linha na cena, 9.17). */
  instrucoesDoTreinador?: ReadonlyMap<
    number,
    import("../../engine/instrucoes").InstrucaoIndividual
  >;
  /** Moral do elenco do treinador (mantida nas re-simulações). */
  moralDoTreinador?: ReadonlyMap<number, number>;
  /** Fadiga do elenco do treinador (mantida nas re-simulações). */
  fadigaDoTreinador?: ReadonlyMap<number, number>;
}

function estilosDoTime(
  escalacao: Escalacao,
  corPrimaria: string,
  corSecundaria: string,
): [number, EstiloJogador][] {
  // Titulares com número de jogo; reservas com número a partir de 12 (aparecem se entrarem).
  return [
    ...escalacao.titulares.map((jogador, indice): [number, EstiloJogador] => [
      jogador.id,
      { numero: indice + 1, corPrimaria, corSecundaria },
    ]),
    ...escalacao.reservas.map((jogador, indice): [number, EstiloJogador] => [
      jogador.id,
      { numero: 12 + indice, corPrimaria, corSecundaria },
    ]),
  ];
}

/**
 * Monta a partida real do calendário: mandante e visitante de verdade (o clube do treinador pode
 * ser o visitante), escalação do treinador a que ele montou e a do adversário vinda do banco.
 * A seed é a oficial da partida, a mesma da simulação rápida da CPU.
 */
export async function prepararPartida(
  partida: Partida,
  escalacaoDoTreinador: Escalacao,
  taticaDoTreinador?: import("../../engine/tatica").Tatica,
  moralDoTreinador?: ReadonlyMap<number, number>,
  fadigaDoTreinador?: ReadonlyMap<number, number>,
  instrucoesDoTreinador?: ReadonlyMap<
    number,
    import("../../engine/instrucoes").InstrucaoIndividual
  >,
): Promise<PartidaPronta> {
  if (
    escalacaoDoTreinador.clubeId !== partida.mandanteId &&
    escalacaoDoTreinador.clubeId !== partida.visitanteId
  ) {
    throw new Error("A escalação não é de nenhum dos clubes desta partida.");
  }

  const clubeMandante = await clubeRepositorio.buscarPorId(partida.mandanteId);
  if (!clubeMandante) throw new Error("Clube mandante não encontrado no banco.");
  const clubeVisitante = await clubeRepositorio.buscarPorId(partida.visitanteId);
  if (!clubeVisitante) throw new Error("Clube visitante não encontrado no banco.");

  const escalacaoMandante =
    escalacaoDoTreinador.clubeId === partida.mandanteId
      ? escalacaoDoTreinador
      : await escalacaoDoClubeNoBanco(partida.mandanteId);
  const escalacaoVisitante =
    escalacaoDoTreinador.clubeId === partida.visitanteId
      ? escalacaoDoTreinador
      : await escalacaoDoClubeNoBanco(partida.visitanteId);

  const semente = sementeDaPartida(partida.id);
  const ladoDoTreinador: Lado =
    escalacaoDoTreinador.clubeId === partida.mandanteId ? "CASA" : "FORA";
  const resultado = simularPartida(
    escalacaoMandante,
    escalacaoVisitante,
    semente,
    {},
    {},
    taticaDoTreinador ? { [ladoDoTreinador]: taticaDoTreinador } : {},
    false,
    moralDoTreinador ? { [ladoDoTreinador]: moralDoTreinador } : {},
    fadigaDoTreinador ? { [ladoDoTreinador]: fadigaDoTreinador } : {},
  );
  const escalacoes = { CASA: escalacaoMandante, FORA: escalacaoVisitante };

  return {
    partida,
    semente,
    cena: criarCena(
      resultado,
      escalacoes,
      semente,
      taticaDoTreinador ? { [ladoDoTreinador]: taticaDoTreinador } : undefined,
      instrucoesDoTreinador,
    ),
    eventos: resultado.eventos,
    resultado,
    estilos: new Map<number, EstiloJogador>([
      ...estilosDoTime(escalacaoMandante, clubeMandante.corPrimaria, clubeMandante.corSecundaria),
      ...estilosDoTime(
        escalacaoVisitante,
        clubeVisitante.corPrimaria,
        clubeVisitante.corSecundaria,
      ),
    ]),
    nomes: nomesDosJogadores(escalacoes),
    nomesDosTimes: { CASA: clubeMandante.nome, FORA: clubeVisitante.nome },
    escalacoes,
    ladoDoTreinador,
    taticaDoTreinador,
    instrucoesDoTreinador,
    moralDoTreinador,
    fadigaDoTreinador,
  };
}
