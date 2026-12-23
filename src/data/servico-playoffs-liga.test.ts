import { describe, expect, it } from "vitest";
import { Aleatorio } from "../core/aleatorio";
import { vencedorDoConfronto } from "../core/copa/mata-mata";
import { gerarPackDePais, type MoldePais } from "../core/pack/molde-competicao";
import type { DadosClube } from "../core/pack/gerar-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar } from "./servico-avanco";
import { ordenacaoFinalComChave } from "./servico-playoffs-liga";
import { criarTituloRepositorio } from "./repositorios/titulo-repositorio";
import { virarTemporada } from "./servico-virada";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { classificacaoDoGrupo } from "../core/competicoes/grupos";
import {
  criarRepositoriosDaTemporada,
  iniciarTemporada,
  type RepositoriosDaTemporada,
  type TemporadaIniciada,
} from "./servico-temporada";

const MOLDE: MoldePais = {
  id: "ligaplayoffs",
  nomeDoPack: "Liga Playoffs",
  divisoes: [
    {
      nome: "Liga Playoffs",
      clubes: 8,
      formato: "playoffs",
      reputacaoTopo: 80,
      reputacaoBase: 60,
      sobem: 0,
      descem: 0,
      classificadosPlayoffs: 4,
    },
  ],
  clubesPorDivisao: [
    Array.from({ length: 8 }, (_, i) => [
      `Clube P ${i + 1}`,
      `P${i + 1}`.padStart(3, "0").slice(0, 4),
      "#3366cc",
      "#ffffff",
    ]) as DadosClube[],
  ],
};

/** Vencedor de um jogo único pelos mesmos critérios da geração (50×50). */
function vencedor(partida: {
  mandanteId: number;
  visitanteId: number;
  golsMandante: number | null;
  golsVisitante: number | null;
}): number {
  return vencedorDoConfronto(
    [
      {
        mandanteId: partida.mandanteId,
        visitanteId: partida.visitanteId,
        golsMandante: partida.golsMandante ?? 0,
        golsVisitante: partida.golsVisitante ?? 0,
      },
    ],
    50,
    50,
    new Aleatorio(partida.mandanteId * 31 + partida.visitanteId),
  );
}

async function prepararLiga(molde: MoldePais) {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDePais(molde, 5));
  const repositorios = criarRepositoriosDaTemporada(async () => banco);
  const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
    montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
  const temporadas = await iniciarTemporada(repositorios, 2027, 42);
  const [clubeDoTreinador] = await repositorios.competicoes.listarIdsDosClubes(
    temporadas[0]!.competicao.id,
  );
  if (clubeDoTreinador === undefined) throw new Error("Liga sem clubes.");
  return { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador };
}

/** Avança até o fim empurrando a partida do treinador (2D simulada) assim que pendente. */
async function avancarAteOFim(
  repositorios: RepositoriosDaTemporada,
  escalacaoDoClube: EscalacaoDoClube,
  temporadas: readonly TemporadaIniciada[],
  clubeDoTreinador: number,
): Promise<void> {
  let data = "2027-01-01";
  for (let passo = 0; passo < 100; passo++) {
    let avanco;
    try {
      avanco = await avancar(
        repositorios,
        escalacaoDoClube,
        [...temporadas],
        clubeDoTreinador,
        data,
      );
    } catch (e) {
      if (e instanceof Error && /acabou/.test(e.message)) return;
      throw e;
    }
    data = avanco.data;
    if (avanco.partidaDoTreinador) {
      const partida = avanco.partidaDoTreinador;
      const seed = sementeDaPartida(partida.id);
      const resultado = simularPartida(
        await escalacaoDoClube(partida.mandanteId),
        await escalacaoDoClube(partida.visitanteId),
        seed,
      );
      await gravarResultadoDaPartida(repositorios, partida, resultado, seed);
    }
    if (avanco.evento.tipo === "FIM_TEMPORADA") return;
  }
  throw new Error("A temporada não terminou dentro do limite de passos do teste.");
}

