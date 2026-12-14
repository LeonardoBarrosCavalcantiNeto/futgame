import { Aleatorio } from "../core/aleatorio";
import {
  criarCalendarioDaTemporada,
  montarPartidasDaTemporada,
  type CalendarioTemporada,
} from "../core/calendario/calendario-temporada";
import { gerarTurnoEReturno } from "../core/competicoes/round-robin";
import { embaralhar } from "../core/embaralhar";
import type { Competicao } from "../core/modelos/competicao";
import type { Temporada } from "../core/modelos/temporada";
import type { Banco } from "./banco";
import {
  criarCompeticaoRepositorio,
  type CompeticaoRepositorio,
} from "./repositorios/competicao-repositorio";
import {
  criarPartidaRepositorio,
  type PartidaRepositorio,
} from "./repositorios/partida-repositorio";
import {
  criarTemporadaRepositorio,
  type TemporadaRepositorio,
} from "./repositorios/temporada-repositorio";

export interface RepositoriosDaTemporada {
  competicoes: CompeticaoRepositorio;
  temporadas: TemporadaRepositorio;
  partidas: PartidaRepositorio;
  /** Como obter o banco (para serviços que precisam dele diretamente, como a Copa). */
  obterBanco: () => Promise<Banco>;
}

export interface TemporadaIniciada {
  competicao: Competicao;
  temporada: Temporada;
  calendario: CalendarioTemporada;
}

export function criarRepositoriosDaTemporada(
  obterBanco: () => Promise<Banco>,
): RepositoriosDaTemporada {
  return {
    competicoes: criarCompeticaoRepositorio(obterBanco),
    temporadas: criarTemporadaRepositorio(obterBanco),
    partidas: criarPartidaRepositorio(obterBanco),
    obterBanco,
  };
}

/**
 * Cria a temporada de cada liga do banco: ordem dos clubes sorteada pela seed, turno e returno,
 * datas do calendário e as partidas agendadas. Recusa tudo se alguma temporada do ano já existe.
 */
export async function iniciarTemporada(
  repositorios: RepositoriosDaTemporada,
  ano: number,
  seed: number,
): Promise<TemporadaIniciada[]> {
  const { competicoes, temporadas, partidas } = repositorios;

  const ligas = (await competicoes.listar()).filter((competicao) => competicao.tipo === "LIGA");
  if (ligas.length === 0) throw new Error("Não há ligas para iniciar a temporada.");

  for (const liga of ligas) {
    if (await temporadas.buscar(liga.id, ano)) {
      throw new Error(`A temporada ${ano} de ${liga.nome} já foi iniciada.`);
    }
  }

  const iniciadas: TemporadaIniciada[] = [];
  for (const competicao of ligas) {
    const clubes = await competicoes.listarIdsDosClubes(competicao.id);
    const ordem = embaralhar(clubes, new Aleatorio(seed + competicao.id));
    const rodadas = gerarTurnoEReturno(ordem);
    const calendario = criarCalendarioDaTemporada(ano, rodadas.length);

    const temporada = await temporadas.criar(competicao.id, ano);
    await partidas.inserirCalendario(temporada.id, montarPartidasDaTemporada(rodadas, calendario));
    iniciadas.push({ competicao, temporada, calendario });
  }
  return iniciadas;
}
