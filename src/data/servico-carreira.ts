import type { Competicao } from "../core/modelos/competicao";
import type { Partida } from "../core/modelos/partida";
import type { Save } from "../core/modelos/save";
import type { Temporada } from "../core/modelos/temporada";
import type { Pack } from "../core/pack/schema-pack";
import { escalacaoDeIds, validarEscalacao } from "../engine/escalacao-de";
import { escalacaoDaCPU } from "../engine/ia-tatica";
import { montarEscalacao } from "../engine/montar-escalacao";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { simularPartidaRapida } from "../engine/simulacao-rapida";
import type { Escalacao, ResultadoPartida } from "../engine/tipos-partida";
import { getDb } from "./db";
import { escalacaoSalvaDoJogo } from "./repositorios/escalacao-repositorio";
import { taticaSalvaDoJogo } from "./repositorios/tatica-repositorio";
import type { Tatica } from "../engine/tatica";
import { moralDoElenco } from "./moral";
import { fadigaDoElenco } from "./fadiga";
import { lesionadosDoClube, suspensosDaTemporada } from "./suspensoes";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { repararPatrocinios } from "./servico-financas";
import {
  avancar,
  carregarTemporadas,
  partidaPendenteEmQualquerCompeticao,
  type ResultadoDoAvanco,
} from "./servico-avanco";
import { anoDaTemporadaEm } from "../core/calendario/calendario-temporada";
import { carregarJogo, recomecarJogo, salvarJogo } from "./servico-jogo";
import { virarTemporada } from "./servico-virada";
import { abrirCopaDoAno } from "./servico-copa";
import { trocarDeClube } from "./servico-troca-clube";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import {
  criarRepositoriosDaTemporada,
  iniciarTemporada,
  repararParticipacoesDeLiga,
  type RepositoriosDaTemporada,
  type TemporadaIniciada,
} from "./servico-temporada";

export interface Carreira {
  save: Save;
  clubeId: number;
  temporadas: TemporadaIniciada[];
}

/** Repositórios ligados ao banco do slot ativo. */
export const repositoriosDoJogo: RepositoriosDaTemporada = criarRepositoriosDaTemporada(getDb);

/** Escalação automática de qualquer clube (CPU), lida do banco: IA escolhe a formação pelo elenco. */
export const escalacaoDoClubeNoBanco: EscalacaoDoClube = async (clubeId) => {
  const elenco = await jogadorRepositorio.listarPorClube(clubeId);
  return escalacaoDaCPU(elenco, clubeId, 65).escalacao;
};

/** Temporada (id) da primeira liga da carreira, onde a disciplina é derivada. */
function temporadaDaCarreira(carreira: Carreira | null): number | null {
  return carreira?.temporadas[0]?.temporada.id ?? null;
}

/**
 * Escalação do clube do treinador: a salva no banco, se houver e ainda valer
 * (todos os ids no elenco e ninguém suspenso); senão, a automática 4-3-3 sem
 * suspensos. Nunca lança por escalação salva velha — cai para a automática.
 */
