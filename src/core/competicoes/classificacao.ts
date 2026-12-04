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

function registrar(linha: Linha, golsPro: number, golsContra: number): void {
  linha.jogos += 1;
  linha.golsPro += golsPro;
  linha.golsContra += golsContra;
  linha.saldo = linha.golsPro - linha.golsContra;
  if (golsPro > golsContra) {
    linha.vitorias += 1;
    linha.pontos += PONTOS_VITORIA;
  } else if (golsPro === golsContra) {
    linha.empates += 1;
    linha.pontos += PONTOS_EMPATE;
  } else {
    linha.derrotas += 1;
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
