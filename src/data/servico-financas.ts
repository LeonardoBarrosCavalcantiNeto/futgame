import {
  bilheteriaDoJogoComPublico,
  CUSTO_FIXO_PARTIDA,
  patrocinioMensal,
  premiacaoDoResultado,
} from "../core/financas/receitas";
import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { criarEstadioRepositorio } from "./repositorios/estadio-repositorio";
import { criarFinancaRepositorio } from "./repositorios/financa-repositorio";
import type { Partida } from "../core/modelos/partida";

/**
 * Lança as finanças de uma partida finalizada para os dois clubes:
 * bilheteria do mandante (receita), custo fixo dos dois (despesa) e
 * premiação de cada um pelo resultado.
 */
export async function lancarFinancasDaPartida(banco: Banco, partida: Partida): Promise<void> {
  const financas = criarFinancaRepositorio(async () => banco);
  if (partida.golsMandante === null || partida.golsVisitante === null) {
    throw new Error("Partida sem placar não tem finanças.");
  }
  const mandante = await clubeRepositorio.buscarPorId(partida.mandanteId, banco);
  const reputacaoMandante = mandante?.reputacao ?? 50;
  // Com capacidade declarada, a bilheteria sai do público esperado (9.11);
  // sem estádio/capacidade, mantém a fórmula por reputação.
  const estadio = mandante?.estadioId
    ? await criarEstadioRepositorio(async () => banco).buscarPorId(mandante.estadioId)
    : null;

  await financas.lancar({
    clubeId: partida.mandanteId,
    data: partida.data,
    tipo: "RECEITA",
    categoria: "BILHETERIA",
    valor: bilheteriaDoJogoComPublico(reputacaoMandante, estadio?.capacidade ?? null),
    descricao: `Bilheteria da partida ${partida.id}`,
  });
  await financas.lancar({
    clubeId: partida.mandanteId,
    data: partida.data,
    tipo: "DESPESA",
    categoria: "OPERACIONAL",
    valor: CUSTO_FIXO_PARTIDA,
    descricao: `Custo da partida ${partida.id}`,
  });
  await financas.lancar({
    clubeId: partida.visitanteId,
    data: partida.data,
    tipo: "DESPESA",
    categoria: "OPERACIONAL",
    valor: CUSTO_FIXO_PARTIDA,
    descricao: `Custo da partida ${partida.id}`,
  });

  const premioMandante = premiacaoDoResultado(partida.golsMandante, partida.golsVisitante);
  if (premioMandante > 0) {
    await financas.lancar({
      clubeId: partida.mandanteId,
      data: partida.data,
      tipo: "RECEITA",
      categoria: "PREMIACAO",
      valor: premioMandante,
      descricao: `Premiação da partida ${partida.id}`,
    });
  }
  const premioVisitante = premiacaoDoResultado(partida.golsVisitante, partida.golsMandante);
  if (premioVisitante > 0) {
    await financas.lancar({
      clubeId: partida.visitanteId,
      data: partida.data,
      tipo: "RECEITA",
      categoria: "PREMIACAO",
      valor: premioVisitante,
      descricao: `Premiação da partida ${partida.id}`,
    });
  }
}

/**
 * Lança a folha salarial mensal (soma dos salários ativos) de um clube.
 * Idempotente por mês: se já houver folha daquele mês, não lança de novo.
 */
export async function lancarFolhaSalarial(
  banco: Banco,
  clubeId: number,
  data: string,
): Promise<number> {
  const contratos = criarContratoRepositorio(async () => banco);
  const ativos = await contratos.listarAtivosDoClube(clubeId);
  const folha = ativos.reduce((total, contrato) => total + contrato.salario, 0);
  if (folha <= 0) return folha;

  const descricao = `Folha salarial de ${data.slice(0, 7)}`;
  const financas = criarFinancaRepositorio(async () => banco);
  const existentes = await financas.listarDoClube(clubeId);
  if (existentes.some((l) => l.categoria === "SALARIO" && l.descricao === descricao)) {
    return folha;
  }
  await financas.lancar({
    clubeId,
    data,
    tipo: "DESPESA",
    categoria: "SALARIO",
    valor: folha,
    descricao,
  });
  return folha;
}

/**
 * Lança o patrocínio mensal de um clube (pela reputação, receita).
 * Idempotente por mês: se já houver patrocínio daquele mês, não lança de novo.
 */
export async function lancarPatrocinioMensal(
  banco: Banco,
  clubeId: number,
  data: string,
): Promise<number> {
  const clube = await clubeRepositorio.buscarPorId(clubeId, banco);
  const valor = patrocinioMensal(clube?.reputacao ?? 50);
  const descricao = `Patrocínio de ${data.slice(0, 7)}`;
  const financas = criarFinancaRepositorio(async () => banco);
  const existentes = await financas.listarDoClube(clubeId);
  if (existentes.some((l) => l.categoria === "PATROCINIO" && l.descricao === descricao)) {
    return valor;
  }
  await financas.lancar({
    clubeId,
    data,
    tipo: "RECEITA",
    categoria: "PATROCINIO",
    valor,
    descricao,
  });
  return valor;
}

/**
 * Lança uma premiação de título (liga/Copa) para um clube. Idempotente pela
 * descrição: a virada/final pode ser reprocessada sem pagar de novo.
 */
export async function lancarPremiacao(
  banco: Banco,
  clubeId: number,
  data: string,
  valor: number,
  descricao: string,
): Promise<void> {
  if (valor <= 0) return;
  const financas = criarFinancaRepositorio(async () => banco);
  const existentes = await financas.listarDoClube(clubeId);
  if (existentes.some((l) => l.categoria === "PREMIACAO" && l.descricao === descricao)) {
    return;
  }
  await financas.lancar({
    clubeId,
    data,
    tipo: "RECEITA",
    categoria: "PREMIACAO",
    valor,
    descricao,
  });
}

/**
 * Ao cruzar a virada de mês: lança folha salarial **e** patrocínio de cada mês
 * encerrado para cada clube informado (os dois são mensais e idempotentes).
 */
export async function lancarFechamentoMensalDosMesesEncerrados(
  banco: Banco,
  clubeIds: readonly number[],
  meses: readonly string[],
): Promise<void> {
  for (const mes of meses) {
    for (const clubeId of clubeIds) {
      await lancarFolhaSalarial(banco, clubeId, `${mes}-28`);
      await lancarPatrocinioMensal(banco, clubeId, `${mes}-28`);
    }
  }
}
