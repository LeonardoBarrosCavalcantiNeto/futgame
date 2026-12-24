import { sortearGrupos } from "../../core/competicoes/grupos";
import type { Competicao } from "../../core/modelos/competicao";
import type { Temporada } from "../../core/modelos/temporada";
import {
  classificacaoDaTemporada,
  clubeIdsDaTemporada,
} from "../../data/classificacao-da-temporada";
import { artilhariaDaTemporada, estatisticasDosJogadores } from "../../data/estatisticas-jogadores";
import {
  configuracaoDaSegundaFaseDeGrupos,
  configuracaoDoPlayoffDeVagas,
  configuracaoDePlayoffs,
  type RepositoriosDaTemporada,
} from "../../data/servico-temporada";
import {
  agruparResultados,
  montarChaveDaCopa,
  montarGruposParaMostrar,
  montarPlayoffsParaMostrar,
  secaoDaCompeticao,
  type LigaParaMostrar,
} from "./agrupar-resultados";

/**
 * Montagem sob demanda do detalhe de UMA competição (8.7-2): lê partidas,
 * artilharia e estatísticas só da temporada pedida — abrir a tela de
 * competições não monta mais as demais. Extraído do `App`, que só orquestra
 * quando cada detalhe é pedido e guarda o cache por abertura da tela.
 */
export async function montarDetalheLiga(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporada: Temporada,
  nomesDosClubes: ReadonlyMap<number, string>,
): Promise<LigaParaMostrar> {
  const banco = await repositorios.obterBanco();
  const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
  const artilharia = await artilhariaDaTemporada(
    repositorios.partidas,
    async () => banco,
    temporada.id,
  );
  const estatisticas = await estatisticasDosJogadores(
    repositorios.partidas,
    async () => banco,
    temporada.id,
  );
  const secao = secaoDaCompeticao(competicao.tipo, competicao.formatoId);
  // Eliminatória pós-liga (8.4-2/8.4-3): a tabela é a da fase regular e
  // a chave são só as rodadas eliminatórias geradas (rodada >
  // rodadasRegular) — vale para playoffs de liga e mata-mata pós-grupos.
  const clubesDaLiga = await clubeIdsDaTemporada(
    repositorios.competicoes,
    repositorios.participacoes,
    competicao.id,
    temporada.id,
  );
  const playoffsConfig =
    secao === "playoffs" || secao === "grupos"
      ? configuracaoDePlayoffs(competicao, clubesDaLiga.length)
      : null;
  const playoffVagasConfig =
    playoffsConfig !== null ? configuracaoDoPlayoffDeVagas(competicao, clubesDaLiga.length) : null;
  const segundaFase =
    secao === "grupos" ? configuracaoDaSegundaFaseDeGrupos(competicao, clubesDaLiga.length) : null;
  const classificacao = await classificacaoDaTemporada(
    repositorios.competicoes,
    repositorios.partidas,
    competicao.id,
    temporada.id,
    playoffsConfig?.rodadasRegular ?? segundaFase?.rodadas1,
    repositorios.participacoes,
  );
  // Grupos persistidos na abertura (8.4), lidos do banco — nunca
  // reconstituídos por seed. Saves anteriores à abertura por formato
  // (sem grupos gravados) caem no sorteio legado como fallback.
  const gruposPersistidos =
    secao === "grupos"
      ? segundaFase
        ? await repositorios.participacoes.listarGruposDaEtapa(
            temporada.id,
            `${segundaFase.etapa1.id}@${temporada.id}`,
          )
        : await repositorios.participacoes.listarGrupos(temporada.id)
      : [];
  const gruposSegundaFase = segundaFase
    ? await repositorios.participacoes.listarGruposDaEtapa(
        temporada.id,
        `${segundaFase.etapa2.id}@${temporada.id}`,
      )
    : [];
  const clubesDaLigaParaGrupos =
    secao === "grupos" && gruposPersistidos.length === 0 ? clubesDaLiga : [];
  return {
    nome: competicao.nome,
    classificacao: competicao.tipo === "COPA" && secao !== "suico" ? [] : classificacao,
    rodadas: agruparResultados(partidas, nomesDosClubes),
    secao,
    grupos:
      secao === "grupos"
        ? segundaFase
          ? [
              ...montarGruposParaMostrar(
                partidas.filter((p) => p.rodada <= segundaFase.rodadas1),
                gruposPersistidos.map((grupo) => ({ nome: grupo.nome, clubes: grupo.clubes })),
                nomesDosClubes,
              ),
              ...montarGruposParaMostrar(
                partidas.filter((p) => p.rodada > segundaFase.rodadas1),
                gruposSegundaFase.map((grupo) => ({ nome: grupo.nome, clubes: grupo.clubes })),
                nomesDosClubes,
              ),
            ]
          : montarGruposParaMostrar(
              partidas,
              gruposPersistidos.length > 0
                ? gruposPersistidos.map((grupo) => ({ nome: grupo.nome, clubes: grupo.clubes }))
                : sortearGrupos(clubesDaLigaParaGrupos, 4, temporada.id).map((clubes, i) => ({
                    nome: `Grupo ${String.fromCharCode(65 + i)}`,
                    clubes,
                  })),
              nomesDosClubes,
            )
        : undefined,
    playoffs:
      playoffsConfig !== null || secao === "playoffs"
        ? montarPlayoffsParaMostrar(
            playoffsConfig
              ? partidas.filter((p) => p.rodada > playoffsConfig.rodadasRegular)
              : partidas,
            nomesDosClubes,
            playoffsConfig?.partidasPorConfronto ?? 1,
            playoffsConfig?.rodadasDoPlayIn ?? 0,
            playoffVagasConfig?.rodadas ?? 0,
            playoffsConfig
              ? playoffsConfig.rodadasEliminatorias - playoffsConfig.rodadasDoPlayIn
              : undefined,
          )
        : undefined,
    copa: competicao.tipo === "COPA" ? montarChaveDaCopa(partidas, nomesDosClubes) : undefined,
    artilharia: artilharia.map((e) => ({
      nome: e.nome ?? `Jogador ${e.jogadorId}`,
      clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
      gols: e.gols,
    })),
    cartoes: estatisticas
      .filter((e) => e.amarelos > 0 || e.vermelhos > 0)
      .sort(
        (a, b) => b.vermelhos - a.vermelhos || b.amarelos - a.amarelos || a.jogadorId - b.jogadorId,
      )
      .map((e) => ({
        nome: e.nome ?? `Jogador ${e.jogadorId}`,
        clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
        amarelos: e.amarelos,
        vermelhos: e.vermelhos,
      })),
  };
}

