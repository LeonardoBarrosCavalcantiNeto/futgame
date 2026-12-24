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
  nomeDaFase,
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
  /**
   * Entrada tardia (copa nacional, 9.5): a 1ª divisão não joga as preliminares
   * (fases antes de `fase`); as divisões inferiores disputam rodadas com byes
   * por mérito até restarem os sobreviventes que fecham a chave com a entrada.
   */
  entradaTardia?: {
    /** Índice da fase em que os clubes da entrada estreiam (a chave principal). */
    fase: number;
    /** Clubes da entrada tardia, por mérito. */
    clubes: readonly number[];
    /** Confrontos de cada rodada preliminar (a menos que as rodadas seguintes). */
    confrontosPreliminares: readonly number[];
    /** Sobreviventes que as preliminares precisam produzir (chave − entrada). */
    sobreviventesNecessarios: number;
  };
}

/**
 * Mescla entrada tardia e sobreviventes alternando (entrada×sobrevivente aos
 * pares) — é a ordem que o pareamento sequencial da fase seguinte consome.
 */
export function intercalarEntradaTardia(
  entrada: readonly number[],
  sobreviventes: readonly number[],
): number[] {
  const resultado: number[] = [];
  const maior = Math.max(entrada.length, sobreviventes.length);
  for (let i = 0; i < maior; i++) {
    if (i < entrada.length) resultado.push(entrada[i]!);
    if (i < sobreviventes.length) resultado.push(sobreviventes[i]!);
  }
  return resultado;
}

/**
 * Rodada preliminar: os melhores por mérito recebem bye (primeiros da lista) e
 * o restante joga `quantidadeDeConfrontos` duelos espelhados (1º×último…).
 * Os byes vêm primeiro na ordem da chave, preservando o mérito na rodada seguinte.
 */
export function montarRodadaPreliminar(
  participantes: readonly number[],
  quantidadeDeConfrontos: number,
  formato: FormatoEliminatoria,
  indice: number,
  totalDeFases: number,
): FaseEliminatoria {
  const quantidadeDeByes = participantes.length - quantidadeDeConfrontos * 2;
  if (quantidadeDeByes < 0) {
    throw new Error("Confrontos preliminares maiores que os clubes disponíveis na rodada da copa.");
  }
  const confrontos: FaseEliminatoria["confrontos"][number][] = participantes
    .slice(0, quantidadeDeByes)
    .map((casaId, i) => ({
      id: `f${indice}-c${i}`,
      casaId,
      foraId: null,
      bye: true,
      jogos: [],
    }));
  const jogando = participantes.slice(quantidadeDeByes);
  for (let i = 0; i < quantidadeDeConfrontos; i++) {
    const casaId = jogando[i]!;
    const foraId = jogando[jogando.length - 1 - i]!;
    confrontos.push({
      id: `f${indice}-c${confrontos.length}`,
      casaId,
      foraId,
      bye: false,
      jogos:
        formato === "ida-volta"
          ? [
              { casaId, foraId },
              { casaId: foraId, foraId: casaId },
            ]
          : [{ casaId, foraId }],
    });
  }
  return { indice, nome: nomeDaFase(indice, totalDeFases), confrontos };
}

/** Fase seguinte da copa genérica, honrando preliminares e a entrada tardia. */
export function montarProximaFaseDaCopaGenerica(
  config: ConfiguracaoDeCopa,
  vencedores: readonly number[],
  indiceAtual: number,
): FaseEliminatoria | null {
  const totalDeFases = config.formatosPorFase.length;
  if (indiceAtual >= totalDeFases - 1) return null;
  const proximo = indiceAtual + 1;
  const formato = config.formatosPorFase[proximo] ?? "jogo-unico";
  const entrada = config.entradaTardia;
  if (entrada && proximo === entrada.fase) {
    return montarFaseSeguinte(
      intercalarEntradaTardia(entrada.clubes, vencedores),
      formato,
      indiceAtual,
      totalDeFases,
      opcoesDe(config),
    );
  }
  if (entrada && proximo < entrada.fase) {
    return montarRodadaPreliminar(
      vencedores,
      entrada.confrontosPreliminares[proximo] ?? 0,
      formato,
      proximo,
      totalDeFases,
    );
  }
  return montarFaseSeguinte(vencedores, formato, indiceAtual, totalDeFases, opcoesDe(config));
}

function opcoesDe(config: ConfiguracaoDeCopa): OpcoesEliminatoria {
  return { campoNeutroNaFinal: config.campoNeutroNaFinal ?? false };
}

