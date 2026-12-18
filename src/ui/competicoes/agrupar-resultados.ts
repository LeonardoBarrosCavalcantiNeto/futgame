import type { LinhaClassificacao } from "../../core/competicoes/classificacao";
import type { Partida } from "../../core/modelos/partida";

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

/** Uma liga pronta para a tela de competições: tabela + resultados por rodada + artilharia. */
export interface LigaParaMostrar {
  nome: string;
  classificacao: LinhaClassificacao[];
  rodadas: RodadaDeResultados[];
  artilharia: ArtilheiroParaMostrar[];
  cartoes: CartonadoParaMostrar[];
  /** Presente só na Copa: chave por fases. */
  copa?: FaseParaMostrar[];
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
  return [...porFase.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rodada, confrontos]) => ({
      nome:
        totalDeFases > 5
          ? nomeDaFaseGenerica(rodada - 1, totalDeFases)
          : (NOMES_DAS_FASES[rodada] ?? nomeDaFaseGenerica(rodada - 1, totalDeFases)),
      confrontos: [...confrontos.values()],
    }));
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