/** Detalhe da copa (mata-mata): sem tabela — a chave é a seção principal. */
export async function montarDetalheCopa(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporada: Temporada,
  nomesDosClubes: ReadonlyMap<number, string>,
): Promise<LigaParaMostrar> {
  const banco = await repositorios.obterBanco();
  const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
  const artilharia = await artilhariaDaTemporada(
    repositorios.partidas,
    async () => banco,
    temporada.id,
  );
  const estatisticas = await estatisticasDosJogadores(
    repositorios.partidas,
    async () => banco,
    temporada.id,
  );
  return {
    nome: competicao.nome,
    classificacao: [],
    secao: secaoDaCompeticao(competicao.tipo, competicao.formatoId),
    rodadas: agruparResultados(partidas, nomesDosClubes),
    artilharia: artilharia.map((e) => ({
      nome: e.nome ?? `Jogador ${e.jogadorId}`,
      clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
      gols: e.gols,
    })),
    cartoes: estatisticas
      .filter((e) => e.amarelos > 0 || e.vermelhos > 0)
      .map((e) => ({
        nome: e.nome ?? `Jogador ${e.jogadorId}`,
        clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
        amarelos: e.amarelos,
        vermelhos: e.vermelhos,
      })),
    copa: montarChaveDaCopa(partidas, nomesDosClubes),
  };
}
