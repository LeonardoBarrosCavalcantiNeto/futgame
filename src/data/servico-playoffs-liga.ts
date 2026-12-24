import { Aleatorio } from "../core/aleatorio";
import type { CalendarioTemporada } from "../core/calendario/calendario-temporada";
import { calcularClassificacao } from "../core/competicoes/classificacao";
import { classificacaoDoGrupo, melhoresColocadosPorPosicao } from "../core/competicoes/grupos";
import {
  clubesNaSemifinal,
  montarFaseSeguinte,
  montarPrimeiraFase,
  type ConfrontoEliminatorio,
  type FaseEliminatoria,
} from "../core/competicoes/eliminatorias";
import { montarPlayIn, montarPlayoffDeVagas } from "../core/competicoes/playoffs";
import { vencedorDoConfronto } from "../core/copa/mata-mata";
import type { Competicao } from "../core/modelos/competicao";
import type { NovaPartida } from "../core/modelos/partida";
import type { Partida } from "../core/modelos/partida";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import {
  configuracaoDoPlayoffDeVagas,
  configuracaoDePlayoffs,
  type ConfiguracaoDePlayoffs,
  type RepositoriosDaTemporada,
} from "./servico-temporada";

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

  const ordenados = await ordenadosDaFaseRegular(
    repositorios,
    competicao,
    config,
    clubes,
    regulares,
    temporadaId,
  );
  // Play-in (8.4-7): rodada extra em jogo único antes da chave; vence e
  // entra como última semente, na ordem dos confrontos.
  const resolucaoPlayIn = resolverPlayIn(config, ordenados, partidas);
  if (resolucaoPlayIn.tipo === "ausente") {
    const { confrontos, rodadaPlayIn } = resolucaoPlayIn;
    const data = calendario.datasDasRodadas[rodadaPlayIn - 1];
    if (!data) {
      throw new Error(
        `Falta a data da rodada ${rodadaPlayIn} do play-in de ${competicao.nome} no calendário.`,
      );
    }
    await repositorios.partidas.inserirCalendario(
      temporadaId,
      confrontos.map((confronto) => ({
        rodada: rodadaPlayIn,
        data,
        mandanteId: confronto.casaId,
        visitanteId: confronto.foraId!,
      })),
    );
    return rodadaPlayIn;
  }
  if (resolucaoPlayIn.tipo === "incompleto") return null;
  const rodadaBase = resolucaoPlayIn.rodadaBase;
  const participantes = resolucaoPlayIn.participantes;

  const formato = config.partidasPorConfronto === 2 ? "ida-volta" : "jogo-unico";
  let fase: FaseEliminatoria = montarPrimeiraFase(participantes, formato).fase;
  const perdedoresPorFase: number[][] = [];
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

    const rodadasDaFase = Array.from(
      { length: config.partidasPorConfronto },
      (_, perna) => rodadaBase + indice * config.partidasPorConfronto + perna + 1,
    );
    const vencedores: number[] = [];
    const perdedores: number[] = [];
    for (const confronto of fase.confrontos) {
      if (confronto.bye) {
        vencedores.push(confronto.casaId);
        continue;
      }
      // Pernas já confirmadas finalizadas no laço acima: vencedorPelasPernas
      // (mesma decisão do ranking final) nunca devolve null aqui.
      const vencedor = vencedorPelasPernas(
        partidas,
        rodadasDaFase,
        confronto.casaId,
        confronto.foraId!,
      )!;
      vencedores.push(vencedor);
      perdedores.push(vencedor === confronto.casaId ? confronto.foraId! : confronto.casaId);
    }
    perdedoresPorFase.push(perdedores);

    if (indice >= config.totalDeFases - 1) {
      // Final fechada: se há playoff de vagas declarado (8.8-3), gera as
      // pernas dele logo após a final — os perdedores das quartas (antepenúltima
      // fase), ordenados pela semente na chave, decidem as vagas restantes.
      const vagasCfg = configuracaoDoPlayoffDeVagas(competicao, clubes.length);
      if (!vagasCfg) return null;
      // Ordem dos perdedores das quartas = tabela regular global (mesma de
      // ordenacaoFinalComChave/vencedoresDoPlayoffDeVagas): divergir dela
      // remontaria confrontos diferentes dos gravados na virada.
      const posicaoRegular = new Map(
        calcularClassificacao(
          clubes,
          regulares.map((p) => ({
            casa: p.mandanteId,
            fora: p.visitanteId,
            golsCasa: p.golsMandante ?? 0,
            golsFora: p.golsVisitante ?? 0,
          })),
        ).map((linha, posicao) => [linha.clubeId, posicao]),
      );
      // Quartas = terceira fase a partir do fim (semis e final depois dela).
      const indiceDasQuartas = config.totalDeFases - 3;
      const perdedoresQuartas = [...(perdedoresPorFase[indiceDasQuartas] ?? [])].sort(
        (a, b) =>
          (posicaoRegular.get(a) ?? Number.MAX_SAFE_INTEGER) -
          (posicaoRegular.get(b) ?? Number.MAX_SAFE_INTEGER),
      );
      if (perdedoresQuartas.length !== vagasCfg.participantes) return null;
      const confrontosVagas = montarPlayoffDeVagas(
        perdedoresQuartas,
        vagasCfg.vagas,
        vagasCfg.formato,
      );
      for (let perna = 0; perna < vagasCfg.rodadas; perna++) {
        const rodada = vagasCfg.rodadaBase + perna + 1;
        const daRodada = partidas.filter((p) => p.rodada === rodada);
        if (daRodada.length === 0) {
          const data = calendario.datasDasRodadas[rodada - 1];
          if (!data) {
            throw new Error(
              `Falta a data da rodada ${rodada} do playoff de vagas de ${competicao.nome} no calendário.`,
            );
          }
          await repositorios.partidas.inserirCalendario(
            temporadaId,
            confrontosVagas.map((confronto) => ({
              rodada,
              data,
              mandanteId: confronto.jogos[perna]!.casaId,
              visitanteId: confronto.jogos[perna]!.foraId,
            })),
          );
          return rodada;
        }
        if (daRodada.some((p) => p.status !== "FINALIZADA")) return null;
      }
      return null;
    }
    const proxima = montarFaseSeguinte(vencedores, formato, indice, config.totalDeFases);
    if (!proxima) return null;
    fase = proxima;
  }
  return null;
}

