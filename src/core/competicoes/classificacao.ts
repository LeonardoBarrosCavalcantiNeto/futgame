import { Aleatorio } from "../aleatorio";
import type { CriterioDeDesempate } from "./mundial";

export interface ResultadoJogo {
  casa: number;
  fora: number;
  golsCasa: number;
  golsFora: number;
}

export interface LinhaClassificacao {
  posicao: number;
  clubeId: number;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  golsPro: number;
  golsContra: number;
  saldo: number;
  pontos: number;
}

export const PONTOS_VITORIA = 3;
export const PONTOS_EMPATE = 1;

type Linha = Omit<LinhaClassificacao, "posicao">;

function linhaVazia(clubeId: number): Linha {
  return {
    clubeId,
    jogos: 0,
    vitorias: 0,
    empates: 0,
    derrotas: 0,
    golsPro: 0,
    golsContra: 0,
    saldo: 0,
    pontos: 0,
  };
}

function registrar(
  linha: Linha,
  golsPro: number,
  golsContra: number,
  pontosVitoria = PONTOS_VITORIA,
  pontosEmpate = PONTOS_EMPATE,
  pontosDerrota = 0,
): void {
  linha.jogos += 1;
  linha.golsPro += golsPro;
  linha.golsContra += golsContra;
  linha.saldo = linha.golsPro - linha.golsContra;
  if (golsPro > golsContra) {
    linha.vitorias += 1;
    linha.pontos += pontosVitoria;
  } else if (golsPro === golsContra) {
    linha.empates += 1;
    linha.pontos += pontosEmpate;
  } else {
    linha.derrotas += 1;
    linha.pontos += pontosDerrota;
  }
}

function acumular(clubes: readonly number[], jogos: readonly ResultadoJogo[]): Map<number, Linha> {
  const linhas = new Map(clubes.map((id) => [id, linhaVazia(id)] as const));
  for (const jogo of jogos) {
    const casa = linhas.get(jogo.casa);
    const fora = linhas.get(jogo.fora);
    if (!casa || !fora) {
      throw new Error(
        `O jogo ${jogo.casa} x ${jogo.fora} cita um clube que não está na competição.`,
      );
    }
    registrar(casa, jogo.golsCasa, jogo.golsFora);
    registrar(fora, jogo.golsFora, jogo.golsCasa);
  }
  return linhas;
}

/** Como `acumular`, com pontos por resultado do regulamento (3/1/0 por padrão). */
function acumularComPontos(
  clubes: readonly number[],
  jogos: readonly ResultadoJogo[],
  pontosVitoria: number,
  pontosEmpate: number,
  pontosDerrota: number,
): Linha[] {
  const linhas = new Map(clubes.map((id) => [id, linhaVazia(id)] as const));
  for (const jogo of jogos) {
    const casa = linhas.get(jogo.casa);
    const fora = linhas.get(jogo.fora);
    if (!casa || !fora) {
      throw new Error(
        `O jogo ${jogo.casa} x ${jogo.fora} cita um clube que não está na competição.`,
      );
    }
    registrar(casa, jogo.golsCasa, jogo.golsFora, pontosVitoria, pontosEmpate, pontosDerrota);
    registrar(fora, jogo.golsFora, jogo.golsCasa, pontosVitoria, pontosEmpate, pontosDerrota);
  }
  return [...linhas.values()];
}

/** Pontos, vitórias, saldo e gols pró, nessa ordem. Zero significa empate em todos eles. */
function compararPrincipal(a: Linha, b: Linha): number {
  return (
    b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo || b.golsPro - a.golsPro
  );
}

/** Pontos que cada clube do grupo fez só nos jogos disputados entre os clubes do grupo. */
function pontosNoConfrontoDireto(
  grupo: readonly Linha[],
  jogos: readonly ResultadoJogo[],
): Map<number, number> {
  const ids = new Set(grupo.map((linha) => linha.clubeId));
  const pontos = new Map<number, number>(grupo.map((linha) => [linha.clubeId, 0] as const));
  const somar = (id: number, ganhos: number): void => {
    pontos.set(id, (pontos.get(id) ?? 0) + ganhos);
  };

  for (const jogo of jogos) {
    if (!ids.has(jogo.casa) || !ids.has(jogo.fora)) continue;
    if (jogo.golsCasa > jogo.golsFora) {
      somar(jogo.casa, PONTOS_VITORIA);
    } else if (jogo.golsCasa < jogo.golsFora) {
      somar(jogo.fora, PONTOS_VITORIA);
    } else {
      somar(jogo.casa, PONTOS_EMPATE);
      somar(jogo.fora, PONTOS_EMPATE);
    }
  }
  return pontos;
}

