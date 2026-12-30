import {
  calcularClassificacao,
  type LinhaClassificacao,
  type ResultadoJogo,
} from "../../core/competicoes/classificacao";
import type { Partida } from "../../core/modelos/partida";
import type { TipoCompeticao } from "../../core/modelos/competicao";

/** Seção principal da tela de competições conforme o formato da competição. */
export type SecaoDaCompeticao = "tabela" | "grupos" | "playoffs" | "chave" | "suico";

export function secaoDaCompeticao(
  tipo: TipoCompeticao,
  formatoId: string | null | undefined,
): SecaoDaCompeticao {
  const formato = formatoId ?? "";
  if (formato.includes("grupos")) {
    return "grupos";
  }
  if (formato.includes("playoff") && formato.startsWith("hibrido")) return "playoffs";
  if (formato === "copa-suico" || formato === "copa-fase-de-liga" || formato === "sistema-suico")
    return "suico";
  if (tipo === "COPA") return "chave";
  return "tabela";
}

export interface GrupoParaMostrar {
  nome: string;
  clubes: string[];
  classificacao: LinhaClassificacao[];
  jogos: number;
}

/** Monta os grupos (com tabela parcial) a partir das partidas já jogadas. */
export function montarGruposParaMostrar(
  partidas: readonly Partida[],
  grupos: readonly { nome: string; clubes: readonly number[] }[],
  nomesDosClubes: ReadonlyMap<number, string>,
): GrupoParaMostrar[] {
  const nomeClube = (id: number) => nomesDosClubes.get(id) ?? `Clube ${id}`;
  const resultados: ResultadoJogo[] = partidas
    .filter((p) => p.status === "FINALIZADA" && p.golsMandante !== null && p.golsVisitante !== null)
    .map((p) => ({
      casa: p.mandanteId,
      fora: p.visitanteId,
      golsCasa: p.golsMandante!,
      golsFora: p.golsVisitante!,
    }));
  return grupos.map((grupo) => {
    const doGrupo = new Set(grupo.clubes);
    const jogosDoGrupo = resultados.filter((r) => doGrupo.has(r.casa) && doGrupo.has(r.fora));
    return {
      nome: grupo.nome,
      clubes: grupo.clubes.map(nomeClube),
      classificacao: calcularClassificacao(grupo.clubes, jogosDoGrupo),
      jogos: jogosDoGrupo.length,
    };
  });
}

/**
 * Chave de playoffs a partir das partidas por rodada eliminatória:
 * a última fase é a final; as anteriores derivam o nome pelo total.
 * Com ida e volta (8.4-5) cada confronto ocupa `partidasPorConfronto`
 * rodadas consecutivas (uma perna por rodada) — as pernas são agrupadas
 * numa fase só, com o placar agregado do lado do mandante do primeiro jogo
 * (mesma convenção da chave da copa).
 * Com play-in (8.4-7) as primeiras `rodadasDoPlayIn` rodadas são a fase
 * "Play-in" (jogo único) e as pernas da chave contam a partir daí.
 * Com playoff de vagas (8.8-3) as últimas `rodadasDoPlayoffDeVagas` rodadas
 * são a fase "Playoffs de acesso", depois da final.
 * Pressupõe rodadas contíguas a partir do play-in/chave — a invariante da
 * geração progressiva, que só agenda a rodada seguinte após fechar a atual.
 */
