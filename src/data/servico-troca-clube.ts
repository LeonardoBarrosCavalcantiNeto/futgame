import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import type { RepositoriosDaTemporada, TemporadaIniciada } from "./servico-temporada";

/**
 * Troca de clube do treinador (9.21): o save passa a apontar para outro clube
 * já existente no mundo. Sem mercado de treinadores nem janela: o novo clube
 * precisa estar disputando uma das temporadas em andamento e nenhum dos dois
 * clubes pode ter partida vencida e não jogada (a pendente do clube de origem
 * seria abandonada; a do destino viraria compromisso imediato sem escolha).
 * Quem chama recarrega a carreira a partir do save atualizado.
 */
export async function trocarDeClube(
  banco: Banco,
  repositorios: RepositoriosDaTemporada,
  temporadas: readonly TemporadaIniciada[],
  clubeAtualId: number,
  dataJogo: string,
  novoClubeId: number,
): Promise<void> {
  if (novoClubeId === clubeAtualId) {
    throw new Error("Você já treina esse clube.");
  }
  const destino = await clubeRepositorio.buscarPorId(novoClubeId, banco);
  if (!destino) throw new Error("Clube de destino não encontrado.");

  // Participação registrada (formato 2) ou o atalho legado `clubes.competicao_id`
  // (formato 1, sem etapas/participações) — os dois vínculos valem.
  let participa = false;
  for (const { temporada } of temporadas) {
    const participacoes = await repositorios.participacoes.listarDaTemporada(temporada.id);
    if (participacoes.some((p) => p.clubeId === novoClubeId)) {
      participa = true;
      break;
    }
  }
  if (!participa) {
    const linhas = await banco.select<{ competicao_id: number | null }[]>(
      "SELECT competicao_id FROM clubes WHERE id = $1",
      [novoClubeId],
    );
    participa = temporadas.some((t) => t.temporada.competicaoId === linhas[0]?.competicao_id);
  }
  if (!participa) {
    throw new Error(`${destino.nome} não está disputando nenhuma competição nesta temporada.`);
  }

  for (const clubeId of [clubeAtualId, novoClubeId]) {
    if (await partidaPendenteEmQualquerCompeticao(repositorios, clubeId, dataJogo)) {
      throw new Error("Jogue ou simule a partida pendente antes de trocar de clube.");
    }
  }

  await banco.execute("UPDATE saves SET clube_id = $1, atualizado_em = $2", [
    novoClubeId,
    new Date().toISOString(),
  ]);
}
