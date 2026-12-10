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