export async function escalacaoDoTreinadorNoBanco(
  clubeId: number,
  carreira?: Carreira | null,
): Promise<Escalacao> {
  const elenco = await jogadorRepositorio.listarPorClube(clubeId);
  let disponiveis = elenco;

  const temporadaId = temporadaDaCarreira(carreira ?? null);
  if (temporadaId !== null) {
    const suspensos = await suspensosDaTemporada(repositoriosDoJogo.partidas, temporadaId);
    const suspensosDoClube = new Set(
      suspensos.filter((s) => s.clubeId === clubeId).map((s) => s.jogadorId),
    );
    const dataReferencia = carreira?.save.dataJogo;
    const lesionadosDoClubeSet = new Set<number>();
    if (dataReferencia) {
      const lesionados = await lesionadosDoClube(
        repositoriosDoJogo.partidas,
        temporadaId,
        clubeId,
        dataReferencia,
      );
      for (const lesionado of lesionados) lesionadosDoClubeSet.add(lesionado.jogadorId);
    }
    if (suspensosDoClube.size > 0 || lesionadosDoClubeSet.size > 0) {
      disponiveis = elenco.filter(
        (jogador) => !suspensosDoClube.has(jogador.id) && !lesionadosDoClubeSet.has(jogador.id),
      );
    }
  }

  const salva = await escalacaoSalvaDoJogo.buscar(clubeId);
  if (salva) {
    try {
      const escalacao = escalacaoDeIds(elenco, salva);
      validarEscalacao(elenco, escalacao.formacao, escalacao.titulares, escalacao.reservas);
      const todosIds = [
        ...escalacao.titulares.map((jogador) => jogador.id),
        ...escalacao.reservas.map((jogador) => jogador.id),
      ];
      const disponiveisIds = new Set(disponiveis.map((jogador) => jogador.id));
      if (todosIds.every((id) => disponiveisIds.has(id))) {
        return escalacao;
      }
      // Tem suspenso/lesionado na salva: cai para a automática sem eles.
    } catch {
      // Escalação salva inválida (jogador saiu do elenco, formação trocada): remonta.
    }
  }
  return montarEscalacao(disponiveis, "4-3-3", clubeId);
}

/** Tática salva do treinador (ou a padrão, se nunca salvou). */
export async function taticaDoTreinadorNoBanco(clubeId: number): Promise<Tatica> {
  return taticaSalvaDoJogo.buscar(clubeId);
}

/** Grava a tática editada do treinador. */
export async function salvarTaticaDoTreinador(clubeId: number, tatica: Tatica): Promise<void> {
  await taticaSalvaDoJogo.salvar(clubeId, tatica);
}

/** Grava a escalação editada do treinador (valida antes). */
export async function salvarEscalacaoDoTreinador(escalacao: Escalacao): Promise<void> {
  const elenco = await jogadorRepositorio.listarPorClube(escalacao.clubeId);
  validarEscalacao(elenco, escalacao.formacao, escalacao.titulares, escalacao.reservas);
  await escalacaoSalvaDoJogo.salvar(escalacao.clubeId, {
    clubeId: escalacao.clubeId,
    formacao: escalacao.formacao,
    titulares: escalacao.titulares.map((jogador) => jogador.id),
    reservas: escalacao.reservas.map((jogador) => jogador.id),
  });
}

export function anoDaData(data: string): number {
  const ano = Number(data.slice(0, 4));
  if (!/^\d{4}-/.test(data) || !Number.isInteger(ano)) {
    throw new Error(`Data inválida: "${data}".`);
  }
  return ano;
}

/**
 * Temporadas do ano da data do jogo: se nenhuma liga tem temporada nesse ano, cria todas
 * (jogo novo ou virada de ano); se já existem, só recarrega.
 */
export async function abrirTemporadas(
  repositorios: RepositoriosDaTemporada,
  dataJogo: string,
  seed: number,
): Promise<TemporadaIniciada[]> {
  const ligas = (await repositorios.competicoes.listar()).filter(
    (c) => c.tipo === "LIGA" || c.tipo === "ESTADUAL",
  );
  // shortcut: fatia 1 (9.48) assume UM modelo por carreira (o da primeira
  // liga); modelos diferentes convivendo por país são a fatia (b) da 9.47.
  const ano = anoDaTemporadaEm(dataJogo, ligas[0]?.modelo);

  // Backfill de patrocínios (9.19): carreira nova e saves antigos ganham
  // contrato pela fórmula da reputação (idempotente).
  {
    const banco = await repositorios.obterBanco();
    const todos = await clubeRepositorio.listar(banco);
    await repararPatrocinios(
      banco,
      todos.map((c) => c.id),
      dataJogo,
    );
  }

  const existentes: { competicao: Competicao; temporada: Temporada }[] = [];
  for (const liga of ligas) {
    const temporada = await repositorios.temporadas.buscar(liga.id, ano);
    if (temporada) existentes.push({ competicao: liga, temporada });
  }
  if (existentes.length === 0) {
    const iniciadas = await iniciarTemporada(repositorios, ano, seed);
    await abrirCopaDoAno(repositorios, ano, seed);
    return iniciadas;
  }
  // Backfill de saves antigos formato 2 (8.2B-3): temporada com etapas e zero
  // participações ganha as de liga pelo atalho — idempotente; formato 1 segue.
  for (const { competicao, temporada } of existentes) {
    await repararParticipacoesDeLiga(repositorios, competicao, temporada);
  }
  await abrirCopaDoAno(repositorios, ano, seed);
  return carregarTemporadas(repositorios, ano);
}

