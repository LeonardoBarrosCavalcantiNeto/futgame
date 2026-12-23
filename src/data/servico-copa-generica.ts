import { Aleatorio } from "../core/aleatorio";
import { vencedorDoConfronto } from "../core/copa/mata-mata";
import { resultadoParaGravar } from "../engine/eventos-para-gravar";
import { forcaMediaDoElenco } from "../engine/ia-tatica";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { simularPartidaRapida } from "../engine/simulacao-rapida";
import type { Banco } from "./banco";
import {
  decidirConfrontoEliminatorio,
  montarFaseSeguinte,
  montarPrimeiraFase,
  type FaseEliminatoria,
  type FormatoEliminatoria,
  type OpcoesEliminatoria,
} from "../core/competicoes/eliminatorias";
import { premiacaoDaCopa } from "../core/financas/receitas";
import { lancarFinancasDaPartida, lancarPremiacao } from "./servico-financas";
import {
  atualizarStatusDaTemporada,
  comCacheDeEscalacoes,
  type EscalacaoDoClube,
} from "./servico-rodada";
import { criarTituloRepositorio } from "./repositorios/titulo-repositorio";
import type { RepositoriosDaTemporada } from "./servico-temporada";

/**
 * Serviço genérico de copas (task 7.6): monta a chave a partir da lista de
 * participantes ordenada por mérito — entrada escalonada por byes quando o
 * total não é potência de dois (a matemática fecha sempre), formato por
 * fase (jogo único/ida e volta/final neutra) e progressão automática dos
 * classificados. Substitui a Copa especial atual na integração (7.8);
 * até lá convive sem tocá-la.
 *
 * Codificação no banco: `rodada` = índice da fase + 1 (1 = primeira fase),
 * igual ao padrão já usado pela Copa atual.
 */
export interface ConfiguracaoDeCopa {
  /** Formato por fase; a última fase é a final. */
  formatosPorFase: readonly FormatoEliminatoria[];
  campoNeutroNaFinal?: boolean;
  /** Datas por fase e perna: datasPorFase[fase][perna]. */
  datasPorFase: readonly (readonly string[])[];
}

function opcoesDe(config: ConfiguracaoDeCopa): OpcoesEliminatoria {
  return { campoNeutroNaFinal: config.campoNeutroNaFinal ?? false };
}

function partidasDaFase(fase: FaseEliminatoria, rodada: number, config: ConfiguracaoDeCopa) {
  const datas = config.datasPorFase[fase.indice] ?? [];
  const partidas: { rodada: number; data: string; mandanteId: number; visitanteId: number }[] = [];
  for (const confronto of fase.confrontos) {
    if (confronto.bye) {
      // Bye persistido como marcador auto-confronto na rodada 1: preserva a
      // posição do clube na ordem da chave ao reconstruir fases seguintes
      // (sem marcador, os vencedores mudariam de lugar e o pareamento
      // seguinte sairia errado). Nunca é jogado/simula do.
      if (rodada === 1) {
        const data = datas[0];
        if (data) {
          partidas.push({
            rodada,
            data,
            mandanteId: confronto.casaId,
            visitanteId: confronto.casaId,
          });
        }
      }
      continue;
    }
    confronto.jogos.forEach((jogo, perna) => {
      const data = datas[perna] ?? datas[datas.length - 1];
      if (!data) throw new Error(`Faltam datas para a fase ${fase.nome} (perna ${perna + 1}).`);
      partidas.push({ rodada, data, mandanteId: jogo.casaId, visitanteId: jogo.foraId });
    });
  }
  return partidas;
}

/**
 * Agenda a primeira fase da copa genérica: só os confrontos reais viram
 * partidas; byes avançam automaticamente (devolvidos junto da chave).
 */
export async function agendarPrimeiraFaseDaCopa(
  repositorios: RepositoriosDaTemporada,
  temporadaId: number,
  participantesOrdenados: readonly number[],
  config: ConfiguracaoDeCopa,
): Promise<{ fase: FaseEliminatoria; totalDeFases: number }> {
  const formatoPrimeira = config.formatosPorFase[0] ?? "jogo-unico";
  const { fase, totalDeFases } = montarPrimeiraFase(
    participantesOrdenados,
    formatoPrimeira,
    opcoesDe(config),
  );
  const partidas = partidasDaFase(fase, 1, config);
  if (partidas.length > 0) {
    await repositorios.partidas.inserirCalendario(temporadaId, partidas);
  }
  return { fase, totalDeFases };
}

