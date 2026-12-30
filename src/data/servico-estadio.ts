import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarEstadioRepositorio } from "./repositorios/estadio-repositorio";
import { criarFinancaRepositorio } from "./repositorios/financa-repositorio";

/**
 * Evolução de estádio (9.20): ampliar a capacidade declarada pagando do
 * saldo em caixa. Custo por lugar constante (provisório — calibração futura,
 * mesmo espírito do Marco 4). Obra com prazo/fases fica para o futuro.
 */

/** Custo por lugar novo (o ganho é bilheteria: público × 9 por jogo em casa). */
export const CUSTO_POR_LUGAR = 1000;
/** Limites por obra: nada de obras simbólicas nem dobrar o estádio de uma vez. */
export const LUGARES_MINIMOS_POR_OBRA = 100;
export const LUGARES_MAXIMOS_POR_OBRA = 20000;

export function custoDaExpansao(lugaresNovos: number): number {
  return lugaresNovos * CUSTO_POR_LUGAR;
}

export async function expandirEstadio(
  banco: Banco,
  clubeId: number,
  lugaresNovos: number,
  dataJogo: string,
): Promise<{ capacidadeNova: number; custo: number }> {
  if (!Number.isInteger(lugaresNovos) || lugaresNovos < LUGARES_MINIMOS_POR_OBRA) {
    throw new Error(`A obra precisa de pelo menos ${LUGARES_MINIMOS_POR_OBRA} lugares novos.`);
  }
  if (lugaresNovos > LUGARES_MAXIMOS_POR_OBRA) {
    throw new Error(`No máximo ${LUGARES_MAXIMOS_POR_OBRA} lugares por obra.`);
  }

  const clube = await clubeRepositorio.buscarPorId(clubeId, banco);
  if (!clube) throw new Error("Clube não encontrado.");
  if (!clube.estadioId) throw new Error("O clube não tem estádio declarado.");
  const estadio = await criarEstadioRepositorio(async () => banco).buscarPorId(
    clube.estadioId,
    banco,
  );
  if (!estadio?.capacidade || estadio.capacidade <= 0) {
    throw new Error("O estádio não tem capacidade declarada no pack — não é possível ampliar.");
  }

  const custo = custoDaExpansao(lugaresNovos);
  const financas = criarFinancaRepositorio(async () => banco);
  if ((await financas.saldoDoClube(clubeId)) < custo) {
    throw new Error(`Saldo em caixa insuficiente: a obra custa ${custo.toLocaleString("pt-BR")}.`);
  }

  await financas.lancar({
    clubeId,
    data: dataJogo,
    tipo: "DESPESA",
    categoria: "ESTADIO",
    valor: custo,
    descricao: `Ampliação do estádio ${estadio.nome}: +${lugaresNovos} lugares`,
  });
  const capacidadeNova = estadio.capacidade + lugaresNovos;
  await criarEstadioRepositorio(async () => banco).inserir(
    { ...estadio, capacidade: capacidadeNova },
    banco,
  );
  return { capacidadeNova, custo };
}
