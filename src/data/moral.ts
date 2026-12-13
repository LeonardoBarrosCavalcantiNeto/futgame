import { calcularMoral, salarioEsperadoPeloOvr } from "../core/moral/moral";
import type { Jogador } from "../core/modelos/jogador";
import { minutagemDaTemporada } from "./desenvolvimento";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";

/** Último resultado do clube na temporada: "V" (vitória), "E" (empate), "D" (derrota) ou null. */
export async function ultimoResultadoDoClube(
  partidas: PartidaRepositorio,
  temporadaId: number,
  clubeId: number,
): Promise<"V" | "E" | "D" | null> {
  const daTemporada = await partidas.listarDaTemporada(temporadaId);
  const jogadas = daTemporada
    .filter(
      (p) => p.status === "FINALIZADA" && (p.mandanteId === clubeId || p.visitanteId === clubeId),
    )
    .sort((a, b) => a.rodada - b.rodada || a.id - b.id);
  const ultima = jogadas[jogadas.length - 1];
  if (!ultima || ultima.golsMandante === null || ultima.golsVisitante === null) return null;
  const meusGols = ultima.mandanteId === clubeId ? ultima.golsMandante : ultima.golsVisitante;
  const golsDeles = ultima.mandanteId === clubeId ? ultima.golsVisitante : ultima.golsMandante;
  if (meusGols > golsDeles) return "V";
  if (meusGols < golsDeles) return "D";
  return "E";
}

/** Moral de cada jogador do elenco (0–100), derivada de minutagem, último resultado e salário. */
export async function moralDoElenco(
  partidas: PartidaRepositorio,
  temporadaId: number,
  clubeId: number,
  elenco: readonly Jogador[],
): Promise<Map<number, number>> {
  const [minutos, ultimo] = await Promise.all([
    minutagemDaTemporada(partidas, temporadaId),
    ultimoResultadoDoClube(partidas, temporadaId, clubeId),
  ]);
  const moral = new Map<number, number>();
  for (const jogador of elenco) {
    moral.set(
      jogador.id,
      calcularMoral({
        jogador,
        minutosNaTemporada: minutos.get(jogador.id) ?? 0,
        ultimoResultado: ultimo,
        salarioEsperado: salarioEsperadoPeloOvr(jogador),
      }),
    );
  }
  return moral;
}