/**
 * Ordem de mérito ao fim da fase regular (compartilhada pela geração da
 * chave e pelo ranking final com chave): na liga, o topo da tabela até
 * diretos+play-in; nos grupos, os classificados persistidos por posição e
 * mérito entre grupos.
 */
async function ordenadosDaFaseRegular(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  config: ConfiguracaoDePlayoffs,
  clubes: readonly number[],
  regulares: readonly Partida[],
  temporadaId: number,
): Promise<number[]> {
  const resultadosRegulares = regulares.map((p) => ({
    casa: p.mandanteId,
    fora: p.visitanteId,
    golsCasa: p.golsMandante ?? 0,
    golsFora: p.golsVisitante ?? 0,
  }));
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
    return Array.from({ length: config.classificadosPorGrupo }, (_, indice) =>
      melhoresColocadosPorPosicao(tabelas, indice + 1, grupos.length),
    )
      .flat()
      .map((linha) => linha.clubeId);
  }
  const classificacao = calcularClassificacao(clubes, resultadosRegulares);
  return classificacao
    .slice(0, config.diretos + config.quantidadePlayIn)
    .map((linha) => linha.clubeId);
}

type ResolucaoDoPlayIn =
  | { tipo: "ok"; participantes: number[]; rodadaBase: number }
  | { tipo: "ausente"; confrontos: ConfrontoEliminatorio[]; rodadaPlayIn: number }
  | { tipo: "incompleto" };