/** Vencedor de um confronto pelo agregado das pernas (mesmos critérios da geração). */
function vencedorAgregado(
  ida: {
    mandanteId: number;
    visitanteId: number;
    golsMandante: number | null;
    golsVisitante: number | null;
  },
  volta?: {
    mandanteId: number;
    visitanteId: number;
    golsMandante: number | null;
    golsVisitante: number | null;
  },
): number {
  const jogos = [
    {
      mandanteId: ida.mandanteId,
      visitanteId: ida.visitanteId,
      golsMandante: ida.golsMandante ?? 0,
      golsVisitante: ida.golsVisitante ?? 0,
    },
  ];
  if (volta) {
    jogos.push({
      mandanteId: volta.mandanteId,
      visitanteId: volta.visitanteId,
      golsMandante: volta.golsMandante ?? 0,
      golsVisitante: volta.golsVisitante ?? 0,
    });
  }
  return vencedorDoConfronto(jogos, 50, 50, new Aleatorio(ida.mandanteId * 31 + ida.visitanteId));
}

describe("playoffs de liga pelo avanço (8.4-2)", () => {
  it("gera semifinal e final quando a fase regular acaba, e fecha o campeão da chave", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador } =
      await prepararLiga(MOLDE);
    await avancarAteOFim(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador);

    const temporadaId = temporadas[0]!.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    // 8 clubes, turno e returno: 14 rodadas regulares (56 jogos).
    const regulares = partidas.filter((p) => p.rodada <= 14);
    expect(regulares).toHaveLength(56);
    expect(regulares.every((p) => p.status === "FINALIZADA")).toBe(true);

    // Semifinais (rodada 15): os 4 primeiros da tabela regular, pareados pela
    // chave semeada (1º×4º, 2º×3º — mandos conforme a ordem da chave).
    const tabelaRegular = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      temporadas[0]!.competicao.id,
      temporadaId,
      14,
    );
    const top4 = tabelaRegular.slice(0, 4).map((linha) => linha.clubeId);
    const semis = partidas.filter((p) => p.rodada === 15);
    expect(semis).toHaveLength(2);
    expect(new Set(semis.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(new Set(top4));
    expect(semis.every((p) => p.status === "FINALIZADA")).toBe(true);

    // Final (rodada 16): os vencedores das semifinais, um único jogo, fechada.
    const final = partidas.filter((p) => p.rodada === 16);
    expect(final).toHaveLength(1);
    expect(final[0]?.status).toBe("FINALIZADA");
    const vencedoresSemis = semis.map(vencedor);
    expect(new Set([final[0]!.mandanteId, final[0]!.visitanteId])).toEqual(
      new Set(vencedoresSemis),
    );

    // Nenhuma rodada além da final foi gerada.
    expect(partidas.filter((p) => p.rodada > 16)).toHaveLength(0);
  });

  it("mata-mata pós-grupos: classifica os 2 primeiros de cada grupo e fecha a chave (8.4-3)", async () => {
    const moldeGrupos: MoldePais = {
      id: "gruposkk",
      nomeDoPack: "Grupos KK",
      divisoes: [
        {
          nome: "Liga Grupos KK",
          clubes: 16,
          formato: "grupos-mata-mata",
          reputacaoTopo: 80,
          reputacaoBase: 60,
          sobem: 0,
          descem: 0,
          grupos: 4,
          classificadosPorGrupo: 2,
        },
      ],
      clubesPorDivisao: [
        Array.from({ length: 16 }, (_, i) => [
          `Clube K ${i + 1}`,
          `K${i + 1}`.padStart(3, "0").slice(0, 4),
          "#3366cc",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador } =
      await prepararLiga(moldeGrupos);
    await avancarAteOFim(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador);

    const temporadaId = temporadas[0]!.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);

    // Fase de grupos: 6 rodadas globais, 48 jogos, todos finalizados.
    const deGrupos = partidas.filter((p) => p.rodada <= 6);
    expect(deGrupos).toHaveLength(48);
    expect(deGrupos.every((p) => p.status === "FINALIZADA")).toBe(true);

    // Quartas (rodada 7): os 2 primeiros de cada grupo persistido.
    const grupos = await repositorios.participacoes.listarGrupos(temporadaId);
    expect(grupos).toHaveLength(4);
    const resultados = deGrupos.map((p) => ({
      casa: p.mandanteId,
      fora: p.visitanteId,
      golsCasa: p.golsMandante ?? 0,
      golsFora: p.golsVisitante ?? 0,
    }));
    const classificados = grupos.flatMap((grupo) =>
      classificacaoDoGrupo(grupo.clubes, resultados)
        .filter((linha) => linha.posicao <= 2)
        .map((linha) => linha.clubeId),
    );
    expect(classificados).toHaveLength(8);
    const quartas = partidas.filter((p) => p.rodada === 7);
    expect(quartas).toHaveLength(4);
    expect(new Set(quartas.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(
      new Set(classificados),
    );

    // Semis (8) e final (9) fecham a partir dos vencedores; nada além.
    const semis = partidas.filter((p) => p.rodada === 8);
    expect(semis).toHaveLength(2);
    expect(new Set(semis.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(
      new Set(quartas.map(vencedor)),
    );
    const final = partidas.filter((p) => p.rodada === 9);
    expect(final).toHaveLength(1);
    expect(final[0]?.status).toBe("FINALIZADA");
    expect(new Set([final[0]!.mandanteId, final[0]!.visitanteId])).toEqual(
      new Set(semis.map(vencedor)),
    );
    expect(partidas.filter((p) => p.rodada > 9)).toHaveLength(0);
    expect(partidas.every((p) => p.status === "FINALIZADA")).toBe(true);
  });

  it("playoffs em ida e volta: perna por rodada, mando invertido e campeão pelo agregado (8.4-5)", async () => {
    const moldeIdaVolta: MoldePais = {
      id: "ligaplayoffsiv",
      nomeDoPack: "Liga Playoffs IV",
      divisoes: [
        {
          nome: "Liga Playoffs IV",
          clubes: 8,
          formato: "playoffs",
          reputacaoTopo: 80,
          reputacaoBase: 60,
          sobem: 0,
          descem: 0,
          classificadosPlayoffs: 4,
          playoffsIdaVolta: true,
        },
      ],
      clubesPorDivisao: [
        Array.from({ length: 8 }, (_, i) => [
          `Clube V ${i + 1}`,
          `V${i + 1}`.padStart(3, "0").slice(0, 4),
          "#cc3366",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador } =
      await prepararLiga(moldeIdaVolta);
    await avancarAteOFim(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador);

    const temporadaId = temporadas[0]!.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    // 8 clubes, turno e returno: 14 rodadas regulares (56 jogos).
    expect(partidas.filter((p) => p.rodada <= 14)).toHaveLength(56);

    // Semifinais em ida (15) e volta (16) com MANDO INVERTIDO, mesmos clubes.
    const semisIda = partidas.filter((p) => p.rodada === 15);
    const semisVolta = partidas.filter((p) => p.rodada === 16);
    expect(semisIda).toHaveLength(2);
    expect(semisVolta).toHaveLength(2);
    for (const ida of semisIda) {
      const volta = semisVolta.find(
        (p) =>
          (p.mandanteId === ida.visitanteId && p.visitanteId === ida.mandanteId) ||
          (p.mandanteId === ida.mandanteId && p.visitanteId === ida.visitanteId),
      );
      expect(volta).toBeDefined();
      expect(volta!.mandanteId).toBe(ida.visitanteId);
      expect(volta!.visitanteId).toBe(ida.mandanteId);
    }

    // Final em ida (17) e volta (18), entre os vencedores agregados das semis.
    const finalIda = partidas.filter((p) => p.rodada === 17);
    const finalVolta = partidas.filter((p) => p.rodada === 18);
    expect(finalIda).toHaveLength(1);
    expect(finalVolta).toHaveLength(1);
    expect(finalVolta[0]!.mandanteId).toBe(finalIda[0]!.visitanteId);
    expect(finalVolta[0]!.visitanteId).toBe(finalIda[0]!.mandanteId);
    const vencedoresSemis = semisIda.map((ida) =>
      vencedorAgregado(
        ida,
        semisVolta.find((p) => p.mandanteId === ida.visitanteId || p.mandanteId === ida.mandanteId),
      ),
    );
    expect(new Set([finalIda[0]!.mandanteId, finalIda[0]!.visitanteId])).toEqual(
      new Set(vencedoresSemis),
    );

    // Nada além da volta da final; tudo finalizado.
    expect(partidas.filter((p) => p.rodada > 18)).toHaveLength(0);
    expect(partidas.every((p) => p.status === "FINALIZADA")).toBe(true);
  });

  it("play-in: 2 diretos + 4 do play-in decidem 2 vagas na chave de 4 (8.4-7)", async () => {
    const moldePlayIn: MoldePais = {
      id: "ligaplayin",
      nomeDoPack: "Liga Play-in",
      divisoes: [
        {
          nome: "Liga Play-in",
          clubes: 8,
          formato: "playoffs",
          reputacaoTopo: 80,
          reputacaoBase: 60,
          sobem: 0,
          descem: 0,
          classificadosPlayoffs: 4,
          playoffsDiretos: 2,
        },
      ],
      clubesPorDivisao: [
        Array.from({ length: 8 }, (_, i) => [
          `Clube I ${i + 1}`,
          `I${i + 1}`.padStart(3, "0").slice(0, 4),
          "#cc8133",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador } =
      await prepararLiga(moldePlayIn);
    await avancarAteOFim(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador);

    const temporadaId = temporadas[0]!.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    expect(partidas.filter((p) => p.rodada <= 14)).toHaveLength(56);

    const tabelaRegular = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      temporadas[0]!.competicao.id,
      temporadaId,
      14,
    );
    const ordem = tabelaRegular.map((linha) => linha.clubeId);
    // Play-in (rodada 15, jogo único): posições 3–6 pareadas melhor×pior, mando da melhor.
    const playin = partidas.filter((p) => p.rodada === 15);
    expect(playin).toHaveLength(2);
    expect(new Set(playin.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(
      new Set(ordem.slice(2, 6)),
    );
    expect(new Set(playin.map((p) => p.mandanteId))).toEqual(new Set([ordem[2], ordem[3]]));
    // Chave (16–17): diretos [1º, 2º] + vencedores do play-in como sementes 3–4.
    const vencedoresPlayIn = playin.map(vencedor);
    const participantesChave = [...ordem.slice(0, 2), ...vencedoresPlayIn];
    const semis = partidas.filter((p) => p.rodada === 16);
    expect(semis).toHaveLength(2);
    expect(new Set(semis.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(
      new Set(participantesChave),
    );
    const final = partidas.filter((p) => p.rodada === 17);
    expect(final).toHaveLength(1);
    expect(final[0]?.status).toBe("FINALIZADA");
    expect(new Set([final[0]!.mandanteId, final[0]!.visitanteId])).toEqual(
      new Set(semis.map(vencedor)),
    );
    expect(partidas.filter((p) => p.rodada > 17)).toHaveLength(0);
    expect(partidas.every((p) => p.status === "FINALIZADA")).toBe(true);
  });

  it("ranking final com chave: campeão, vice e perdedores por fase sobre a tabela regular (8.4-8)", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador } =
      await prepararLiga(MOLDE);
    await avancarAteOFim(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador);

    const temporadaId = temporadas[0]!.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    const tabelaRegular = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      temporadas[0]!.competicao.id,
      temporadaId,
      14,
    );
    const ordenacao = await ordenacaoFinalComChave(
      repositorios,
      temporadas[0]!.competicao,
      temporadaId,
      tabelaRegular,
    );
    expect(ordenacao).not.toBeNull();

    // Campeão e vice saem da final (rodada 16); perdedores das semis fecham o top 4.
    const final = partidas.find((p) => p.rodada === 16)!;
    const campeao = vencedor(final);
    const vice = campeao === final.mandanteId ? final.visitanteId : final.mandanteId;
    const semis = partidas.filter((p) => p.rodada === 15);
    const perdedoresSemis = semis
      .map((p) => {
        const v = vencedor(p);
        return v === p.mandanteId ? p.visitanteId : p.mandanteId;
      })
      .sort(
        (a, b) =>
          tabelaRegular.findIndex((l) => l.clubeId === a) -
          tabelaRegular.findIndex((l) => l.clubeId === b),
      );
    expect(ordenacao!.slice(0, 4)).toEqual([campeao, vice, ...perdedoresSemis]);
    // O resto segue a tabela regular, sem repetir ninguém.
    const resto = tabelaRegular
      .map((l) => l.clubeId)
      .filter((id) => !ordenacao!.slice(0, 4).includes(id));
    expect(ordenacao!.slice(4)).toEqual(resto);
    expect(new Set(ordenacao!).size).toBe(8);
  });

  it("virada dá título e prêmio de campeão ao vencedor da chave, com acesso pela tabela (8.4-8)", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador } =
      await prepararLiga(MOLDE);
    await avancarAteOFim(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador);

    const temporadaId = temporadas[0]!.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    const campeaoChave = vencedor(partidas.find((p) => p.rodada === 16)!);

    const virada = await virarTemporada(
      repositorios,
      repositorios.obterBanco,
      temporadas,
      "2027-12-31",
      42,
    );
    // Acesso segue a tabela regular: molde sem sobem/descem declara 0.
    expect(virada.movimentacoes).toHaveLength(0);

    const titulos = criarTituloRepositorio(repositorios.obterBanco);
    expect(await titulos.listarDoClube(campeaoChave)).toEqual([
      expect.objectContaining({ competicaoNome: "Liga Playoffs", ano: 2027 }),
    ]);

    const banco = await repositorios.obterBanco();
    const premios = await banco.select<{ clube_id: number; valor: number; descricao: string }[]>(
      "SELECT clube_id, valor, descricao FROM financas WHERE categoria = 'PREMIACAO'",
    );
    const premioCampeao = premios.find(
      (l) => l.descricao === "Premiação de campeão da Liga Playoffs 2027",
    );
    expect(premioCampeao).toMatchObject({ clube_id: campeaoChave, valor: 2000000 });
    // Todos os 8 clubes premiados pela faixa da posição no ranking final
    // (os prêmios por partida da temporada têm outra descrição).
    expect(premios.filter((l) => l.descricao.endsWith("da Liga Playoffs 2027"))).toHaveLength(8);
  });

  it("playoff de vagas: perdedores das quartas decidem acessos em ida e volta (8.8-3)", async () => {
    const moldeVagas: MoldePais = {
      id: "ligavagas",
      nomeDoPack: "Liga Vagas",
      divisoes: [
        {
          nome: "Liga Alta",
          clubes: 8,
          formato: "turno-returno",
          reputacaoTopo: 80,
          reputacaoBase: 70,
          sobem: 0,
          descem: 6,
        },
        {
          nome: "Liga Mata",
          clubes: 16,
          formato: "grupos-mata-mata",
          grupos: 4,
          classificadosPorGrupo: 2,
          mataMataIdaVolta: true,
          playoffVagas: 2,
          reputacaoTopo: 74,
          reputacaoBase: 60,
          sobem: 6,
          descem: 0,
        },
      ],
      clubesPorDivisao: [
        Array.from({ length: 8 }, (_, i) => [
          `Clube A ${i + 1}`,
          `A${i + 1}`.padStart(3, "0").slice(0, 4),
          "#111111",
          "#ffffff",
        ]) as DadosClube[],
        Array.from({ length: 16 }, (_, i) => [
          `Clube M ${i + 1}`,
          `M${i + 1}`.padStart(3, "0").slice(0, 4),
          "#3366cc",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const { repositorios, escalacaoDoClube, temporadas, clubeDoTreinador } =
      await prepararLiga(moldeVagas);
    await avancarAteOFim(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador);

    const mata = temporadas.find((t) => t.competicao.nome === "Liga Mata")!;
    const temporadaId = mata.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    // Grupos (6 rodadas) + mata de 8 em ida e volta (6) + playoff de vagas (2) = 14 rodadas.
    expect(mata.calendario.datasDasRodadas).toHaveLength(14);
    const playoff = partidas.filter((p) => p.rodada > 12);
    expect(playoff).toHaveLength(4); // 2 confrontos × ida e volta
    expect(playoff.every((p) => p.status === "FINALIZADA")).toBe(true);

    // Participantes = perdedores das quartas (ranking final posições 5–8).
    const tabelaGrupos = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      mata.competicao.id,
      temporadaId,
      6,
      repositorios.participacoes,
    );
    const ordenacao = await ordenacaoFinalComChave(
      repositorios,
      mata.competicao,
      temporadaId,
      tabelaGrupos,
    );
    const perdedoresQuartas = ordenacao!.slice(4, 8);
    expect(new Set(playoff.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(
      new Set(perdedoresQuartas),
    );

    // Virada: semifinalistas (top 4 do ranking) + vencedores do playoff sobem.
    const vencedoresPlayoff = playoff
      .filter((p) => p.rodada === 13)
      .map((ida) => {
        const volta = playoff.find(
          (p) =>
            p.rodada === 14 &&
            ((p.mandanteId === ida.visitanteId && p.visitanteId === ida.mandanteId) ||
              (p.mandanteId === ida.mandanteId && p.visitanteId === ida.visitanteId)),
        )!;
        return vencedorAgregado(ida, volta);
      });
    const virada = await virarTemporada(
      repositorios,
      repositorios.obterBanco,
      temporadas,
      "2027-12-31",
      42,
    );
    const alta = temporadas.find((t) => t.competicao.nome === "Liga Alta")!;
    const promovidos = virada.movimentacoes.filter(
      (m) => m.origemId === mata.competicao.id && m.destinoId === alta.competicao.id,
    );
    expect(new Set(promovidos.map((m) => m.clubeId))).toEqual(
      new Set([...ordenacao!.slice(0, 4), ...vencedoresPlayoff]),
    );
    expect(promovidos).toHaveLength(6);
  }, 180000);
});