/**
 * Tabela de classificação de uma competição de pontos corridos.
 * Desempate: pontos, vitórias, saldo, gols pró, confronto direto (entre os empatados)
 * e, por fim, o menor id do clube (ordem estável). Cartões e sorteio ficam para depois.
 */
export function calcularClassificacao(
  clubes: readonly number[],
  jogos: readonly ResultadoJogo[],
): LinhaClassificacao[] {
  const ordenadas = [...acumular(clubes, jogos).values()].sort(
    (a, b) => compararPrincipal(a, b) || a.clubeId - b.clubeId,
  );

  const grupos: Linha[][] = [];
  for (const linha of ordenadas) {
    const ultimo = grupos[grupos.length - 1];
    const referencia = ultimo?.[0];
    if (ultimo && referencia && compararPrincipal(referencia, linha) === 0) {
      ultimo.push(linha);
    } else {
      grupos.push([linha]);
    }
  }

  const resultado: Linha[] = [];
  for (const grupo of grupos) {
    if (grupo.length > 1) {
      const diretos = pontosNoConfrontoDireto(grupo, jogos);
      grupo.sort(
        (a, b) =>
          (diretos.get(b.clubeId) ?? 0) - (diretos.get(a.clubeId) ?? 0) || a.clubeId - b.clubeId,
      );
    }
    resultado.push(...grupo);
  }

  return resultado.map((linha, indice) => ({ posicao: indice + 1, ...linha }));
}

export interface CriterioOrdenado {
  criterio: CriterioDeDesempate;
  /** Padrão: desc, exceto cartões/sorteio (asc = menos/primeiro vence). */
  direcao?: "desc" | "asc";
}

export interface ExtrasDeClassificacao {
  cartoesPorClube?: ReadonlyMap<number, { amarelos: number; vermelhos: number }>;
  coeficientesPorClube?: ReadonlyMap<number, number>;
  seedSorteio?: number;
  /** Pontos por resultado do regulamento (padrão 3/1/0). */
  pontosVitoria?: number;
  pontosEmpate?: number;
  pontosDerrota?: number;
}

type LinhaComExtras = Linha & {
  golsFora: number;
  cartoesAmarelos: number;
  cartoesVermelhos: number;
  coeficiente: number;
  chaveSorteio: number;
};

/**
 * Classificação por lista ordenada de critérios configuráveis (task 7.5):
 * desempates são uma sequência aplicada em ordem — confronto direto vira
 * mini-tabela entre os empatados até aquele ponto; cartões, coeficiente e
 * sorteio (por seed) entram quando o regulamento os declara. Sem critério
 * de confronto direto na lista, empates restantes caem no menor id.
 */