/**
 * Temporada da copa genérica é reconhecida pelo marcador de bye na rodada 1
 * (auto-confronto gravado pela chave semeada) — a chave antiga nunca grava
 * auto-confrontos, então isto separa os dois formatos sem depender de
 * contagem de participantes (uma copa genérica de 20 clubes, sem byes,
 * cai no legado apenas se não tiver nenhum marcador... nesse caso ambos os
 * caminhos produziriam a mesma primeira fase, mas o legado não agenda a
 * segunda: por isso, sem marcadores, tratamos como legado somente quando a
 * rodada 1 tem exatamente os 10 confrontos da chave antiga).
 * Usado para o avanço escolher o caminho novo vs. o legado em saves antigos.
 */
export async function ehCopaGenerica(
  repositorios: RepositoriosDaTemporada,
  temporadaId: number,
): Promise<boolean> {
  const rodada1 = await repositorios.partidas.listarDaRodada(temporadaId, 1);
  if (rodada1.length === 0) return false;
  if (rodada1.some((p) => p.mandanteId === p.visitanteId)) return true;
  const pares = new Set(
    rodada1.map((p) => [p.mandanteId, p.visitanteId].sort((a, b) => a - b).join("-")),
  );
  return pares.size !== 10;
}

/**
 * Reagenda a fase seguinte a partir dos resultados já gravados das fases
 * anteriores (destravamento quando a cascata parou na pendência do
 * treinador): reconstrói os vencedores rodada a rodada a partir das
 * partidas finalizadas e agenda a primeira fase ainda sem partidas.
 * Devolve o índice da fase agendada, ou null se já está completa/agendada.
 */
export async function reagendarProximaFaseDaCopa(
  repositorios: RepositoriosDaTemporada,
  temporadaId: number,
  config: ConfiguracaoDeCopa,
): Promise<number | null> {
  const todas = (await repositorios.partidas.listarDaTemporada(temporadaId)).filter(
    (p) => p.mandanteId !== p.visitanteId,
  );
  const totalDeFases = config.formatosPorFase.length;

  // Vencedores acumulados por fase, na ordem em que os confrontos aparecem.
  let vencedoresAcumulados: number[] | null = null;
  for (let indice = 0; indice < totalDeFases; indice++) {
    const rodada = indice + 1;
    const daRodada = todas.filter((p) => p.rodada === rodada);
    if (daRodada.length === 0) {
      if (vencedoresAcumulados === null) return null;
      const proxima = montarFaseSeguinte(
        vencedoresAcumulados,
        config.formatosPorFase[indice] ?? "jogo-unico",
        indice - 1,
        totalDeFases,
        opcoesDe(config),
      );
      if (!proxima) return null;
      const proximas = partidasDaFase(proxima, rodada, config);
      if (proximas.length > 0) {
        await repositorios.partidas.inserirCalendario(temporadaId, proximas);
      }
      return indice;
    }
    if (!daRodada.every((p) => p.status === "FINALIZADA")) return null;
    // Agrupa por par preservando a ordem de inserção (ordem da chave).
    const porPar = new Map<string, typeof daRodada>();
    for (const partida of daRodada) {
      const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
      porPar.set(chave, [...(porPar.get(chave) ?? []), partida]);
    }
    const vencedores: number[] = [];
    for (const jogos of porPar.values()) {
      let golsA = 0;
      let golsB = 0;
      const clubeA = jogos[0]!.mandanteId;
      for (const jogo of jogos) {
        if (jogo.mandanteId === clubeA) {
          golsA += jogo.golsMandante ?? 0;
          golsB += jogo.golsVisitante ?? 0;
        } else {
          golsA += jogo.golsVisitante ?? 0;
          golsB += jogo.golsMandante ?? 0;
        }
      }
      if (golsA === golsB) {
        // Empate no agregado foi decidido nos pênaltis na partida real, mas
        // o vencedor não é persistido. Na reconstrução, decide-se de novo
        // com a mesma força/seed do caminho normal — o avanço só chega aqui
        // quando a fase seguinte ainda não foi agendada, então não há
        // divergência com uma chave já gravada.
        const vencedor = vencedorDoConfronto(
          jogos.map((j) => ({
            mandanteId: j.mandanteId,
            visitanteId: j.visitanteId,
            golsMandante: j.golsMandante ?? 0,
            golsVisitante: j.golsVisitante ?? 0,
          })),
          50,
          50,
          new Aleatorio(jogos[0]!.mandanteId * 31 + jogos[0]!.visitanteId),
        );
        vencedores.push(vencedor);
        continue;
      }
      vencedores.push(golsA > golsB ? clubeA : jogos[0]!.visitanteId);
    }
    vencedoresAcumulados = vencedores;
  }
  return null;
}