function partidasDaFase(fase: FaseEliminatoria, rodada: number, config: ConfiguracaoDeCopa) {
  const datas = config.datasPorFase[fase.indice] ?? [];
  const partidas: { rodada: number; data: string; mandanteId: number; visitanteId: number }[] = [];
  for (const confronto of fase.confrontos) {
    if (confronto.bye) {
      // Bye persistido como marcador auto-confronto na rodada 1 (e nas
      // preliminares da copa nacional): preserva a posição do clube na ordem
      // da chave ao reconstruir fases seguintes (sem marcador, os vencedores
      // mudariam de lugar e o pareamento seguinte sairia errado). Nunca é
      // jogado/simula do.
      if (
        rodada === 1 ||
        (config.entradaTardia !== undefined && fase.indice < config.entradaTardia.fase)
      ) {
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
  const totalDeFases = config.formatosPorFase.length;
  // Copa nacional com preliminares: a primeira fase agendada é a rodada
  // preliminar dos inferiores; sem preliminares (inferiores já são os
  // sobreviventes), quem abre é a chave já mesclada pela entrada tardia.
  const fase =
    config.entradaTardia && config.entradaTardia.confrontosPreliminares.length > 0
      ? montarRodadaPreliminar(
          participantesOrdenados,
          config.entradaTardia.confrontosPreliminares[0] ?? 0,
          formatoPrimeira,
          0,
          totalDeFases,
        )
      : montarPrimeiraFase(participantesOrdenados, formatoPrimeira, opcoesDe(config)).fase;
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
  const todasBrutas = await repositorios.partidas.listarDaTemporada(temporadaId);
  const todas = todasBrutas.filter((p) => p.mandanteId !== p.visitanteId);
  const totalDeFases = config.formatosPorFase.length;

  // Vencedores acumulados por fase, na ordem em que os confrontos aparecem.
  let vencedoresAcumulados: number[] | null = null;
  for (let indice = 0; indice < totalDeFases; indice++) {
    const rodada = indice + 1;
    const daRodada = todas.filter((p) => p.rodada === rodada);
    if (daRodada.length === 0) {
      if (vencedoresAcumulados === null) return null;
      const proxima = montarProximaFaseDaCopaGenerica(config, vencedoresAcumulados, indice - 1);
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
    const vencedorDe = (jogos: (typeof daRodada)[number][]): number => {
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
        return vencedorDoConfronto(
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
      }
      return golsA > golsB ? clubeA : jogos[0]!.visitanteId;
    };
    // Ordem da chave incluindo os marcadores de bye (avançam sem jogar):
    // varre as partidas brutas da rodada na ordem gravada.
    const vencedores: number[] = [];
    const paresVistos = new Set<string>();
    for (const partida of [...todasBrutas.filter((p) => p.rodada === rodada)].sort(
      (a, b) => a.id - b.id,
    )) {
      if (partida.mandanteId === partida.visitanteId) {
        vencedores.push(partida.mandanteId);
        continue;
      }
      const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
      if (paresVistos.has(chave)) continue;
      paresVistos.add(chave);
      vencedores.push(vencedorDe(porPar.get(chave)!));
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
    faseAtual =
      config.entradaTardia && config.entradaTardia.confrontosPreliminares.length > 0
        ? montarRodadaPreliminar(
            dados.participantesOrdenados,
            config.entradaTardia.confrontosPreliminares[0] ?? 0,
            config.formatosPorFase[0] ?? "jogo-unico",
            0,
            totalDeFases,
          )
        : montarPrimeiraFase(
            dados.participantesOrdenados,
            config.formatosPorFase[0] ?? "jogo-unico",
            opcoesDe(config),
          ).fase;
  } else {
    // Fases seguintes são reconstruídas a partir das partidas já agendadas:
    // agrupamos por par de clubes na ordem gravada, incluindo os marcadores
    // de bye (preliminares da copa nacional) como confrontos de bye — sem
    // eles, os clubes com bye sumiriam da lista de vencedores da rodada.
    const porPar = new Map<string, typeof daRodada>();
    for (const partida of daRodada) {
      if (partida.mandanteId === partida.visitanteId) continue; // marcador de bye
      const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
      porPar.set(chave, [...(porPar.get(chave) ?? []), partida]);
    }
    const confrontosDaFase: FaseEliminatoria["confrontos"][number][] = [];
    const paresVistos = new Set<string>();
    for (const partida of [...daRodada].sort((a, b) => a.id - b.id)) {
      if (partida.mandanteId === partida.visitanteId) {
        confrontosDaFase.push({
          id: `f${dados.indiceFase}-c${confrontosDaFase.length}`,
          casaId: partida.mandanteId,
          foraId: null,
          bye: true,
          jogos: [],
        });
        continue;
      }
      const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
      if (paresVistos.has(chave)) continue;
      paresVistos.add(chave);
      const jogos = porPar.get(chave)!;
      confrontosDaFase.push({
        id: `f${dados.indiceFase}-c${confrontosDaFase.length}`,
        casaId: jogos[0]!.mandanteId,
        foraId: jogos[0]!.visitanteId,
        bye: false,
        jogos: jogos.map((j) => ({ casaId: j.mandanteId, foraId: j.visitanteId })),
      });
    }
    faseAtual = {
      indice: dados.indiceFase,
      nome: daRodada[0]?.data ?? "",
      confrontos: confrontosDaFase,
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

  const proxima = montarProximaFaseDaCopaGenerica(config, vencedores, dados.indiceFase);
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
