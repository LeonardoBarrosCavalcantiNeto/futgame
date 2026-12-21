import { criarCalendarioDaTemporada } from "../core/calendario/calendario-temporada";
import { movimentacoesDasTemporadas, type MovimentacaoDeClube } from "./acesso-rebaixamento";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import type { Banco } from "./banco";
import { atualizarDesenvolvimentoDaTemporada } from "./desenvolvimento";
import type { RepositoriosDaTemporada, TemporadaIniciada } from "./servico-temporada";
import {
  configuracaoDePlayoffs,
  iniciarTemporada,
  quantidadeDeRodadasDoFormato,
  totalRodadasDeclaradas,
} from "./servico-temporada";
import { abrirCopaDoAno } from "./servico-copa";
import { premiacaoDeLiga } from "../core/financas/receitas";
import { lancarPremiacao } from "./servico-financas";

/**
 * Ids dos clubes da temporada: pela participação real (8.3) quando existir;
 * senão, o atalho legado `clubes.competicao_id` (packs formato 1).
 */
async function clubeIdsDaTemporada(
  repositorios: RepositoriosDaTemporada,
  competicaoId: number,
  temporadaId: number,
): Promise<number[]> {
  const porParticipacao = await repositorios.participacoes.listarIdsDosClubes(temporadaId);
  return porParticipacao.length > 0
    ? porParticipacao
    : repositorios.competicoes.listarIdsDosClubes(competicaoId);
}

export interface ResultadoDaVirada {
  /** Ano da temporada que acabou. */
  anoAnterior: number;
  /** Ano da temporada nova. */
  anoNovo: number;
  /** Clubes que mudaram de divisão (4 descem, 4 sobem na Série A/B atual). */
  movimentacoes: MovimentacaoDeClube[];
  /** Temporadas já criadas do ano novo. */
  temporadas: TemporadaIniciada[];
}

/**
 * Virada de temporada: com a classificação final de cada liga, move os clubes que
 * sobem/descem (UPDATE em clubes.competicao_id), abre as temporadas do ano seguinte
 * e devolve a data de 1/jan do ano novo para o save. Quem chama grava a data no save
 * (salvarJogo) e troca as temporadas da carreira.
 */
export async function virarTemporada(
  repositorios: RepositoriosDaTemporada,
  obterBanco: () => Promise<Banco>,
  temporadasAtuais: readonly TemporadaIniciada[],
  dataAtual: string,
  seed: number,
): Promise<ResultadoDaVirada> {
  const anoAnterior = Number(temporadasAtuais[0]?.temporada.ano ?? Number(dataAtual.slice(0, 4)));
  const anoNovo = anoAnterior + 1;

  // Se a virada já foi aplicada (o app fechou no meio e o jogador tenta de novo),
  // as temporadas do ano novo já existem: só recarrega, sem mover clube de novo.
  const jaViradas: TemporadaIniciada[] = [];
  for (const { competicao } of temporadasAtuais) {
    const temporada = await repositorios.temporadas.buscar(competicao.id, anoNovo);
    if (temporada) {
      jaViradas.push({
        competicao,
        temporada,
        calendario: temporadasAtuais[0]?.calendario as TemporadaIniciada["calendario"],
      });
    }
  }
  if (jaViradas.length === temporadasAtuais.length && jaViradas.length > 0) {
    for (const entrada of jaViradas) {
      // Rodadas reais persistidas (formatos de grupos têm menos rodadas globais
      // que a conta de pontos corridos); sem partidas, conta pelo formato.
      const persistidas = await repositorios.partidas.listarDaTemporada(entrada.temporada.id);
      const rodadasPersistidas = persistidas.reduce((maior, p) => Math.max(maior, p.rodada), 0);
      const clubes = await clubeIdsDaTemporada(
        repositorios,
        entrada.competicao.id,
        entrada.temporada.id,
      );
      entrada.calendario = criarCalendarioDaTemporada(
        anoNovo,
        totalRodadasDeclaradas(entrada.competicao, clubes.length) ??
          (rodadasPersistidas > 0
            ? rodadasPersistidas
            : quantidadeDeRodadasDoFormato(clubes.length, entrada.competicao.formatoId)),
      );
    }
    await abrirCopaDoAno(repositorios, anoNovo, seed);
    return { anoAnterior, anoNovo, movimentacoes: [], temporadas: jaViradas };
  }

  const porNivel = [...temporadasAtuais].sort(
    (a, b) =>
      (a.competicao.nivel ?? Number.MAX_SAFE_INTEGER) -
      (b.competicao.nivel ?? Number.MAX_SAFE_INTEGER),
  );
  const classificacoes: {
    competicao: TemporadaIniciada["competicao"];
    classificacao: Awaited<ReturnType<typeof classificacaoDaTemporada>>;
  }[] = [];
  for (const { competicao, temporada } of porNivel) {
    // Com playoffs (8.4-2) o acesso/premiação lê a tabela da fase regular —
    // resultados eliminatórios não entram na classificação.
    const clubes = await clubeIdsDaTemporada(repositorios, competicao.id, temporada.id);
    const playoffs = configuracaoDePlayoffs(competicao, clubes.length);
    const classificacao = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      competicao.id,
      temporada.id,
      playoffs?.rodadasRegular,
    );
    classificacoes.push({ competicao, classificacao });
  }

  // Acesso/rebaixamento lendo as regras congeladas por temporada (8.3), com
  // fallback para a cota fixa do código quando a temporada não tem regra.
  const movimentacoes = await movimentacoesDasTemporadas(
    obterBanco,
    temporadasAtuais,
    classificacoes,
  );

  const banco = await obterBanco();

  // Premiação dos dois primeiros de cada liga (campeão cheio, vice metade).
  // Antes de iniciarTemporada: se a virada for retomada pelo caminho jaViradas,
  // o prêmio já foi pago — e a guarda por descrição impede duplicidade.
  for (const { competicao, classificacao } of classificacoes) {
    for (const linha of classificacao.slice(0, 2)) {
      const valor = premiacaoDeLiga(competicao.nivel ?? 99, linha.posicao);
      const titulo = linha.posicao === 1 ? "campeão" : "vice-campeão";
      await lancarPremiacao(
        banco,
        linha.clubeId,
        dataAtual,
        valor,
        `Premiação de ${titulo} da ${competicao.nome} ${anoAnterior}`,
      );
    }
  }

  // Evolução/declínio pelo ano que acabou (minutagem dos eventos da temporada).
  const clubeIds: number[] = [];
  for (const { competicao, temporada } of temporadasAtuais) {
    clubeIds.push(...(await clubeIdsDaTemporada(repositorios, competicao.id, temporada.id)));
  }
  for (const { temporada } of temporadasAtuais) {
    await atualizarDesenvolvimentoDaTemporada(
      repositorios.partidas,
      banco,
      temporada.id,
      clubeIds,
      dataAtual,
    );
  }
  for (const movimentacao of movimentacoes) {
    await banco.execute("UPDATE clubes SET competicao_id = $1 WHERE id = $2", [
      movimentacao.destinoId,
      movimentacao.clubeId,
    ]);
  }

  const temporadas = await iniciarTemporada(repositorios, anoNovo, seed);
  await abrirCopaDoAno(repositorios, anoNovo, seed);

  return { anoAnterior, anoNovo, movimentacoes, temporadas };
}