/**
 * Joga uma fase eliminatória em modo rápido (exceto a partida do clube do
 * treinador, que fica agendada para a 2D), decide os vencedores por
 * confronto e agenda a fase seguinte. Devolve os vencedores em ordem de
 * chave e o campeão, se a fase era a final.
 */
export async function jogarFaseDaCopaGenerica(
  repositorios: RepositoriosDaTemporada,
  obterBanco: () => Promise<Banco>,
  escalacaoDoClube: EscalacaoDoClube,
  config: ConfiguracaoDeCopa,
  dados: {
    temporadaId: number;
    indiceFase: number;
    /** Ordem de mérito original dos participantes (para reconstruir byes da 1ª fase). */
    participantesOrdenados: readonly number[];
    clubeDoTreinador: number | null;
    seedBase: number;
  },
): Promise<{ vencedores: number[]; campeao: number | null }> {
  const { partidas } = repositorios;
  // Cache por fase (8.7-1): pernas e decisão relêem os mesmos clubes.
  const escalacaoDaFase = comCacheDeEscalacoes(escalacaoDoClube);
  const rodada = dados.indiceFase + 1;
  const daRodada = await partidas.listarDaRodada(dados.temporadaId, rodada);
  if (daRodada.length === 0) {
    throw new Error(`Nenhuma partida agendada na fase ${dados.indiceFase + 1} da copa.`);
  }
  const totalDeFases = config.formatosPorFase.length;

  // Reconstrói a chave desta fase para saber confrontos e byes na ordem certa.
  let faseAtual: FaseEliminatoria;
  if (dados.indiceFase === 0) {
    faseAtual = montarPrimeiraFase(
      dados.participantesOrdenados,
      config.formatosPorFase[0] ?? "jogo-unico",
      opcoesDe(config),
    ).fase;
  } else {
    // Fases seguintes são reconstruídas a partir dos resultados já gravados
    // das fases anteriores? Não: quem chama guarda os vencedores e monta a
    // fase com `montarFaseSeguinte` — aqui aceitamos a fase já agendada e
    // agrupamos suas partidas por par de clubes.
    const porPar = new Map<string, typeof daRodada>();
    for (const partida of daRodada) {
      if (partida.mandanteId === partida.visitanteId) continue; // marcador de bye
      const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
      porPar.set(chave, [...(porPar.get(chave) ?? []), partida]);
    }
    faseAtual = {
      indice: dados.indiceFase,
      nome: daRodada[0]?.data ?? "",
      confrontos: [...porPar.values()].map((jogos, indice) => ({
        id: `f${dados.indiceFase}-c${indice}`,
        casaId: jogos[0]!.mandanteId,
        foraId: jogos[0]!.visitanteId,
        bye: false,
        jogos: jogos.map((j) => ({ casaId: j.mandanteId, foraId: j.visitanteId })),
      })),
    };
  }

  const vencedores: number[] = [];
  let pendenteDoTreinador = false;

  for (const confronto of faseAtual.confrontos) {
    if (confronto.bye) {
      vencedores.push(confronto.casaId);
      continue;
    }
    const jogosDeste = daRodada.filter(
      (p) =>
        (p.mandanteId === confronto.casaId && p.visitanteId === confronto.foraId) ||
        (p.mandanteId === confronto.foraId && p.visitanteId === confronto.casaId),
    );
    if (
      dados.clubeDoTreinador !== null &&
      (confronto.casaId === dados.clubeDoTreinador || confronto.foraId === dados.clubeDoTreinador)
    ) {
      pendenteDoTreinador = true;
      continue;
    }

    const resultados: {
      mandanteId: number;
      visitanteId: number;
      golsMandante: number;
      golsVisitante: number;
    }[] = [];
    for (const partida of [...jogosDeste].sort((a, b) => a.id - b.id)) {
      if (partida.status === "FINALIZADA") {
        resultados.push({
          mandanteId: partida.mandanteId,
          visitanteId: partida.visitanteId,
          golsMandante: partida.golsMandante ?? 0,
          golsVisitante: partida.golsVisitante ?? 0,
        });
        continue;
      }
      const escalacaoCasa = await escalacaoDaFase(partida.mandanteId);
      const escalacaoFora = await escalacaoDaFase(partida.visitanteId);
      const seed = sementeDaPartida(partida.id);
      const resultado = simularPartidaRapida(escalacaoCasa, escalacaoFora, seed);
      await partidas.registrarResultado(
        partida.id,
        resultadoParaGravar(resultado, partida.mandanteId, partida.visitanteId, seed),
      );
      await lancarFinancasDaPartida(await obterBanco(), {
        ...partida,
        golsMandante: resultado.placar.casa,
        golsVisitante: resultado.placar.fora,
        seed,
        status: "FINALIZADA",
      });
      resultados.push({
        mandanteId: partida.mandanteId,
        visitanteId: partida.visitanteId,
        golsMandante: resultado.placar.casa,
        golsVisitante: resultado.placar.fora,
      });
    }

    const visitanteId = confronto.foraId;
    if (visitanteId === null) continue;
    const escalacaoA = await escalacaoDaFase(confronto.casaId);
    const escalacaoB = await escalacaoDaFase(visitanteId);
    const vencedor = decidirConfrontoEliminatorio(
      confronto,
      resultados,
      forcaMediaDoElenco([...escalacaoA.titulares, ...escalacaoA.reservas]) * 10,
      forcaMediaDoElenco([...escalacaoB.titulares, ...escalacaoB.reservas]) * 10,
      new Aleatorio(dados.seedBase + confronto.casaId * 31 + visitanteId),
    );
    vencedores.push(vencedor);
  }

  if (pendenteDoTreinador) {
    return { vencedores, campeao: null };
  }

  const ehUltimaFase = dados.indiceFase >= totalDeFases - 1;
  if (ehUltimaFase) {
    const campeao = vencedores[0] ?? null;
    const vice =
      faseAtual.confrontos[0]?.foraId !== null && faseAtual.confrontos[0]?.foraId !== undefined
        ? faseAtual.confrontos[0]!.foraId === campeao
          ? faseAtual.confrontos[0]!.casaId
          : faseAtual.confrontos[0]!.foraId
        : undefined;
    const dataFinal = daRodada[0]?.data ?? null;
    if (campeao !== null && dataFinal) {
      const banco = await obterBanco();
      const ano = Number(dataFinal.slice(0, 4));
      await lancarPremiacao(
        banco,
        campeao,
        dataFinal,
        premiacaoDaCopa(true),
        `Premiação de campeão da Copa ${ano}`,
      );
      if (vice !== undefined && vice !== null) {
        await lancarPremiacao(
          banco,
          vice,
          dataFinal,
          premiacaoDaCopa(false),
          `Premiação de vice-campeão da Copa ${ano}`,
        );
      }
      // Título da copa registrado na final (8.2B-4), idempotente por PK —
      // re-finalizar (retomada) não duplica.
      const temporada = await banco.select<{ competicao_id: number }[]>(
        "SELECT competicao_id FROM temporadas WHERE id = $1",
        [dados.temporadaId],
      );
      const competicaoId = temporada[0]?.competicao_id;
      if (competicaoId !== undefined) {
        await criarTituloRepositorio(obterBanco).registrar(
          campeao,
          competicaoId,
          dados.temporadaId,
        );
      }
    }
    await atualizarStatusDaTemporada(repositorios, dados.temporadaId);
    return { vencedores, campeao };
  }

  const proxima = montarFaseSeguinte(
    vencedores,
    config.formatosPorFase[dados.indiceFase + 1] ?? "jogo-unico",
    dados.indiceFase,
    totalDeFases,
    opcoesDe(config),
  );
  if (proxima) {
    // Idempotência: se a fase seguinte já foi agendada (rechamada após
    // finalizada), não duplica as partidas.
    const jaAgendada = (await partidas.listarDaRodada(dados.temporadaId, rodada + 1)).length > 0;
    if (!jaAgendada) {
      const proximas = partidasDaFase(proxima, rodada + 1, config);
      if (proximas.length > 0) {
        await partidas.inserirCalendario(dados.temporadaId, proximas);
      }
    }
  }
  return { vencedores, campeao: null };
}
