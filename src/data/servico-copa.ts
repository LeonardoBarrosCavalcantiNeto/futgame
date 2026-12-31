import type { ModeloDeCalendario } from "../core/calendario/calendario-temporada";
import type { Competicao } from "../core/modelos/competicao";
import type { Banco } from "./banco";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import { criarParticipacaoRepositorio } from "./repositorios/participacao-repositorio";
import type { RepositoriosDaTemporada } from "./servico-temporada";
import { agendarPrimeiraFaseDaCopa, intercalarEntradaTardia } from "./servico-copa-generica";
import { configuracaoDaCopaNacional, ordemDeEntradaDaCopa } from "./servico-copa-generica-config";

/** `formatoId` da copa nacional declarada no pack (9.5): regra de entrada tardia. */
export const FORMATO_COPA_NACIONAL = "copa-nacional";

/**
 * Ligas de um país que alimentam a copa nacional declarada (9.5): todas as
 * divisões do país da copa, por nível. Copa sem país declarado (packs
 * antigos) recebe todas as ligas.
 */
export function ligasDaCopaNacional(
  competicoes: readonly Competicao[],
  copa: Competicao,
): Competicao[] {
  return competicoes
    .filter((c) => c.tipo === "LIGA" && (copa.paisId == null || c.paisId === copa.paisId))
    .sort((a, b) => (a.nivel ?? 99) - (b.nivel ?? 99));
}

/**
 * Materializa a etapa de mata-mata da copa e registra a participação de cada
 * clube (8.3): é o que fecha o vínculo multi-competição — o mesmo clube fica
 * com participação na liga E na copa na mesma temporada. Idempotente por
 * temporada (a abertura só roda quando a temporada da copa é criada).
 */
async function registrarParticipacoesDaCopa(
  banco: Banco,
  temporadaId: number,
  participantesOrdenados: readonly number[],
): Promise<void> {
  const etapaId = `mata-mata@${temporadaId}`;
  await banco.execute(
    `INSERT OR IGNORE INTO etapas
       (id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, mando_invertido,
        quantidade_participantes, pontos_vitoria, pontos_empate, pontos_derrota)
     VALUES ($1, $2, 'Mata-mata', 'mata-mata', 1, 1, 0, $3, 3, 1, 0)`,
    [etapaId, temporadaId, participantesOrdenados.length],
  );
  const participacoes = criarParticipacaoRepositorio(async () => banco);
  for (const clubeId of participantesOrdenados) {
    await participacoes.registrar(clubeId, temporadaId, etapaId);
  }
}

async function clubesDaLigaNoAno(
  repositorios: RepositoriosDaTemporada,
  competicaoId: number,
  ano: number,
): Promise<number[]> {
  const temporada = await repositorios.temporadas.buscar(competicaoId, ano);
  return temporada
    ? clubeIdsDaTemporada(
        repositorios.competicoes,
        repositorios.participacoes,
        competicaoId,
        temporada.id,
      )
    : repositorios.competicoes.listarIdsDosClubes(competicaoId);
}

/** Abre uma copa nacional declarada no pack (9.5) para o ano — idempotente. */
async function abrirUmaCopaNacional(
  repositorios: RepositoriosDaTemporada,
  copa: Competicao,
  ano: number,
): Promise<{ competicaoId: number; temporadaId: number }> {
  const existente = await repositorios.temporadas.buscar(copa.id, ano);
  if (existente) return { competicaoId: copa.id, temporadaId: existente.id };

  const ligas = ligasDaCopaNacional(await repositorios.competicoes.listar(), copa);
  if (ligas.length === 0) {
    throw new Error(`A copa nacional "${copa.nome}" não tem ligas do país no pack.`);
  }
  const clubesPorNivel: number[][] = [];
  for (const liga of ligas) {
    clubesPorNivel.push(await clubesDaLigaNoAno(repositorios, liga.id, ano));
  }
  const nivelMinimo = ligas[0]!.nivel ?? 99;
  const entrada = clubesPorNivel.filter((_, i) => (ligas[i]!.nivel ?? 99) === nivelMinimo).flat();
  const inferiores = ordemDeEntradaDaCopa(
    clubesPorNivel.filter((_, i) => (ligas[i]!.nivel ?? 99) !== nivelMinimo),
  );
  const config = configuracaoDaCopaNacional(ano, entrada, inferiores, copa.modelo);
  // Com preliminares, quem abre é o pool inferior; sem elas (inferiores já são
  // os sobreviventes exatos), a chave abre mesclada com a entrada tardia.
  const primeiraFase =
    inferiores.length > config.entradaTardia!.sobreviventesNecessarios
      ? inferiores
      : intercalarEntradaTardia(entrada, inferiores);

  const temporada = await repositorios.temporadas.criar(copa.id, ano);
  await agendarPrimeiraFaseDaCopa(repositorios, temporada.id, primeiraFase, config);
  await registrarParticipacoesDaCopa(
    await repositorios.obterBanco(),
    temporada.id,
    ordemDeEntradaDaCopa(clubesPorNivel),
  );
  return { competicaoId: copa.id, temporadaId: temporada.id };
}

/**
 * Abre as copas nacionais do ano (9.5/9.7): só competiciones COPA declaradas
 * no pack (`formatoId` copa-nacional) abrem — pela regra de entrada tardia
 * (todas as divisões; a 1ª só na chave). Sem nenhuma declarada, o ano não tem
 * copa (o caminho A+B hardcoded do formato antigo foi removido no 9.7).
 */
export async function abrirCopaDoAno(
  repositorios: RepositoriosDaTemporada,
  ano: number,
  seed: number,
  modelo?: ModeloDeCalendario,
): Promise<{ competicaoId: number; temporadaId: number } | null> {
  void seed;
  // Save misto (9.49): a chamada por (ano, modelo) só abre as copas daquele
  // modelo — sem filtro (chamadas legadas), todas as declaradas.
  const declaradas = (await repositorios.competicoes.listar()).filter(
    (c) =>
      c.tipo === "COPA" &&
      c.formatoId === FORMATO_COPA_NACIONAL &&
      (!modelo || (c.modelo ?? "ano-civil") === modelo),
  );
  let primeira: { competicaoId: number; temporadaId: number } | null = null;
  for (const copa of declaradas) {
    const aberta = await abrirUmaCopaNacional(repositorios, copa, ano);
    primeira ??= aberta;
  }
  return primeira;
}
