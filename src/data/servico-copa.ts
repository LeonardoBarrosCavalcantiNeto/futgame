import { datasDaCopa, chaveamentoInicialDaCopa, partidasDaFase } from "../core/copa/chaveamento";
import type { RepositoriosDaTemporada } from "./servico-temporada";

export const NOME_DA_COPA = "Copa do Brasil";

/**
 * Abre a Copa do ano (se ainda não existir): cria a competição COPA, a temporada
 * e agenda a 1ª fase (Série B, jogo único). Série A entra nas oitavas.
 * Idempotente: se a temporada da Copa do ano já existe, não duplica nada.
 */
export async function abrirCopaDoAno(
  repositorios: RepositoriosDaTemporada,
  ano: number,
  seed: number,
): Promise<{ competicaoId: number; temporadaId: number } | null> {
  const ligas = (await repositorios.competicoes.listar()).filter((c) => c.tipo === "LIGA");
  const serieA = ligas.find((l) => l.nivel === 1);
  const serieB = ligas.find((l) => (l.nivel ?? 99) > 1);
  if (!serieA || !serieB) return null;

  let copa = (await repositorios.competicoes.listar()).find(
    (c) => c.tipo === "COPA" && c.nome === NOME_DA_COPA,
  );
  if (!copa) {
    const id = await repositorios.competicoes.criar(NOME_DA_COPA, "COPA", null);
    copa = { id, nome: NOME_DA_COPA, tipo: "COPA", nivel: null };
  }

  const existente = await repositorios.temporadas.buscar(copa.id, ano);
  if (existente) return { competicaoId: copa.id, temporadaId: existente.id };

  const clubesA = await repositorios.competicoes.listarIdsDosClubes(serieA.id);
  const clubesB = await repositorios.competicoes.listarIdsDosClubes(serieB.id);
  const { primeiraFase } = chaveamentoInicialDaCopa(clubesA, clubesB, seed + copa.id);
  const datas = datasDaCopa(ano);

  const temporada = await repositorios.temporadas.criar(copa.id, ano);
  const partidas = partidasDaFase("primeira", primeiraFase, datas.primeira).map((p) => ({
    rodada: 1,
    data: p.data,
    mandanteId: p.mandanteId,
    visitanteId: p.visitanteId,
  }));
  await repositorios.partidas.inserirCalendario(temporada.id, partidas);

  return { competicaoId: copa.id, temporadaId: temporada.id };
}