async function abrirCarreira(save: Save): Promise<Carreira> {
  if (save.clubeId === null) throw new Error("O save não tem clube.");
  const temporadas = await abrirTemporadas(repositoriosDoJogo, save.dataJogo, Date.now() % 2 ** 32);
  return { save, clubeId: save.clubeId, temporadas };
}

/** Jogo novo no slot (apaga o que houver nele) com a temporada inicial já criada. */
export async function iniciarCarreira(
  slot: number,
  pack: Pack,
  nomeTreinador: string,
  nomeClube: string,
): Promise<Carreira> {
  return abrirCarreira(await recomecarJogo(slot, pack, nomeTreinador, nomeClube));
}

export async function carregarCarreira(slot: number): Promise<Carreira> {
  return abrirCarreira(await carregarJogo(slot));
}

/** Troca o clube do treinador (9.21) e devolve a carreira já recarregada do novo clube. */
export async function trocarDeClubeDaCarreira(
  carreira: Carreira,
  novoClubeId: number,
): Promise<Carreira> {
  const banco = await getDb();
  await trocarDeClube(
    banco,
    repositoriosDoJogo,
    carreira.temporadas,
    carreira.clubeId,
    carreira.save.dataJogo,
    novoClubeId,
  );
  return abrirCarreira({ ...carreira.save, clubeId: novoClubeId });
}

export interface ResultadoDoAvancoCarreira {
  carreira: Carreira;
  avanco: ResultadoDoAvanco;
  /**
   * Presente só quando o avanço cruzou o fim da temporada: os clubes já foram
   * movidos entre divisões e `carreira.temporadas` já é a do ano seguinte.
   */
  virada?: import("./servico-virada").ResultadoDaVirada;
}

/**
 * Avança até o próximo compromisso e grava a data nova no save.
 * Se o evento for FIM_TEMPORADA, em vez de só gravar o fim a temporada vira:
 * aplica acesso/rebaixamento, abre o ano seguinte e a data vai para 1/jan
 * (civil) ou 1/ago do ano novo (europeia, 9.48).
 */
export async function avancarCarreira(carreira: Carreira): Promise<ResultadoDoAvancoCarreira> {
  const avanco = await avancar(
    repositoriosDoJogo,
    escalacaoDoClubeNoBanco,
    carreira.temporadas,
    carreira.clubeId,
    carreira.save.dataJogo,
  );

  if (avanco.evento.tipo === "FIM_TEMPORADA") {
    const virada = await virarTemporada(
      repositoriosDoJogo,
      getDb,
      carreira.temporadas,
      avanco.data,
      Date.now() % 2 ** 32,
    );
    // Virada (9.48): europeia recomeça em 1/ago do ano novo; civil, em 1/jan.
    const dataNova =
      carreira.temporadas[0]?.competicao.modelo === "europeia"
        ? `${virada.anoNovo}-08-01`
        : `${virada.anoNovo}-01-01`;
    await salvarJogo(dataNova);
    return {
      carreira: {
        ...carreira,
        save: { ...carreira.save, dataJogo: dataNova },
        temporadas: virada.temporadas,
      },
      avanco,
      virada,
    };
  }

  await salvarJogo(avanco.data);
  return {
    carreira: { ...carreira, save: { ...carreira.save, dataJogo: avanco.data } },
    avanco,
  };
}

