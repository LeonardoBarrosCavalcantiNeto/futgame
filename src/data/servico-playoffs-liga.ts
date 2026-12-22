import { Aleatorio } from "../core/aleatorio";
import type { CalendarioTemporada } from "../core/calendario/calendario-temporada";
import { calcularClassificacao } from "../core/competicoes/classificacao";
import { classificacaoDoGrupo, melhoresColocadosPorPosicao } from "../core/competicoes/grupos";
import {
  montarFaseSeguinte,
  montarPrimeiraFase,
  type FaseEliminatoria,
} from "../core/competicoes/eliminatorias";
import { montarPlayIn } from "../core/competicoes/playoffs";
import { vencedorDoConfronto } from "../core/copa/mata-mata";
import type { Competicao } from "../core/modelos/competicao";
import type { NovaPartida } from "../core/modelos/partida";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import { configuracaoDePlayoffs, type RepositoriosDaTemporada } from "./servico-temporada";

/**
 * Geração progressiva dos playoffs de liga (8.4-2), do mata-mata pós-grupos
 * (8.4-3) e da eliminatória em ida e volta (8.4-5): a chave não nasce na
 * abertura (os participantes vêm da fase regular — topo da tabela, ou
 * primeiros de cada grupo), e sim quando cada perna/fase anterior termina —
 * mesma reconstrução determinística da copa genérica: a chave é refeita a
 * partir da classificação regular + resultados gravados, então chamar de
 * novo não duplica nem muda o pareamento.
 * Codificação no banco: cada PERNA é uma rodada própria —
 * `rodada` = rodadasRegular + índice da fase × pernas + perna + 1 (decisão
 * do Leonardo, 22/12/2026: mantém o modelo 1 rodada = 1 data do calendário
 * da liga). Uniforme pela etapa: 1 perna = jogo único em todas as fases
 * (final inclusa); 2 pernas = ida e volta com mando invertido, final inclusa.
 *
 * Nos grupos, a ordem dos classificados para a chave semeada é por posição
 * dentro do grupo (vencedores primeiro) e mérito entre grupos na mesma
 * posição (`melhoresColocadosPorPosicao`) — o pareamento semeado faz o
 * resto; evitar confronto do mesmo grupo não é garantido nesta etapa.
 *
 * Play-in (8.4-7, só liga única): com `diretos` declarados, os primeiros vão
 * direto e os próximos disputam uma rodada extra em jogo único (mando da
 * melhor semente) ANTES da chave; os vencedores entram como últimas sementes
 * na ordem dos confrontos. A rodada do play-in ocupa a primeira rodada
 * eliminatória do calendário e desloca a chave (que mantém suas pernas).
 *
 * Empate (no jogo único ou no agregado da ida-volta) decide-se nos pênaltis
 * (força 50×50, seed pelos dois clubes) — o vencedor não é persistido, então
 * a reconstrução usa a mesma decisão em todo lugar, como em
 * `reagendarProximaFaseDaCopa`.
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
  let ordenados: number[];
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
    ordenados = Array.from({ length: config.classificadosPorGrupo }, (_, indice) =>
      melhoresColocadosPorPosicao(tabelas, indice + 1, grupos.length),
    )
      .flat()
      .map((linha) => linha.clubeId);
  } else {
    const classificacao = calcularClassificacao(clubes, resultadosRegulares);
    ordenados = classificacao
      .slice(0, config.diretos + config.quantidadePlayIn)
      .map((linha) => linha.clubeId);
  }

  // Play-in (8.4-7): rodada extra em jogo único antes da chave; vence e
  // entra como última semente, na ordem dos confrontos.
  let rodadaBase = config.rodadasRegular;
  let participantes = ordenados;
  if (config.quantidadePlayIn > 0) {
    const rodadaPlayIn = config.rodadasRegular + 1;
    const confrontosPlayIn = montarPlayIn(ordenados, config.diretos, config.quantidadePlayIn);
    const daRodadaPlayIn = partidas.filter((p) => p.rodada === rodadaPlayIn);
    if (daRodadaPlayIn.length === 0) {
      const data = calendario.datasDasRodadas[rodadaPlayIn - 1];
      if (!data) {
        throw new Error(
          `Falta a data da rodada ${rodadaPlayIn} do play-in de ${competicao.nome} no calendário.`,
        );
      }
      await repositorios.partidas.inserirCalendario(
        temporadaId,
        confrontosPlayIn.map((confronto) => ({
          rodada: rodadaPlayIn,
          data,
          mandanteId: confronto.casaId,
          visitanteId: confronto.foraId!,
        })),
      );
      return rodadaPlayIn;
    }
    if (daRodadaPlayIn.some((p) => p.status !== "FINALIZADA")) return null;
    const vencedoresPlayIn = confrontosPlayIn.map((confronto) => {
      const jogos = daRodadaPlayIn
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
    participantes = [...ordenados.slice(0, config.diretos), ...vencedoresPlayIn];
    rodadaBase += config.rodadasDoPlayIn;
  }

  const formato = config.partidasPorConfronto === 2 ? "ida-volta" : "jogo-unico";
  let fase: FaseEliminatoria = montarPrimeiraFase(participantes, formato).fase;
  for (let indice = 0; indice < config.totalDeFases; indice++) {
    // Pernas da fase em rodadas próprias: gera a primeira perna ainda não
    // agendada; perna agendada e não finalizada segura o avanço.
    for (let perna = 0; perna < config.partidasPorConfronto; perna++) {
      const rodada = rodadaBase + indice * config.partidasPorConfronto + perna + 1;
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
            mandanteId: confronto.jogos[perna]!.casaId,
            visitanteId: confronto.jogos[perna]!.foraId,
          }));
        if (novas.length > 0) await repositorios.partidas.inserirCalendario(temporadaId, novas);
        return rodada;
      }
      if (daRodada.some((p) => p.status !== "FINALIZADA")) return null;
    }

    if (indice >= config.totalDeFases - 1) return null;
    const vencedores = fase.confrontos.map((confronto) => {
      if (confronto.bye) return confronto.casaId;
      // Agregar as pernas na ordem (ida antes da volta) — a decisão usa o
      // mandante do primeiro jogo como referência do confronto.
      const jogos: {
        mandanteId: number;
        visitanteId: number;
        golsMandante: number;
        golsVisitante: number;
      }[] = [];
      for (let perna = 0; perna < config.partidasPorConfronto; perna++) {
        const rodada = rodadaBase + indice * config.partidasPorConfronto + perna + 1;
        for (const p of partidas.filter((partida) => partida.rodada === rodada)) {
          if (
            (p.mandanteId === confronto.casaId && p.visitanteId === confronto.foraId) ||
            (p.mandanteId === confronto.foraId && p.visitanteId === confronto.casaId)
          ) {
            jogos.push({
              mandanteId: p.mandanteId,
              visitanteId: p.visitanteId,
              golsMandante: p.golsMandante ?? 0,
              golsVisitante: p.golsVisitante ?? 0,
            });
          }
        }
      }
      return vencedorDoConfronto(
        jogos,
        50,
        50,
        new Aleatorio(confronto.casaId * 31 + confronto.foraId!),
      );
    });
    const proxima = montarFaseSeguinte(vencedores, formato, indice, config.totalDeFases);
    if (!proxima) return null;
    fase = proxima;
  }
  return null;
}
