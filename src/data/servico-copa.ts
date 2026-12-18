import type { RepositoriosDaTemporada } from "./servico-temporada";
import { agendarPrimeiraFaseDaCopa } from "./servico-copa-generica";
import { configuracaoDaCopaDoAno, ordemDeEntradaDaCopa } from "./servico-copa-generica-config";

export const NOME_DA_COPA = "Copa do Brasil";

/**
 * Abre a Copa do ano (se ainda não existir) sobre o sistema genérico
 * (task 7.8): cria a competição COPA, a temporada e agenda a primeira fase
 * com entrada escalonada — clubes da Série A como primeiras sementes
 * (recebem byes até a chave fechar em potência de dois), Série B jogando
 * desde a fase preliminar. Idempotente, como antes.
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

  const clubesA = await repositorios.competicoes.listarIdsDosClubes(serieA.id);
  const clubesB = await repositorios.competicoes.listarIdsDosClubes(serieB.id);
  const participantesOrdenados = ordemDeEntradaDaCopa([clubesA, clubesB]);
  void seed;

  let copa = (await repositorios.competicoes.listar()).find(
    (c) => c.tipo === "COPA" && c.nome === NOME_DA_COPA,
  );
  if (!copa) {
    const id = await repositorios.competicoes.criar(NOME_DA_COPA, "COPA", null);
    copa = { id, nome: NOME_DA_COPA, tipo: "COPA", nivel: null };
  }

  const existente = await repositorios.temporadas.buscar(copa.id, ano);
  if (existente) return { competicaoId: copa.id, temporadaId: existente.id };

  const config = configuracaoDaCopaDoAno(ano, participantesOrdenados.length);
  const temporada = await repositorios.temporadas.criar(copa.id, ano);
  await agendarPrimeiraFaseDaCopa(repositorios, temporada.id, participantesOrdenados, config);

  return { competicaoId: copa.id, temporadaId: temporada.id };
}