/**
 * Partida pendente do clube do jogador em qualquer competição do ano
 * (liga, copa...): é o próximo compromisso da tela principal.
 */
export function partidaPendenteDaCarreira(carreira: Carreira): Promise<Partida | null> {
  return partidaPendenteEmQualquerCompeticao(
    repositoriosDoJogo,
    carreira.clubeId,
    carreira.save.dataJogo,
  );
}

/** Grava o resultado da partida que o jogador viu em 2D (a seed é a da partida). */
export async function gravarPartidaDoTreinador(
  partida: Partida,
  resultado: Pick<ResultadoPartida, "placar" | "eventos">,
  seed: number,
): Promise<void> {
  await gravarResultadoDaPartida(repositoriosDoJogo, partida, resultado, seed);
}

/**
 * Simula instantaneamente a partida pendente do treinador em modo rápido (sem encenação 2D)
 * e grava o resultado. Atalho para testar a virada de temporada e avançar a carreira sem
 * assistir à partida. A seed é a oficial da partida, a mesma da encenação 2D.
 */
export async function simularPartidaDoTreinador(
  partida: Partida,
  escalacaoDoTreinador?: Escalacao,
  carreira?: Carreira | null,
  taticaDoTreinador?: Tatica,
): Promise<{ golsMandante: number; golsVisitante: number }> {
  const escalacaoMandante =
    escalacaoDoTreinador && escalacaoDoTreinador.clubeId === partida.mandanteId
      ? escalacaoDoTreinador
      : carreira && carreira.clubeId === partida.mandanteId
        ? await escalacaoDoTreinadorNoBanco(partida.mandanteId, carreira)
        : await escalacaoDoClubeNoBanco(partida.mandanteId);
  const escalacaoVisitante =
    escalacaoDoTreinador && escalacaoDoTreinador.clubeId === partida.visitanteId
      ? escalacaoDoTreinador
      : carreira && carreira.clubeId === partida.visitanteId
        ? await escalacaoDoTreinadorNoBanco(partida.visitanteId, carreira)
        : await escalacaoDoClubeNoBanco(partida.visitanteId);

  const seed = sementeDaPartida(partida.id);
  const ladoDoTreinador =
    escalacaoDoTreinador?.clubeId === partida.mandanteId ||
    (carreira && carreira.clubeId === partida.mandanteId)
      ? "CASA"
      : "FORA";
  const temporadaId = temporadaDaCarreira(carreira ?? null);
  const elencoDoTreinador =
    ladoDoTreinador === "CASA"
      ? [...escalacaoMandante.titulares, ...escalacaoMandante.reservas]
      : [...escalacaoVisitante.titulares, ...escalacaoVisitante.reservas];
  const moralMap =
    temporadaId !== null && carreira
      ? await moralDoElenco(
          repositoriosDoJogo.partidas,
          temporadaId,
          carreira.clubeId,
          elencoDoTreinador,
        )
      : undefined;
  const fadigaMap =
    temporadaId !== null && carreira
      ? await fadigaDoElenco(repositoriosDoJogo.partidas, temporadaId, carreira.clubeId)
      : undefined;
  const resultado = simularPartidaRapida(
    escalacaoMandante,
    escalacaoVisitante,
    seed,
    taticaDoTreinador ? { [ladoDoTreinador]: taticaDoTreinador } : undefined,
    false,
    moralMap ? { [ladoDoTreinador]: moralMap } : undefined,
    fadigaMap ? { [ladoDoTreinador]: fadigaMap } : undefined,
  );
  await gravarResultadoDaPartida(repositoriosDoJogo, partida, resultado, seed);

  return {
    golsMandante: resultado.placar.casa,
    golsVisitante: resultado.placar.fora,
  };
}
