import type { CalendarioTemporada } from "../core/calendario/calendario-temporada";
import { classificacaoDoGrupo, gerarRodadasDeGrupos } from "../core/competicoes/grupos";
import type { Competicao } from "../core/modelos/competicao";
import type { NovaPartida } from "../core/modelos/partida";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import {
  configuracaoDaSegundaFaseDeGrupos,
  identidadeDoGrupo,
  type RepositoriosDaTemporada,
} from "./servico-temporada";

/**
 * Geração progressiva da segunda fase de grupos (8.8-2, modelo 2028 da
 * Série C): quando a primeira fase termina, os melhores de cada grupo
 * persistido formam um grupo novo por grupo de origem (quadrangulares), com
 * participações registradas na segunda etapa e rodadas sincronizadas
 * geradas de uma vez. Reconstrução determinística a partir dos resultados
 * gravados: chamar de novo não duplica nem muda os grupos.
 * Codificação no banco: as rodadas da segunda fase continuam a numeração da
 * temporada (rodadas1 + 1 ...).
 */
export async function gerarSegundaFaseDeGrupos(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporadaId: number,
  calendario: CalendarioTemporada,
): Promise<number | null> {
  const clubes = await clubeIdsDaTemporada(
    repositorios.competicoes,
    repositorios.participacoes,
    competicao.id,
    temporadaId,
  );
  const config = configuracaoDaSegundaFaseDeGrupos(competicao, clubes.length);
  if (!config) return null;

  const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
  const daFase1 = partidas.filter((p) => p.rodada <= config.rodadas1);
  if (daFase1.length === 0 || daFase1.some((p) => p.status !== "FINALIZADA")) return null;
  if (partidas.some((p) => p.rodada > config.rodadas1)) return null;

  const etapa1Id = `${config.etapa1.id}@${temporadaId}`;
  const grupos1 = await repositorios.participacoes.listarGruposDaEtapa(temporadaId, etapa1Id);
  if (grupos1.length !== config.quantidadeDeGrupos) {
    throw new Error(
      `A temporada ${temporadaId} de ${competicao.nome} tem segunda fase declarada, mas os grupos persistidos divergem do esperado (${grupos1.length} de ${config.quantidadeDeGrupos}).`,
    );
  }
  const resultados = daFase1.map((p) => ({
    casa: p.mandanteId,
    fora: p.visitanteId,
    golsCasa: p.golsMandante ?? 0,
    golsFora: p.golsVisitante ?? 0,
  }));
  const grupos2 = grupos1.map((grupo) =>
    classificacaoDoGrupo(grupo.clubes, resultados)
      .slice(0, config.classificadosPorGrupo)
      .map((linha) => linha.clubeId),
  );

  const etapa2Id = `${config.etapa2.id}@${temporadaId}`;
  for (const [indice, grupo2] of grupos2.entries()) {
    const grupoId = `${identidadeDoGrupo(config.etapa2, indice).idPack}@${temporadaId}`;
    for (const clubeId of grupo2) {
      await repositorios.participacoes.registrar(clubeId, temporadaId, etapa2Id, grupoId);
    }
  }

  const rodadas = gerarRodadasDeGrupos(grupos2, config.etapa2.partidasPorConfronto);
  const novas: NovaPartida[] = rodadas.flatMap((rodada, indice) => {
    const numero = config.rodadas1 + indice + 1;
    const data = calendario.datasDasRodadas[numero - 1];
    if (!data) {
      throw new Error(
        `Falta a data da rodada ${numero} da segunda fase de ${competicao.nome} no calendário.`,
      );
    }
    return rodada
      .filter((confronto) => confronto.casa !== confronto.fora)
      .map((confronto) => ({
        rodada: numero,
        data,
        mandanteId: confronto.casa,
        visitanteId: confronto.fora,
      }));
  });
  await repositorios.partidas.inserirCalendario(temporadaId, novas);
  return config.rodadas1 + 1;
}

/**
 * Promovidos da segunda fase (8.8-2): os `porGrupo` primeiros de cada grupo
 * da segunda etapa (Série C 2028: os 2 primeiros de cada grupo de 4 sobem).
 * Devolve [] sem segunda fase gerada/tabela vazia — quem chama decide o
 * fallback.
 */
export async function promovidosDaSegundaFase(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporadaId: number,
  porGrupo: number,
): Promise<number[]> {
  const clubes = await clubeIdsDaTemporada(
    repositorios.competicoes,
    repositorios.participacoes,
    competicao.id,
    temporadaId,
  );
  const config = configuracaoDaSegundaFaseDeGrupos(competicao, clubes.length);
  if (!config) return [];
  const etapa2Id = `${config.etapa2.id}@${temporadaId}`;
  const grupos2 = await repositorios.participacoes.listarGruposDaEtapa(temporadaId, etapa2Id);
  if (grupos2.length === 0) return [];
  const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
  const resultados = partidas
    .filter((p) => p.rodada > config.rodadas1 && p.status === "FINALIZADA")
    .map((p) => ({
      casa: p.mandanteId,
      fora: p.visitanteId,
      golsCasa: p.golsMandante ?? 0,
      golsFora: p.golsVisitante ?? 0,
    }));
  return grupos2.flatMap((grupo) =>
    classificacaoDoGrupo(grupo.clubes, resultados)
      .slice(0, porGrupo)
      .map((linha) => linha.clubeId),
  );
}
