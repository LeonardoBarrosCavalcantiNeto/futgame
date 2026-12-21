import { Aleatorio } from "../core/aleatorio";
import type { CalendarioTemporada } from "../core/calendario/calendario-temporada";
import { calcularClassificacao } from "../core/competicoes/classificacao";
import { classificacaoDoGrupo, melhoresColocadosPorPosicao } from "../core/competicoes/grupos";
import {
  montarFaseSeguinte,
  montarPrimeiraFase,
  type FaseEliminatoria,
} from "../core/competicoes/eliminatorias";
import { vencedorDoConfronto } from "../core/copa/mata-mata";
import type { Competicao } from "../core/modelos/competicao";
import type { NovaPartida } from "../core/modelos/partida";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import { configuracaoDePlayoffs, type RepositoriosDaTemporada } from "./servico-temporada";

/**
 * Geração progressiva dos playoffs de liga (8.4-2) e do mata-mata pós-grupos
 * (8.4-3): a chave não nasce na abertura (os participantes vêm da fase
 * regular — topo da tabela, ou primeiros de cada grupo), e sim quando cada
 * fase anterior termina — mesma reconstrução determinística da copa
 * genérica: a fase é refeita a partir da classificação regular + resultados
 * gravados, então chamar de novo não duplica nem muda o pareamento.
 * Codificação no banco: `rodada` = rodadasRegular + índice da fase + 1,
 * igual ao padrão das rodadas de liga que a precedem.
 *
 * Nos grupos, a ordem dos classificados para a chave semeada é por posição
 * dentro do grupo (vencedores primeiro) e mérito entre grupos na mesma
 * posição (`melhoresColocadosPorPosicao`) — o pareamento semeado faz o
 * resto; evitar confronto do mesmo grupo não é garantido nesta etapa.
 *
 * Empate no jogo único decide-se nos pênaltis (força 50×50, seed pelos dois
 * clubes) — o vencedor não é persistido, então a reconstrução usa a mesma
 * decisão em todo lugar, como em `reagendarProximaFaseDaCopa`.
 */
export async function gerarRodadaSeguinteDosPlayoffs(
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
  const config = configuracaoDePlayoffs(competicao, clubes.length);
  if (!config) return null;

  const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
  const regulares = partidas.filter((p) => p.rodada <= config.rodadasRegular);
  if (regulares.length === 0 || regulares.some((p) => p.status !== "FINALIZADA")) return null;

  const resultadosRegulares = regulares.map((p) => ({
    casa: p.mandanteId,
    fora: p.visitanteId,
    golsCasa: p.golsMandante ?? 0,
    golsFora: p.golsVisitante ?? 0,
  }));
  let participantes: number[];
  if (config.faseRegular === "grupo") {
    // Classificados por grupo a partir dos grupos persistidos na abertura
    // (8.4-1) — nunca do sorteio refeito por seed.
    const grupos = await repositorios.participacoes.listarGrupos(temporadaId);
    if (grupos.length === 0) {
      throw new Error(
        `A temporada ${temporadaId} de ${competicao.nome} tem mata-mata declarado, mas nenhum grupo persistido nas participações.`,
      );
    }
    const tabelas = grupos.map((grupo) => classificacaoDoGrupo(grupo.clubes, resultadosRegulares));
    participantes = Array.from({ length: config.classificadosPorGrupo }, (_, indice) =>
      melhoresColocadosPorPosicao(tabelas, indice + 1, grupos.length),
    )
      .flat()
      .map((linha) => linha.clubeId);
  } else {
    const classificacao = calcularClassificacao(clubes, resultadosRegulares);
    participantes = classificacao.slice(0, config.participantes).map((linha) => linha.clubeId);
  }

  let fase: FaseEliminatoria = montarPrimeiraFase(participantes, "jogo-unico").fase;
  for (let indice = 0; indice < config.totalDeFases; indice++) {
    const rodada = config.rodadasRegular + indice + 1;
    const daRodada = partidas.filter((p) => p.rodada === rodada);
    if (daRodada.length === 0) {
      const data = calendario.datasDasRodadas[rodada - 1];
      if (!data) {
        throw new Error(
          `Falta a data da rodada ${rodada} dos playoffs de ${competicao.nome} no calendário.`,
        );
      }
      const novas: NovaPartida[] = fase.confrontos
        .filter((confronto) => !confronto.bye)
        .map((confronto) => ({
          rodada,
          data,
          mandanteId: confronto.casaId,
          visitanteId: confronto.foraId!,
        }));
      if (novas.length > 0) await repositorios.partidas.inserirCalendario(temporadaId, novas);
      return rodada;
    }
    if (daRodada.some((p) => p.status !== "FINALIZADA")) return null;

    if (indice >= config.totalDeFases - 1) return null;
    const vencedores = fase.confrontos.map((confronto) => {
      if (confronto.bye) return confronto.casaId;
      const jogos = daRodada
        .filter(
          (p) =>
            (p.mandanteId === confronto.casaId && p.visitanteId === confronto.foraId) ||
            (p.mandanteId === confronto.foraId && p.visitanteId === confronto.casaId),
        )
        .map((p) => ({
          mandanteId: p.mandanteId,
          visitanteId: p.visitanteId,
          golsMandante: p.golsMandante ?? 0,
          golsVisitante: p.golsVisitante ?? 0,
        }));
      return vencedorDoConfronto(
        jogos,
        50,
        50,
        new Aleatorio(confronto.casaId * 31 + confronto.foraId!),
      );
    });
    const proxima = montarFaseSeguinte(vencedores, "jogo-unico", indice, config.totalDeFases);
    if (!proxima) return null;
    fase = proxima;
  }
  return null;
}
