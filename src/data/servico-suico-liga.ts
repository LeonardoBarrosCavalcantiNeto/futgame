import type { CalendarioTemporada } from "../core/calendario/calendario-temporada";
import type { MandosDoClube } from "../core/competicoes/suico";
import {
  classificacaoSuica,
  enfrentadosDosJogos,
  parearRodadaSuica,
} from "../core/competicoes/suico";
import type { Competicao } from "../core/modelos/competicao";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import { configuracaoDoSuico, type RepositoriosDaTemporada } from "./servico-temporada";

/**
 * Geração progressiva das rodadas suíças (8.4-4): a abertura agenda só a
 * rodada 1; cada rodada seguinte é pareada quando a anterior termina —
 * classificação atual do suíço, pares já enfrentados fora e mando de quem
 * menos jogou em casa (`suico.ts`). Reconstrução determinística a partir dos
 * resultados gravados: chamar de novo não duplica nem muda o pareamento.
 * Codificação no banco: `rodada` é a rodada suíça (1..rodadas declaradas).
 */
export async function gerarRodadaSeguinteDoSuico(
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
  const config = configuracaoDoSuico(competicao, clubes.length);
  if (!config) return null;

  const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
  if (partidas.length === 0) return null; // a rodada 1 é da abertura

  const ultima = Math.max(...partidas.map((p) => p.rodada));
  if (ultima >= config.rodadas) return null;
  const daUltima = partidas.filter((p) => p.rodada === ultima);
  if (daUltima.some((p) => p.status !== "FINALIZADA")) return null;

  const finalizadas = partidas.filter((p) => p.status === "FINALIZADA");
  const resultados = finalizadas.map((p) => ({
    casa: p.mandanteId,
    fora: p.visitanteId,
    golsCasa: p.golsMandante ?? 0,
    golsFora: p.golsVisitante ?? 0,
  }));
  const ordem = classificacaoSuica(clubes, resultados).map((linha) => linha.clubeId);
  const mandos = new Map<number, MandosDoClube>();
  for (const partida of finalizadas) {
    const casa = mandos.get(partida.mandanteId) ?? { casa: 0, fora: 0 };
    casa.casa += 1;
    mandos.set(partida.mandanteId, casa);
    const fora = mandos.get(partida.visitanteId) ?? { casa: 0, fora: 0 };
    fora.fora += 1;
    mandos.set(partida.visitanteId, fora);
  }

  const rodada = ultima + 1;
  const data = calendario.datasDasRodadas[rodada - 1];
  if (!data) {
    throw new Error(
      `Falta a data da rodada ${rodada} do suíço de ${competicao.nome} no calendário.`,
    );
  }
  const confrontos = parearRodadaSuica(ordem, enfrentadosDosJogos(resultados), mandos);
  await repositorios.partidas.inserirCalendario(
    temporadaId,
    confrontos.map((confronto) => ({
      rodada,
      data,
      mandanteId: confronto.casa,
      visitanteId: confronto.fora,
    })),
  );
  return rodada;
}