export function calcularClassificacaoPorRegras(
  clubes: readonly number[],
  jogos: readonly ResultadoJogo[],
  criterios: readonly CriterioOrdenado[],
  extras: ExtrasDeClassificacao = {},
): LinhaClassificacao[] {
  const golsFora = new Map<number, number>(clubes.map((id) => [id, 0]));
  for (const jogo of jogos) {
    golsFora.set(jogo.fora, (golsFora.get(jogo.fora) ?? 0) + jogo.golsFora);
  }
  const aleatorioSorteio = new Aleatorio(extras.seedSorteio ?? 1);
  const chavesSorteio = new Map<number, number>(
    [...clubes].sort((a, b) => a - b).map((id) => [id, aleatorioSorteio.proximo()]),
  );

  const ordenadas: LinhaComExtras[] = acumularComPontos(
    clubes,
    jogos,
    extras.pontosVitoria ?? PONTOS_VITORIA,
    extras.pontosEmpate ?? PONTOS_EMPATE,
    extras.pontosDerrota ?? 0,
  ).map((linha) => ({
    ...linha,
    golsFora: golsFora.get(linha.clubeId) ?? 0,
    cartoesAmarelos: extras.cartoesPorClube?.get(linha.clubeId)?.amarelos ?? 0,
    cartoesVermelhos: extras.cartoesPorClube?.get(linha.clubeId)?.vermelhos ?? 0,
    coeficiente: extras.coeficientesPorClube?.get(linha.clubeId) ?? 0,
    chaveSorteio: chavesSorteio.get(linha.clubeId) ?? 0,
  }));

  const valorDe = (linha: LinhaComExtras, criterio: CriterioDeDesempate): number => {
    switch (criterio) {
      case "pontos":
        return linha.pontos;
      case "vitorias":
        return linha.vitorias;
      case "saldo-gols":
        return linha.saldo;
      case "gols-marcados":
        return linha.golsPro;
      case "gols-fora":
        return linha.golsFora;
      case "cartoes-vermelhos":
        return linha.cartoesVermelhos;
      case "cartoes-amarelos":
        return linha.cartoesAmarelos;
      case "coeficiente":
        return linha.coeficiente;
      case "sorteio":
        return linha.chaveSorteio;
      default:
        return 0;
    }
  };
  const direcaoDe = (criterio: CriterioDeDesempate, direcao?: "desc" | "asc"): "desc" | "asc" => {
    if (direcao) return direcao;
    return criterio.startsWith("cartoes") || criterio === "sorteio" ? "asc" : "desc";
  };

  // Comparador lexicográfico: o primeiro critério que difere decide; os
  // seguintes só desempatam quem empatou em todos os anteriores. O confronto
  // direto usa a mini-tabela do grupo empatado nos critérios anteriores a ele.
  const primeiroConfrontoDireto = criterios.findIndex((c) => c.criterio === "confronto-direto");
  const criteriosAnteriores = (
    primeiroConfrontoDireto >= 0 ? criterios.slice(0, primeiroConfrontoDireto) : []
  ).filter((c) => c.criterio !== "confronto-direto");
  const chaveDoGrupo = (linha: LinhaComExtras) =>
    criteriosAnteriores.map((c) => valorDe(linha, c.criterio)).join("|");

  const miniPorClube = new Map<number, { pontos: number; saldo: number; gols: number }>();
  if (primeiroConfrontoDireto >= 0) {
    const grupos = new Map<string, LinhaComExtras[]>();
    for (const linha of ordenadas) {
      const chave = chaveDoGrupo(linha);
      grupos.set(chave, [...(grupos.get(chave) ?? []), linha]);
    }
    for (const grupo of grupos.values()) {
      const ids = new Set(grupo.map((l) => l.clubeId));
      const mini = new Map<number, { pontos: number; saldo: number; gols: number }>(
        grupo.map((l) => [l.clubeId, { pontos: 0, saldo: 0, gols: 0 }]),
      );
      const pv = extras.pontosVitoria ?? PONTOS_VITORIA;
      const pe = extras.pontosEmpate ?? PONTOS_EMPATE;
      const pd = extras.pontosDerrota ?? 0;
      for (const jogo of jogos) {
        if (!ids.has(jogo.casa) || !ids.has(jogo.fora)) continue;
        const casa = mini.get(jogo.casa)!;
        const fora = mini.get(jogo.fora)!;
        casa.saldo += jogo.golsCasa - jogo.golsFora;
        fora.saldo += jogo.golsFora - jogo.golsCasa;
        casa.gols += jogo.golsCasa;
        fora.gols += jogo.golsFora;
        if (jogo.golsCasa > jogo.golsFora) {
          casa.pontos += pv;
          fora.pontos += pd;
        } else if (jogo.golsCasa < jogo.golsFora) {
          fora.pontos += pv;
          casa.pontos += pd;
        } else {
          casa.pontos += pe;
          fora.pontos += pe;
        }
      }
      for (const [clubeId, stats] of mini) miniPorClube.set(clubeId, stats);
    }
  }

  ordenadas.sort((a, b) => {
    for (const { criterio, direcao } of criterios) {
      const sinal = direcaoDe(criterio, direcao) === "desc" ? 1 : -1;
      if (criterio === "confronto-direto") {
        if (chaveDoGrupo(a) !== chaveDoGrupo(b)) continue;
        const ma = miniPorClube.get(a.clubeId);
        const mb = miniPorClube.get(b.clubeId);
        if (!ma || !mb) continue;
        const diferenca =
          sinal * (mb.pontos - ma.pontos) ||
          sinal * (mb.saldo - ma.saldo) ||
          sinal * (mb.gols - ma.gols);
        if (diferenca !== 0) return diferenca;
        continue;
      }
      const diferenca = sinal * (valorDe(b, criterio) - valorDe(a, criterio));
      if (diferenca !== 0) return diferenca;
    }
    return a.clubeId - b.clubeId;
  });

  return ordenadas.map((linha, indice) => ({
    posicao: indice + 1,
    clubeId: linha.clubeId,
    jogos: linha.jogos,
    vitorias: linha.vitorias,
    empates: linha.empates,
    derrotas: linha.derrotas,
    golsPro: linha.golsPro,
    golsContra: linha.golsContra,
    saldo: linha.saldo,
    pontos: linha.pontos,
  }));
}