/**
 * Resolve o play-in (8.4-7) para quem vai gerar a chave e para quem lê o
 * ranking final: sem play-in, a chave é a ordem direta; com play-in já
 * jogado, diretos + vencedores (últimas sementes, na ordem dos confrontos)
 * e a base de rodadas deslocada; sem partidas ainda, "ausente" (a geração
 * agenda); com partidas sem fechar, "incompleto".
 */
function resolverPlayIn(
  config: ConfiguracaoDePlayoffs,
  ordenados: readonly number[],
  partidas: readonly Partida[],
): ResolucaoDoPlayIn {
  if (config.quantidadePlayIn === 0) {
    return { tipo: "ok", participantes: [...ordenados], rodadaBase: config.rodadasRegular };
  }
  const rodadaPlayIn = config.rodadasRegular + 1;
  const confrontos = montarPlayIn(ordenados, config.diretos, config.quantidadePlayIn);
  if (!partidas.some((p) => p.rodada === rodadaPlayIn)) {
    return { tipo: "ausente", confrontos, rodadaPlayIn };
  }
  const vencedores: number[] = [];
  for (const confronto of confrontos) {
    const vencedor = vencedorPelasPernas(
      partidas,
      [rodadaPlayIn],
      confronto.casaId,
      confronto.foraId!,
    );
    if (vencedor === null) return { tipo: "incompleto" };
    vencedores.push(vencedor);
  }
  return {
    tipo: "ok",
    participantes: [...ordenados.slice(0, config.diretos), ...vencedores],
    rodadaBase: config.rodadasRegular + config.rodadasDoPlayIn,
  };
}

/** Vencedor de um confronto pelas pernas gravadas (mesma decisão da geração). */
function vencedorPelasPernas(
  partidas: readonly Partida[],
  rodadas: readonly number[],
  casaId: number,
  foraId: number,
): number | null {
  const jogos: {
    mandanteId: number;
    visitanteId: number;
    golsMandante: number;
    golsVisitante: number;
  }[] = [];
  for (const rodada of rodadas) {
    for (const p of partidas.filter((partida) => partida.rodada === rodada)) {
      if (
        (p.mandanteId === casaId && p.visitanteId === foraId) ||
        (p.mandanteId === foraId && p.visitanteId === casaId)
      ) {
        if (p.status !== "FINALIZADA") return null;
        jogos.push({
          mandanteId: p.mandanteId,
          visitanteId: p.visitanteId,
          golsMandante: p.golsMandante ?? 0,
          golsVisitante: p.golsVisitante ?? 0,
        });
      }
    }
  }
  if (jogos.length === 0) return null;
  return vencedorDoConfronto(jogos, 50, 50, new Aleatorio(casaId * 31 + foraId));
}

/**
 * Ranking final com a chave (8.4-8): 1º o campeão da eliminatória, 2º o
 * vice da final, depois os perdedores por fase da última para a primeira
 * (desempate entre eliminados na mesma fase pela ordem da tabela regular),
 * e o restante pela tabela regular. Reconstrói o play-in e a chave a partir
 * das partidas gravadas, com as mesmas decisões da geração. Devolve null
 * quando não há eliminatória declarada ou a chave está incompleta — quem
 * chama cai no ranking da tabela regular (fallback defensivo).
 */
