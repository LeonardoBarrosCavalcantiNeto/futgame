import { calcularFadiga } from "../core/fadiga/fadiga";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";

/**
 * Fadiga atual de cada jogador do clube, derivada dos eventos das partidas
 * recentes da temporada (mesma fonte da minutagem): quem jogou os 90' nas
 * últimas rodadas entra cansado; quem ficou de fora, recupera.
 */
export async function fadigaDoElenco(
  partidas: PartidaRepositorio,
  temporadaId: number,
  clubeId: number,
): Promise<Map<number, number>> {
  const daTemporada = await partidas.listarDaTemporada(temporadaId);
  const doClube = daTemporada
    .filter(
      (p) => p.status === "FINALIZADA" && (p.mandanteId === clubeId || p.visitanteId === clubeId),
    )
    .sort((a, b) => a.rodada - b.rodada || a.id - b.id);

  const porJogador = new Map<number, { rodada: number; minutos: number }[]>();
  for (const partida of doClube) {
    const eventos = await partidas.listarEventos(partida.id);
    const minutosPorJogador = new Map<number, number>();
    for (const evento of eventos) {
      if (evento.jogadorId === null || evento.clubeId !== clubeId) continue;
      const peso = evento.tipo === "SUBSTITUICAO" ? 30 : 45;
      minutosPorJogador.set(
        evento.jogadorId,
        (minutosPorJogador.get(evento.jogadorId) ?? 0) + peso,
      );
    }
    for (const [jogadorId, minutos] of minutosPorJogador) {
      const lista = porJogador.get(jogadorId) ?? [];
      lista.push({ rodada: partida.rodada, minutos });
      porJogador.set(jogadorId, lista);
    }
  }

  const fadiga = new Map<number, number>();
  for (const [jogadorId, minim] of porJogador) {
    fadiga.set(jogadorId, calcularFadiga(minim));
  }
  return fadiga;
}