export function montarPlayoffsParaMostrar(
  partidas: readonly Partida[],
  nomesDosClubes: ReadonlyMap<number, string>,
  partidasPorConfronto: number = 1,
  rodadasDoPlayIn: number = 0,
  rodadasDoPlayoffDeVagas: number = 0,
  rodadasEsperadasDaChave?: number,
): FaseParaMostrar[] {
  const nomeClube = (id: number) => nomesDosClubes.get(id) ?? `Clube ${id}`;
  const ordenadas = [...partidas].sort((a, b) => a.rodada - b.rodada || a.id - b.id);
  const rodadasOrdenadas = [...new Set(ordenadas.map((p) => p.rodada))].sort((a, b) => a - b);
  const indiceDaRodada = new Map(rodadasOrdenadas.map((rodada, indice) => [rodada, indice]));
  const pernasPorFase = Math.max(1, partidasPorConfronto);
  // Playoff de vagas só ocupa as rodadas ALÉM da chave esperada: antes de ele
  // ser gerado, a final mantém o nome (a subtração cega deslocaria tudo).
  const rodadasVagasEfetivas = Math.min(
    rodadasDoPlayoffDeVagas,
    Math.max(
      0,
      rodadasOrdenadas.length -
        rodadasDoPlayIn -
        (rodadasEsperadasDaChave ??
          rodadasOrdenadas.length - rodadasDoPlayIn - rodadasDoPlayoffDeVagas),
    ),
  );
  const rodadasDaChave = Math.max(
    0,
    rodadasOrdenadas.length - rodadasDoPlayIn - rodadasVagasEfetivas,
  );
  const totalDeFases = Math.ceil(rodadasDaChave / pernasPorFase);

  const porFase = new Map<number, Map<string, ConfrontoParaMostrar>>();
  const agregado = new Map<string, { a: number; b: number }>();
  const mandanteDoConfronto = new Map<string, number>();
  for (const partida of ordenadas) {
    const ordinal = indiceDaRodada.get(partida.rodada)!;
    const indiceFase =
      ordinal < rodadasDoPlayIn
        ? -1
        : ordinal >= rodadasDoPlayIn + rodadasDaChave
          ? totalDeFases
          : Math.floor((ordinal - rodadasDoPlayIn) / pernasPorFase);
    const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
    const chaveAgregado = `${indiceFase}:${chave}`;
    const porConfronto = porFase.get(indiceFase) ?? new Map<string, ConfrontoParaMostrar>();
    let confronto = porConfronto.get(chave);
    if (!confronto) {
      confronto = {
        mandante: nomeClube(partida.mandanteId),
        visitante: nomeClube(partida.visitanteId),
        agregado: null,
        jogos: [],
      };
      porConfronto.set(chave, confronto);
      mandanteDoConfronto.set(chaveAgregado, partida.mandanteId);
    }
    const placar =
      partida.golsMandante !== null && partida.golsVisitante !== null
        ? `${partida.golsMandante} x ${partida.golsVisitante}`
        : "—";
    confronto.jogos.push({
      mandante: nomeClube(partida.mandanteId),
      visitante: nomeClube(partida.visitanteId),
      placar,
      data: partida.data,
    });
    if (partida.golsMandante !== null && partida.golsVisitante !== null) {
      const soma = agregado.get(chaveAgregado) ?? { a: 0, b: 0 };
      if (partida.mandanteId === mandanteDoConfronto.get(chaveAgregado)) {
        soma.a += partida.golsMandante;
        soma.b += partida.golsVisitante;
      } else {
        soma.a += partida.golsVisitante;
        soma.b += partida.golsMandante;
      }
      agregado.set(chaveAgregado, soma);
      confronto.agregado = `${soma.a} x ${soma.b}`;
    }
    porFase.set(indiceFase, porConfronto);
  }

  return [...porFase.entries()]
    .sort(([a], [b]) => a - b)
    .map(([indiceFase, confrontos]) => {
      if (indiceFase === -1) {
        return { nome: "Play-in", confrontos: [...confrontos.values()] };
      }
      if (indiceFase >= totalDeFases) {
        return { nome: "Playoffs de acesso", confrontos: [...confrontos.values()] };
      }
      return {
        nome: nomeDaFaseGenerica(indiceFase, totalDeFases),
        confrontos: [...confrontos.values()],
      };
    });
}

export interface JogoDaRodada {
  partidaId: number;
  mandante: string;
  visitante: string;
  golsMandante: number;
  golsVisitante: number;
}

export interface RodadaDeResultados {
  rodada: number;
  jogos: JogoDaRodada[];
}

/**
 * Resumo leve para a lista da tela de competições (8.7-2): só nome e tipo —
 * o detalhe completo (tabela/resultados/artilharia) é montado sob demanda,
 * apenas para a competição selecionada.
 */
export interface ResumoCompeticao {
  nome: string;
  ehCopa: boolean;
}

/** Uma liga pronta para a tela de competições: tabela + resultados por rodada + artilharia. */
export interface LigaParaMostrar {
  nome: string;
  classificacao: LinhaClassificacao[];
  rodadas: RodadaDeResultados[];
  artilharia: ArtilheiroParaMostrar[];
  cartoes: CartonadoParaMostrar[];
  /** Presente só na Copa: chave por fases. */
  copa?: FaseParaMostrar[];
  /** Seção principal conforme o formato (tabela/grupos/playoffs/chave/suíço). */
  secao?: SecaoDaCompeticao;
  /** Grupos com tabela parcial (formatos com fase de grupos). */
  grupos?: GrupoParaMostrar[];
  /** Chave de playoffs/híbridos, quando o formato tem fase eliminatória pós-liga. */
  playoffs?: FaseParaMostrar[];
}

export interface FaseParaMostrar {
  nome: string;
  confrontos: ConfrontoParaMostrar[];
}

export interface ConfrontoParaMostrar {
  mandante: string;
  visitante: string;
  /** Placar agregado do confronto (null = ainda não jogado). */
  agregado: string | null;
  jogos: { mandante: string; visitante: string; placar: string; data: string }[];
}

export interface ArtilheiroParaMostrar {
  nome: string;
  clube: string;
  gols: number;
}

export interface CartonadoParaMostrar {
  nome: string;
  clube: string;
  amarelos: number;
  vermelhos: number;
}

/**
 * Agrupa as partidas finalizadas da temporada por rodada (em ordem crescente),
 * já com os nomes dos clubes resolvidos. Partida agendada ou sem placar fica de fora.
 */
