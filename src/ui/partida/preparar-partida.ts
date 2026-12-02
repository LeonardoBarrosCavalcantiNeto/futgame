import type { Pack } from "../../core/pack/schema-pack";
import { clubeRepositorio } from "../../data/repositorios/clube-repositorio";
import { jogadorRepositorio } from "../../data/repositorios/jogador-repositorio";
import { criarCena } from "../../engine/cena";
import { nomesDosJogadores } from "../../engine/descrever-evento";
import { montarEscalacao } from "../../engine/montar-escalacao";
import { simularPartida } from "../../engine/partida";
import type { Escalacao, EventoPartida, Lado, ResultadoPartida } from "../../engine/tipos-partida";
import type { EstiloJogador } from "../campo/PartidaCampo";

export interface PartidaPronta {
  semente: number;
  cena: ReturnType<typeof criarCena>;
  eventos: EventoPartida[];
  resultado: ResultadoPartida;
  estilos: ReadonlyMap<number, EstiloJogador>;
  nomes: ReturnType<typeof nomesDosJogadores>;
  nomesDosTimes: Record<Lado, string>;
}

function estilosDoTime(
  escalacao: Escalacao,
  corPrimaria: string,
  corSecundaria: string,
): [number, EstiloJogador][] {
  return escalacao.titulares.map((jogador, indice): [number, EstiloJogador] => [
    jogador.id,
    { numero: indice + 1, corPrimaria, corSecundaria },
  ]);
}

/** Sorteia o adversário, monta as duas escalações e simula a partida (a CASA é o clube do treinador). */
export async function prepararPartida(
  pack: Pack,
  clubeCasaId: number,
  escalacaoCasa: Escalacao,
): Promise<PartidaPronta> {
  const clubeCasa = await clubeRepositorio.buscarPorId(clubeCasaId);
  if (!clubeCasa) throw new Error("Clube do treinador não encontrado no banco.");

  const candidatos = pack.clubes
    .filter((c) => c.nome !== clubeCasa.nome && c.jogadores.length >= 18)
    .map((c) => c.nome);
  if (candidatos.length === 0) {
    throw new Error("O pack não tem adversário com elenco completo.");
  }
  const nomeFora = candidatos[Math.floor(Math.random() * candidatos.length)];

  const clubes = await clubeRepositorio.listar();
  const clubeFora = clubes.find((c) => c.nome === nomeFora);
  if (!clubeFora) throw new Error(`Adversário "${nomeFora}" não encontrado no banco.`);

  const elencoFora = await jogadorRepositorio.listarPorClube(clubeFora.id);
  const escalacaoFora = montarEscalacao(elencoFora, "4-3-3", clubeFora.id);

  const semente = Date.now() % 2 ** 32;
  const resultado = simularPartida(escalacaoCasa, escalacaoFora, semente);
  const escalacoes = { CASA: escalacaoCasa, FORA: escalacaoFora };

  return {
    semente,
    cena: criarCena(resultado, escalacoes, semente),
    eventos: resultado.eventos,
    resultado,
    estilos: new Map<number, EstiloJogador>([
      ...estilosDoTime(escalacaoCasa, clubeCasa.corPrimaria, clubeCasa.corSecundaria),
      ...estilosDoTime(escalacaoFora, clubeFora.corPrimaria, clubeFora.corSecundaria),
    ]),
    nomes: nomesDosJogadores(escalacoes),
    nomesDosTimes: { CASA: clubeCasa.nome, FORA: clubeFora.nome },
  };
}