export async function ordenacaoFinalComChave(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporadaId: number,
  classificacaoRegular: readonly { clubeId: number }[],
): Promise<number[] | null> {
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
  const ordenados = await ordenadosDaFaseRegular(
    repositorios,
    competicao,
    config,
    clubes,
    regulares,
    temporadaId,
  );

  const resolucaoPlayIn = resolverPlayIn(config, ordenados, partidas);
  if (resolucaoPlayIn.tipo !== "ok") return null;
  const rodadaBase = resolucaoPlayIn.rodadaBase;
  const participantes = resolucaoPlayIn.participantes;

  const formato = config.partidasPorConfronto === 2 ? "ida-volta" : "jogo-unico";
  let fase: FaseEliminatoria = montarPrimeiraFase(participantes, formato).fase;
  const perdedoresPorFase: number[][] = [];
  let campeao: number | null = null;
  for (let indice = 0; indice < config.totalDeFases; indice++) {
    const rodadasDaFase = Array.from(
      { length: config.partidasPorConfronto },
      (_, perna) => rodadaBase + indice * config.partidasPorConfronto + perna + 1,
    );
    const vencedores: number[] = [];
    const perdedores: number[] = [];
    for (const confronto of fase.confrontos) {
      if (confronto.bye) {
        vencedores.push(confronto.casaId);
        continue;
      }
      const vencedor = vencedorPelasPernas(
        partidas,
        rodadasDaFase,
        confronto.casaId,
        confronto.foraId!,
      );
      if (vencedor === null) return null;
      vencedores.push(vencedor);
      perdedores.push(vencedor === confronto.casaId ? confronto.foraId! : confronto.casaId);
    }
    perdedoresPorFase.push(perdedores);
    if (indice >= config.totalDeFases - 1) {
      campeao = vencedores[0] ?? null;
      break;
    }
    const proxima = montarFaseSeguinte(vencedores, formato, indice, config.totalDeFases);
    if (!proxima) return null;
    fase = proxima;
  }
  if (campeao === null) return null;

  const posicaoRegular = new Map(
    classificacaoRegular.map((linha, indice) => [linha.clubeId, indice]),
  );
  const perdedoresOrdenados = [...perdedoresPorFase]
    .reverse()
    .flatMap((perdedores) =>
      [...perdedores].sort(
        (a, b) =>
          (posicaoRegular.get(a) ?? Number.MAX_SAFE_INTEGER) -
          (posicaoRegular.get(b) ?? Number.MAX_SAFE_INTEGER),
      ),
    );
  const topo = [campeao, ...perdedoresOrdenados];
  const jaNoTopo = new Set(topo);
  return [
    ...topo,
    ...classificacaoRegular.map((linha) => linha.clubeId).filter((id) => !jaNoTopo.has(id)),
  ];
}

/**
 * Vencedores do playoff de vagas (8.8-3): os perdedores das quartas saem do
 * ranking final com chave logo abaixo dos semifinalistas (posição regular
 * como desempate entre eles, mesma ordem da geração), e os confrontos são
 * decididos pelas partidas gravadas. Vazio sem playoff declarado ou com o
 * playoff incompleto — quem chama cai nas movimentações genéricas.
 */
export async function vencedoresDoPlayoffDeVagas(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  temporadaId: number,
  classificacaoRegular: readonly { clubeId: number }[],
): Promise<number[]> {
  const clubes = await clubeIdsDaTemporada(
    repositorios.competicoes,
    repositorios.participacoes,
    competicao.id,
    temporadaId,
  );
  const vagasCfg = configuracaoDoPlayoffDeVagas(competicao, clubes.length);
  const mata = configuracaoDePlayoffs(competicao, clubes.length);
  if (!vagasCfg || !mata) return [];
  const ordenacao = await ordenacaoFinalComChave(
    repositorios,
    competicao,
    temporadaId,
    classificacaoRegular,
  );
  if (!ordenacao) return [];
  const semifinalistas = clubesNaSemifinal(mata.participantes);
  const perdedoresQuartas = ordenacao.slice(
    semifinalistas,
    semifinalistas + vagasCfg.participantes,
  );
  if (perdedoresQuartas.length !== vagasCfg.participantes) return [];
  const confrontos = montarPlayoffDeVagas(perdedoresQuartas, vagasCfg.vagas, vagasCfg.formato);
  const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
  const rodadasVagas = Array.from(
    { length: vagasCfg.rodadas },
    (_, perna) => vagasCfg.rodadaBase + perna + 1,
  );
  const vencedores: number[] = [];
  for (const confronto of confrontos) {
    const vencedor = vencedorPelasPernas(
      partidas,
      rodadasVagas,
      confronto.casaId,
      confronto.foraId!,
    );
    if (vencedor === null) return [];
    vencedores.push(vencedor);
  }
  return vencedores;
}