const NOMES_DAS_FASES: Record<number, string> = {
  1: "1ª fase",
  2: "Oitavas de final",
  3: "Quartas de final",
  4: "Semifinais",
  5: "Final",
};

/** Nome de uma fase da copa genérica pelo seu índice e o total de fases da chave. */
export function nomeDaFaseGenerica(indice: number, totalDeFases: number): string {
  const restantes = totalDeFases - indice;
  if (restantes === 1) return "Final";
  if (restantes === 2) return "Semifinais";
  if (restantes === 3) return "Quartas de final";
  if (restantes === 4) return "Oitavas de final";
  if (restantes === 5) return "Rodada de 32";
  if (restantes === 6) return "Rodada de 64";
  return `Rodada de ${2 ** restantes}`;
}

/** Monta a chave da Copa por fases (confrontos com agregado), já com nomes resolvidos. */
export function montarChaveDaCopa(
  partidas: readonly Partida[],
  nomesDosClubes: ReadonlyMap<number, string>,
): FaseParaMostrar[] {
  const nomeClube = (id: number) => nomesDosClubes.get(id) ?? `Clube ${id}`;
  const porFase = new Map<number, Map<string, ConfrontoParaMostrar>>();
  const agregado = new Map<string, { a: number; b: number }>();

  for (const partida of partidas) {
    const chave = [partida.mandanteId, partida.visitanteId].sort((x, y) => x - y).join("-");
    const porConfronto = porFase.get(partida.rodada) ?? new Map<string, ConfrontoParaMostrar>();
    let confronto = porConfronto.get(chave);
    if (!confronto) {
      confronto = {
        mandante: nomeClube(partida.mandanteId),
        visitante: nomeClube(partida.visitanteId),
        agregado: null,
        jogos: [],
      };
      porConfronto.set(chave, confronto);
    }
    const placar =
      partida.golsMandante !== null && partida.golsVisitante !== null
        ? `${partida.golsMandante} x ${partida.golsVisitante}`
        : "—";
    confronto.jogos.push({
      mandante: nomeClube(partida.mandanteId),
      visitante: nomeClube(partida.visitanteId),
      placar,
      data: partida.data,
    });

    if (partida.golsMandante !== null && partida.golsVisitante !== null) {
      const soma = agregado.get(chave) ?? { a: 0, b: 0 };
      // Agregado contado do lado do mandante do primeiro jogo.
      const mandanteDoConfronto = confronto.mandante;
      if (nomeClube(partida.mandanteId) === mandanteDoConfronto) {
        soma.a += partida.golsMandante;
        soma.b += partida.golsVisitante;
      } else {
        soma.a += partida.golsVisitante;
        soma.b += partida.golsMandante;
      }
      agregado.set(chave, soma);
      confronto.agregado = `${soma.a} x ${soma.b}`;
    }
    porFase.set(partida.rodada, porConfronto);
  }

  const totalDeFases = Math.max(0, ...porFase.keys());
  const clubesPorRodada = new Map<number, Set<number>>();
  for (const partida of partidas) {
    const clubes = clubesPorRodada.get(partida.rodada) ?? new Set<number>();
    clubes.add(partida.mandanteId).add(partida.visitanteId);
    clubesPorRodada.set(partida.rodada, clubes);
  }
  return [...porFase.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rodada, confrontos]) => {
      // Rodada com menos clubes que a chave teórica (2^restantes) é preliminar
      // (copa nacional: inferiores antes da chave; genérica: byes da abertura).
      const restantes = totalDeFases - rodada + 1;
      const clubesNaRodada = clubesPorRodada.get(rodada)?.size ?? 0;
      const nome =
        totalDeFases > 5 && clubesNaRodada < 2 ** restantes
          ? `Preliminar (${clubesNaRodada} clubes)`
          : totalDeFases > 5
            ? nomeDaFaseGenerica(rodada - 1, totalDeFases)
            : (NOMES_DAS_FASES[rodada] ?? nomeDaFaseGenerica(rodada - 1, totalDeFases));
      return { nome, confrontos: [...confrontos.values()] };
    });
}

export function agruparResultados(
  partidas: readonly Partida[],
  nomesDosClubes: ReadonlyMap<number, string>,
): RodadaDeResultados[] {
  const porRodada = new Map<number, JogoDaRodada[]>();
  for (const partida of partidas) {
    if (
      partida.status !== "FINALIZADA" ||
      partida.golsMandante === null ||
      partida.golsVisitante === null
    ) {
      continue;
    }
    const jogos = porRodada.get(partida.rodada) ?? [];
    jogos.push({
      partidaId: partida.id,
      mandante: nomesDosClubes.get(partida.mandanteId) ?? `Clube ${partida.mandanteId}`,
      visitante: nomesDosClubes.get(partida.visitanteId) ?? `Clube ${partida.visitanteId}`,
      golsMandante: partida.golsMandante,
      golsVisitante: partida.golsVisitante,
    });
    porRodada.set(partida.rodada, jogos);
  }
  return [...porRodada.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rodada, jogos]) => ({ rodada, jogos }));
}
