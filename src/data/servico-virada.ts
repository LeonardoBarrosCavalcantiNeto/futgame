import { clubesNaSemifinal } from "../core/competicoes/eliminatorias";
import {
  calcularVagasDoEstadual,
  movimentacoesDasTemporadas,
  type MovimentacaoDeClube,
} from "./acesso-rebaixamento";
import { classificacaoDaTemporada, clubeIdsDaTemporada } from "./classificacao-da-temporada";
import type { Banco } from "./banco";
import { atualizarDesenvolvimentoDaTemporada } from "./desenvolvimento";
import type { RepositoriosDaTemporada, TemporadaIniciada } from "./servico-temporada";
import {
  configuracaoDaSegundaFaseDeGrupos,
  configuracaoDoPlayoffDeVagas,
  configuracaoDePlayoffs,
  criarCalendarioDaCompeticao,
  iniciarTemporada,
  quantidadeDeRodadasDoFormato,
  totalRodadasDeclaradas,
  type ConfiguracaoDaSegundaFaseDeGrupos,
} from "./servico-temporada";
import { promovidosDaSegundaFase } from "./servico-segunda-fase";
import { abrirCopaDoAno } from "./servico-copa";
import { premiacaoDeLiga } from "../core/financas/receitas";
import { lancarPremiacao, renovarPatrociniosVencidos } from "./servico-financas";
import { ordenacaoFinalComChave, vencedoresDoPlayoffDeVagas } from "./servico-playoffs-liga";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarTituloRepositorio } from "./repositorios/titulo-repositorio";
import { gerarBaseDoAno } from "./servico-base";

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
 * Virada de temporada: com a classificação final de cada liga, movimenta os clubes que
 * sobem/descem (participações da temporada nova, via `iniciarTemporada`; UPDATE no
 * atalho só no fallback formato 1), abre as temporadas do ano seguinte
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
        repositorios.competicoes,
        repositorios.participacoes,
        entrada.competicao.id,
        entrada.temporada.id,
      );
      entrada.calendario = criarCalendarioDaCompeticao(
        entrada.competicao,
        anoNovo,
        totalRodadasDeclaradas(entrada.competicao, clubes.length) ??
          (rodadasPersistidas > 0
            ? rodadasPersistidas
            : quantidadeDeRodadasDoFormato(clubes.length, entrada.competicao.formatoId)),
      );
    }
    await abrirCopaDoAno(
      repositorios,
      anoNovo,
      seed,
      temporadasAtuais[0]?.competicao.modelo ?? undefined,
    );
    return { anoAnterior, anoNovo, movimentacoes: [], temporadas: jaViradas };
  }

  const porNivel = [...temporadasAtuais].sort(
    (a, b) =>
      (a.competicao.nivel ?? Number.MAX_SAFE_INTEGER) -
      (b.competicao.nivel ?? Number.MAX_SAFE_INTEGER),
  );
  const classificacoes: {
    competicao: TemporadaIniciada["competicao"];
    temporada: TemporadaIniciada["temporada"];
    classificacao: Awaited<ReturnType<typeof classificacaoDaTemporada>>;
    classificacaoFinal: Awaited<ReturnType<typeof classificacaoDaTemporada>>;
    segundaFase: ConfiguracaoDaSegundaFaseDeGrupos | null;
  }[] = [];
  for (const { competicao, temporada } of porNivel) {
    // Com playoffs (8.4-2) o ACESSO lê a tabela da fase regular — resultados
    // eliminatórios não entram nela. O título e a premiação, porém, leem o
    // ranking final COM a chave (8.4-8): campeão/vice/perdedores por fase
    // sobre a tabela regular; chave incompleta cai na tabela (fallback).
    const clubes = await clubeIdsDaTemporada(
      repositorios.competicoes,
      repositorios.participacoes,
      competicao.id,
      temporada.id,
    );
    const playoffs = configuracaoDePlayoffs(competicao, clubes.length);
    const segundaFase = configuracaoDaSegundaFaseDeGrupos(competicao, clubes.length);
    const classificacao = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      competicao.id,
      temporada.id,
      playoffs?.rodadasRegular ?? segundaFase?.rodadas1,
      repositorios.participacoes,
    );
    let classificacaoFinal = classificacao;
    if (playoffs) {
      const ordenacao = await ordenacaoFinalComChave(
        repositorios,
        competicao,
        temporada.id,
        classificacao,
      );
      if (ordenacao) {
        const porClube = new Map(classificacao.map((linha) => [linha.clubeId, linha]));
        classificacaoFinal = ordenacao.flatMap((clubeId, indice) => {
          const linha = porClube.get(clubeId);
          return linha ? [{ ...linha, posicao: indice + 1 }] : [];
        });
      }
    }
    classificacoes.push({ competicao, temporada, classificacao, classificacaoFinal, segundaFase });
  }

  // Acesso/rebaixamento lendo as regras congeladas por temporada (8.3), com
  // fallback para a cota fixa do código quando a temporada não tem regra.
  let movimentacoes = await movimentacoesDasTemporadas(
    obterBanco,
    temporadasAtuais,
    classificacoes,
  );

  // Segunda fase de grupos (8.8-2): o acesso é decidido NELA (os primeiros
  // de cada grupo da segunda fase sobem), não pela tabela global da fase 1 —
  // o rebaixamento, porém, segue o fundo da tabela da fase 1. Substitui as
  // movimentações genéricas só desta competição.
  for (const entrada of classificacoes) {
    const sobemTotal = entrada.competicao.sobem;
    if (!entrada.segundaFase || !sobemTotal) continue;
    const { competicao } = entrada;
    const porGrupo = sobemTotal / entrada.segundaFase.quantidadeDeGrupos;
    if (!Number.isInteger(porGrupo) || porGrupo < 1) {
      throw new Error(
        `Os acessos de ${competicao.nome} (${sobemTotal}) precisam dividir igualmente pelos ${entrada.segundaFase.quantidadeDeGrupos} grupos da segunda fase.`,
      );
    }
    const nivel = competicao.nivel ?? 99;
    const acima = classificacoes.find((e) => e.competicao.nivel === nivel - 1);
    const abaixo = classificacoes.find((e) => e.competicao.nivel === nivel + 1);
    const promovidos = await promovidosDaSegundaFase(
      repositorios,
      competicao,
      entrada.temporada.id,
      porGrupo,
    );
    // Sem segunda fase gerada (virada retomada/crash no meio), valem as
    // movimentações genéricas da tabela regular — mesmo espírito do fallback
    // da chave incompleta na ordenação final.
    if (promovidos.length === 0) continue;
    const descem = competicao.descem ?? 0;
    const rebaixados =
      descem > 0 ? entrada.classificacao.slice(-descem).map((linha) => linha.clubeId) : [];
    if ((promovidos.length > 0 && !acima) || (rebaixados.length > 0 && !abaixo)) {
      throw new Error(
        `A virada de ${competicao.nome} precisa das divisões vizinhas para aplicar o acesso da segunda fase.`,
      );
    }
    movimentacoes = movimentacoes.filter((m) => m.origemId !== competicao.id);
    for (const clubeId of promovidos) {
      movimentacoes.push({ clubeId, origemId: competicao.id, destinoId: acima!.competicao.id });
    }
    for (const clubeId of rebaixados) {
      movimentacoes.push({ clubeId, origemId: competicao.id, destinoId: abaixo!.competicao.id });
    }
  }

  // Playoff de vagas (8.8-3, Série D): os semifinalistas sobem direto e os
  // vencedores do playoff entre os perdedores das quartas completam os
  // acessos — substituindo as movimentações genéricas só desta competição.
  // Sem playoff jogado, valem as genéricas (fallback).
  for (const entrada of classificacoes) {
    const { competicao } = entrada;
    const vagasCfg = configuracaoDoPlayoffDeVagas(competicao, entrada.classificacao.length);
    if (!vagasCfg) continue;
    const mata = configuracaoDePlayoffs(competicao, entrada.classificacao.length);
    if (!mata) continue;
    const vencedores = await vencedoresDoPlayoffDeVagas(
      repositorios,
      competicao,
      entrada.temporada.id,
      entrada.classificacao,
    );
    if (vencedores.length === 0) continue;
    const semifinalistas = clubesNaSemifinal(mata.participantes);
    const promovidos = [
      ...entrada.classificacaoFinal.slice(0, semifinalistas).map((linha) => linha.clubeId),
      ...vencedores,
    ];
    const nivel = competicao.nivel ?? 99;
    const acima = classificacoes.find((e) => e.competicao.nivel === nivel - 1);
    if (!acima) {
      throw new Error(
        `A virada de ${competicao.nome} precisa da divisão acima para aplicar o acesso do playoff de vagas.`,
      );
    }
    // Preserva eventuais rebaixados genéricos (formato com descem > 0):
    // só as promoções genéricas desta competição são substituídas.
    movimentacoes = movimentacoes.filter(
      (m) => m.origemId !== competicao.id || m.destinoId !== acima.competicao.id,
    );
    for (const clubeId of promovidos) {
      movimentacoes.push({ clubeId, origemId: competicao.id, destinoId: acima.competicao.id });
    }
  }

  // Vagas do estadual (9.27): os primeiros sem divisão na classificação do
  // estadual ganham vaga na liga declarada (`classificaPara`, quantidade no
  // `sobem`). Clube com divisão não consome vaga; quem ganha a vaga segue no
  // estadual do ano seguinte (a aplicação não tira o clube da origem
  // estadual — guarda no loop de movimentações abaixo).
  for (const entrada of classificacoes) {
    const { competicao } = entrada;
    if (competicao.tipo !== "ESTADUAL" || !competicao.classificaPara || !competicao.sobem) {
      continue;
    }
    const destino = classificacoes.find(
      (e) => e.competicao.tipo === "LIGA" && e.competicao.nome === competicao.classificaPara,
    );
    if (!destino) {
      throw new Error(
        `O estadual ${competicao.nome} classifica para "${competicao.classificaPara}", que não está entre as ligas da temporada.`,
      );
    }
    const clubesComDivisao = new Set<number>();
    for (const t of temporadasAtuais.filter((t) => t.competicao.tipo === "LIGA")) {
      for (const clubeId of await clubeIdsDaTemporada(
        repositorios.competicoes,
        repositorios.participacoes,
        t.competicao.id,
        t.temporada.id,
      )) {
        clubesComDivisao.add(clubeId);
      }
    }
    movimentacoes.push(
      ...calcularVagasDoEstadual(
        entrada.classificacaoFinal,
        clubesComDivisao,
        competicao.sobem,
        competicao.id,
        destino.competicao.id,
      ),
    );
  }

  const banco = await obterBanco();

  // Premiação por posição (8.2B-4): todos os clubes recebem pela faixa da
  // posição final (1º cheio, 2º metade, faixas com decaimento leve) — e o
  // campeão de cada liga ganha o título registrado. Com chave eliminatória,
  // posição final e campeão são os do ranking com a chave (8.4-8); sem
  // chave (ou incompleta), valem a tabela regular, como antes. Antes de
  // iniciarTemporada: se a virada for retomada pelo caminho jaViradas, o
  // prêmio e o título já foram gravados — as guardas (descrição do
  // lançamento e PK do título) impedem duplicidade.
  const titulos = criarTituloRepositorio(obterBanco);
  for (const { competicao, temporada, classificacaoFinal } of classificacoes) {
    // Estadual tem campeão (título abaixo), mas premiação própria é outra
    // fatia — a de liga por nível não vale para ele (9.27).
    const linhasDePremiacao = competicao.tipo === "ESTADUAL" ? [] : classificacaoFinal;
    for (const linha of linhasDePremiacao) {
      const valor = premiacaoDeLiga(competicao.nivel ?? 99, linha.posicao);
      if (valor <= 0) continue;
      const titulo =
        linha.posicao === 1
          ? "campeão"
          : linha.posicao === 2
            ? "vice-campeão"
            : `${linha.posicao}º lugar`;
      await lancarPremiacao(
        banco,
        linha.clubeId,
        dataAtual,
        valor,
        `Premiação de ${titulo} da ${competicao.nome} ${anoAnterior}`,
      );
    }
    const campeao = classificacaoFinal[0];
    if (campeao) {
      await titulos.registrar(campeao.clubeId, competicao.id, temporada.id);
    }
  }

  // Evolução/declínio pelo ano que acabou (minutagem dos eventos da temporada).
  // Os clubes por liga da temporada nova nascem aqui, das movimentações sobre
  // os elencos atuais (8.2B-2): com participações reais, a fonte é a
  // participação — o atalho `competicao_id` nem é tocado; packs formato 1
  // (sem participações) seguem no UPDATE legado até o backfill (8.2B-3).
  const clubeIds: number[] = [];
  const porCompeticao = new Map<number, number[]>();
  const viaParticipacoes = new Map<number, boolean>();
  for (const { competicao, temporada } of temporadasAtuais) {
    const porParticipacao = await repositorios.participacoes.listarIdsDosClubes(temporada.id);
    viaParticipacoes.set(competicao.id, porParticipacao.length > 0);
    const ids =
      porParticipacao.length > 0
        ? porParticipacao
        : await repositorios.competicoes.listarIdsDosClubes(competicao.id);
    porCompeticao.set(competicao.id, [...ids]);
    clubeIds.push(...ids);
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
  // Patrocínios vencidos (9.19): renovados pela reputação com fator da
  // posição final na liga do clube. Sem classificação (copa/sem jogos),
  // fator neutro. Vigência nova: 2 anos a partir de 1/jan do ano novo.
  const posicaoPorClube = new Map<number, { posicao: number; total: number }>();
  for (const { competicao, classificacaoFinal } of classificacoes) {
    // Fator de patrocínio lê a posição na LIGA do clube; estadual não sobrescreve (9.27).
    if (competicao.tipo === "ESTADUAL") continue;
    for (const linha of classificacaoFinal) {
      posicaoPorClube.set(linha.clubeId, {
        posicao: linha.posicao,
        total: classificacaoFinal.length,
      });
    }
  }

  // Base (9.18): cada clube recebe seus jovens da temporada nova (guarda por
  // faixa de nascimento - virada retomada não duplica). Depois do
  // desenvolvimento: os recém-chegados não evoluem no ano que passou.
  const reputacoes = new Map(
    (await clubeRepositorio.listar(banco)).map((clube) => [clube.id, clube.reputacao]),
  );
  await gerarBaseDoAno(
    banco,
    [...new Set(clubeIds)].map((id) => ({ id, reputacao: reputacoes.get(id) ?? 50 })),
    anoNovo,
  );

  await renovarPatrociniosVencidos(banco, posicaoPorClube, reputacoes, anoNovo);

  const tipoPorCompeticao = new Map(
    temporadasAtuais.map((t) => [t.competicao.id, t.competicao.tipo]),
  );
  for (const movimentacao of movimentacoes) {
    const origem = porCompeticao.get(movimentacao.origemId);
    // Quem ganha vaga vindo do estadual continua nele no ano seguinte (9.27):
    // só a escada de ligas tira o clube da competição de origem.
    if (origem && tipoPorCompeticao.get(movimentacao.origemId) !== "ESTADUAL") {
      const indice = origem.indexOf(movimentacao.clubeId);
      if (indice >= 0) origem.splice(indice, 1);
    }
    porCompeticao.get(movimentacao.destinoId)?.push(movimentacao.clubeId);
    // Fallback legado: só onde a participação não é a fonte (formato 1) — e
    // nunca para vaga de estadual (9.27): o atalho único do formato 1 é a
    // própria lista do estadual, e o promovido continua nele; a liga do ano
    // novo o recebe pelo override acima (no formato 2, participações nas
    // duas competições convivem sem atalho).
    if (
      !viaParticipacoes.get(movimentacao.origemId) &&
      tipoPorCompeticao.get(movimentacao.origemId) !== "ESTADUAL"
    ) {
      await banco.execute("UPDATE clubes SET competicao_id = $1 WHERE id = $2", [
        movimentacao.destinoId,
        movimentacao.clubeId,
      ]);
    }
  }

  const temporadas = await iniciarTemporada(repositorios, anoNovo, seed, {
    clubesPorCompeticao: porCompeticao,
    // Virada parcial (9.49): só as competições do conjunto que encerrou —
    // as demais (outro modelo/país) seguem em andamento, sem duplicar ano.
    apenasCompeticaoIds: new Set(temporadasAtuais.map((t) => t.competicao.id)),
  });
  await abrirCopaDoAno(
    repositorios,
    anoNovo,
    seed,
    temporadasAtuais[0]?.competicao.modelo ?? undefined,
  );

  return { anoAnterior, anoNovo, movimentacoes, temporadas };
}
