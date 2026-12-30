import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { gerarPackDePais, type MoldePais } from "../core/pack/molde-competicao";
import type { DadosClube } from "../core/pack/gerar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import {
  criarRepositoriosDaTemporada,
  iniciarTemporada,
  type RepositoriosDaTemporada,
} from "./servico-temporada";

async function prepararBanco(): Promise<RepositoriosDaTemporada> {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  return criarRepositoriosDaTemporada(async () => banco);
}

async function tabelaGravada(repositorios: RepositoriosDaTemporada, temporadaId: number) {
  const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
  return partidas.map((p) => `${p.rodada}:${p.mandanteId}-${p.visitanteId}`);
}

/** Pack enxuto de uma competição de grupos com 4 clubes declarados (a/a/b/b). */
function packGruposFixos() {
  const clube = (sufixo: string, grupo: string) => ({
    nome: `Clube ${sufixo}`,
    sigla: `C${sufixo}`,
    corPrimaria: "#ff0000",
    corSecundaria: "#ffffff",
    reputacao: 60,
    competicao: "Liga Grupos",
    grupo,
    jogadores: [
      {
        nome: `Jogador ${sufixo}`,
        dataNascimento: "2000-05-10",
        nacionalidade: "Brasil",
        posicao: "ATA" as const,
        pe: "D" as const,
        potencial: 80,
        atributos: { ritmo: 70, finalizacao: 75, passe: 60, drible: 65, defesa: 30, fisico: 68 },
      },
    ],
  });
  return {
    formato: 1 as const,
    nome: "Pack Grupos Fixos",
    competicoes: [
      {
        nome: "Liga Grupos",
        tipo: "LIGA" as const,
        nivel: 1,
        etapas: [
          {
            id: "regular",
            nome: "Regular",
            tipo: "grupo" as const,
            sequencia: 1,
            partidasPorConfronto: 2 as const,
            mandoInvertido: false,
            quantidadeParticipantes: 4,
            pontosVitoria: 3,
            pontosEmpate: 1,
            pontosDerrota: 0,
            grupos: [
              { id: "a", nome: "Grupo A" },
              { id: "b", nome: "Grupo B" },
            ],
          },
        ],
      },
    ],
    clubes: [clube("A", "a"), clube("B", "a"), clube("C", "b"), clube("D", "b")],
  };
}

describe("iniciarTemporada", () => {
  it("cria a temporada de 2027 das duas ligas e dos 4 estaduais, ainda não iniciadas", async () => {
    const repositorios = await prepararBanco();
    const iniciadas = await iniciarTemporada(repositorios, 2027, 1);

    expect(iniciadas.map((i) => i.competicao.nome)).toEqual([
      "Série A",
      "Série B",
      "Estadual Leste",
      "Estadual Oeste",
      "Estadual Norte",
      "Estadual Sul",
    ]);
    for (const { competicao, temporada } of iniciadas) {
      expect(temporada).toMatchObject({
        competicaoId: competicao.id,
        ano: 2027,
        status: "NAO_INICIADA",
      });
    }
  });

  it("grava 380 partidas por liga (90 por estadual) agendadas, nas datas do calendário", async () => {
    const repositorios = await prepararBanco();
    const iniciadas = await iniciarTemporada(repositorios, 2027, 1);

    for (const { competicao, temporada, calendario } of iniciadas) {
      const porRodada = competicao.tipo === "LIGA" ? 10 : 5;
      const rodadas = competicao.tipo === "LIGA" ? 38 : 18;
      const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
      expect(partidas).toHaveLength(rodadas * porRodada);
      expect(partidas.every((p) => p.status === "AGENDADA")).toBe(true);
      expect(await repositorios.partidas.listarDaRodada(temporada.id, rodadas)).toHaveLength(
        porRodada,
      );
      // Liga: primeiro domingo de abril; estadual: primeira quarta de fevereiro.
      expect(partidas[0]?.data).toBe(competicao.tipo === "LIGA" ? "2027-04-04" : "2027-02-03");
      for (const partida of partidas) {
        expect(partida.data).toBe(calendario.datasDasRodadas[partida.rodada - 1]);
      }
      expect(await repositorios.partidas.proximaRodadaPendente(temporada.id)).toBe(1);
    }
  });

  it("faz cada clube jogar turno e returno, só contra clubes da própria competição", async () => {
    const repositorios = await prepararBanco();
    const iniciadas = await iniciarTemporada(repositorios, 2027, 1);

    for (const { competicao, temporada } of iniciadas) {
      const clubes = await repositorios.competicoes.listarIdsDosClubes(competicao.id);
      const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
      for (const clube of clubes) {
        expect(partidas.filter((p) => p.mandanteId === clube)).toHaveLength(clubes.length - 1);
        expect(partidas.filter((p) => p.visitanteId === clube)).toHaveLength(clubes.length - 1);
      }
      for (const partida of partidas) {
        expect(clubes).toContain(partida.mandanteId);
        expect(clubes).toContain(partida.visitanteId);
      }
    }
  });

  it("sorteia a tabela pela seed: mesma seed repete, outra seed muda", async () => {
    const primeira = await prepararBanco();
    const repetida = await prepararBanco();
    const diferente = await prepararBanco();

    const [a] = await iniciarTemporada(primeira, 2027, 1);
    const [b] = await iniciarTemporada(repetida, 2027, 1);
    const [c] = await iniciarTemporada(diferente, 2027, 2);
    if (!a || !b || !c) throw new Error("Temporada não criada.");

    const tabelaA = await tabelaGravada(primeira, a.temporada.id);
    expect(await tabelaGravada(repetida, b.temporada.id)).toEqual(tabelaA);
    expect(await tabelaGravada(diferente, c.temporada.id)).not.toEqual(tabelaA);
  });

  it("liga de grupos gera só confrontos intra-grupo e persiste a atribuição (8.4)", async () => {
    const moldeGrupos: MoldePais = {
      id: "grupos",
      nomeDoPack: "Liga de Grupos",
      divisoes: [
        {
          nome: "Liga Grupos",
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
          `Clube G ${i + 1}`,
          `G${i + 1}`.padStart(3, "0").slice(0, 4),
          "#3366cc",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(moldeGrupos, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    const [iniciada] = await iniciarTemporada(repositorios, 2027, 42);
    if (!iniciada) throw new Error("Temporada não criada.");

    // 4 grupos de 4, ida e volta por grupo: 6 rodadas de grupos + mata-mata
    // de 8 classificados (3 fases, 8.4-3) reservadas no calendário.
    expect(iniciada.calendario.datasDasRodadas).toHaveLength(9);
    const partidas = await repositorios.partidas.listarDaTemporada(iniciada.temporada.id);
    expect(partidas).toHaveLength(48);
    expect(await repositorios.partidas.listarDaRodada(iniciada.temporada.id, 6)).toHaveLength(8);

    // Atribuição persistida: 4 grupos nomeados, 4 clubes cada, somando 16.
    const grupos = await repositorios.participacoes.listarGrupos(iniciada.temporada.id);
    expect(grupos.map((g) => g.nome)).toEqual(["Grupo A", "Grupo B", "Grupo C", "Grupo D"]);
    for (const grupo of grupos) expect(grupo.clubes).toHaveLength(4);
    expect(new Set(grupos.flatMap((g) => g.clubes)).size).toBe(16);

    // Nenhum confronto cruza grupos; cada clube joga 6 partidas (3 rivais × ida/volta).
    const grupoDoClube = new Map<number, string>();
    for (const grupo of grupos)
      for (const clube of grupo.clubes) grupoDoClube.set(clube, grupo.grupoId);
    for (const partida of partidas) {
      expect(grupoDoClube.get(partida.mandanteId)).toBe(grupoDoClube.get(partida.visitanteId));
    }
    for (const clube of grupoDoClube.keys()) {
      const jogos = partidas.filter((p) => p.mandanteId === clube || p.visitanteId === clube);
      expect(jogos).toHaveLength(6);
    }
  });

  it("usa os grupos fixos declarados no pack na abertura da criação (9.6)", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, packGruposFixos());
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    // Seeds diferentes: a declaração vence o sorteio — atribuição idêntica.
    const [primeira] = await iniciarTemporada(repositorios, 2027, 1);
    if (!primeira) throw new Error("Temporada não criada.");
    const grupos = await repositorios.participacoes.listarGrupos(primeira.temporada.id);
    expect(grupos.map((g) => g.nome)).toEqual(["Grupo A", "Grupo B"]);
    expect(grupos.map((g) => [...g.clubes].sort((a, b) => a - b))).toEqual([
      [1, 2],
      [3, 4],
    ]);

    const outroBanco = await criarBancoDeTeste();
    await importarPackNoBanco(outroBanco, packGruposFixos());
    const outrosRepositorios = criarRepositoriosDaTemporada(async () => outroBanco);
    const [outraSeed] = await iniciarTemporada(outrosRepositorios, 2027, 99);
    if (!outraSeed) throw new Error("Temporada não criada.");
    const grupos99 = await outrosRepositorios.participacoes.listarGrupos(outraSeed.temporada.id);
    expect(grupos99.map((g) => [...g.clubes].sort((a, b) => a - b))).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("formato de grupos sem grupos declarados é erro explícito na abertura (8.4)", async () => {
    const banco = await criarBancoDeTeste();
    const pack = gerarPackDesenvolvimento(1);
    pack.formato = 2;
    pack.competicoes[0]!.etapas = [
      {
        id: "regular",
        nome: "Fase regular",
        tipo: "grupo",
        sequencia: 1,
        partidasPorConfronto: 2,
        mandoInvertido: true,
        quantidadeParticipantes: 20,
        pontosVitoria: 3,
        pontosEmpate: 1,
        pontosDerrota: 0,
      },
    ];
    await importarPackNoBanco(banco, pack);
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    await expect(iniciarTemporada(repositorios, 2027, 1)).rejects.toThrow(/não declara grupos/);
  });

  it("mata-mata pós-grupos com classificados não múltiplos dos grupos é erro explícito (8.4-3)", async () => {
    const banco = await criarBancoDeTeste();
    const pack = gerarPackDesenvolvimento(1);
    pack.formato = 2;
    pack.competicoes[0]!.etapas = [
      {
        id: "regular",
        nome: "Fase regular",
        tipo: "grupo",
        sequencia: 1,
        partidasPorConfronto: 2,
        mandoInvertido: true,
        quantidadeParticipantes: 20,
        pontosVitoria: 3,
        pontosEmpate: 1,
        pontosDerrota: 0,
        grupos: [
          { id: "a", nome: "Grupo A" },
          { id: "b", nome: "Grupo B" },
          { id: "c", nome: "Grupo C" },
          { id: "d", nome: "Grupo D" },
        ],
      },
      {
        id: "mata-mata",
        nome: "Mata-mata",
        tipo: "mata-mata",
        sequencia: 2,
        partidasPorConfronto: 1,
        mandoInvertido: false,
        quantidadeParticipantes: 6,
        pontosVitoria: 3,
        pontosEmpate: 1,
        pontosDerrota: 0,
      },
    ];
    await importarPackNoBanco(banco, pack);
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    await expect(iniciarTemporada(repositorios, 2027, 1)).rejects.toThrow(/múltiplos dos 4 grupos/);
  });

  it("liga com playoffs reserva as rodadas eliminatórias, mas só agenda a regular na abertura (8.4-2)", async () => {
    const moldePlayoffs: MoldePais = {
      id: "ligaplayoffs",
      nomeDoPack: "Liga Playoffs",
      divisoes: [
        {
          nome: "Liga Playoffs",
          clubes: 12,
          formato: "playoffs",
          reputacaoTopo: 80,
          reputacaoBase: 60,
          sobem: 0,
          descem: 0,
          classificadosPlayoffs: 4,
        },
      ],
      clubesPorDivisao: [
        Array.from({ length: 12 }, (_, i) => [
          `Clube P ${i + 1}`,
          `P${i + 1}`.padStart(3, "0").slice(0, 4),
          "#3366cc",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(moldePlayoffs, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    const [iniciada] = await iniciarTemporada(repositorios, 2027, 42);
    if (!iniciada) throw new Error("Temporada não criada.");

    // Regular: 22 rodadas (12 clubes, turno e returno) + 2 fases de playoffs.
    expect(iniciada.calendario.datasDasRodadas).toHaveLength(24);
    const partidas = await repositorios.partidas.listarDaTemporada(iniciada.temporada.id);
    expect(partidas).toHaveLength(132);
    expect(partidas.every((p) => p.rodada <= 22)).toBe(true);
    expect(iniciada.calendario.datasDasRodadas[22]).toBeDefined();
  });

  it("playoffs em ida e volta abrem reservando o dobro de rodadas eliminatórias (8.4-5)", async () => {
    const moldeIdaVolta: MoldePais = {
      id: "ligaplayoffsiv",
      nomeDoPack: "Liga Playoffs IV",
      divisoes: [
        {
          nome: "Liga Playoffs IV",
          clubes: 12,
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
        Array.from({ length: 12 }, (_, i) => [
          `Clube V ${i + 1}`,
          `V${i + 1}`.padStart(3, "0").slice(0, 4),
          "#cc3366",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(moldeIdaVolta, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    const [iniciada] = await iniciarTemporada(repositorios, 2027, 42);
    if (!iniciada) throw new Error("Temporada não criada.");

    // Regular: 22 rodadas + 2 fases × 2 pernas = 26 no calendário; a abertura
    // agenda só a regular (132 jogos), como no jogo único.
    expect(iniciada.calendario.datasDasRodadas).toHaveLength(26);
    const partidas = await repositorios.partidas.listarDaTemporada(iniciada.temporada.id);
    expect(partidas).toHaveLength(132);
    expect(partidas.every((p) => p.rodada <= 22)).toBe(true);
  });

  it("liga suica agenda só a rodada 1 na abertura e reserva as demais no calendário (8.4-4)", async () => {
    const moldeSuico: MoldePais = {
      id: "ligasuica",
      nomeDoPack: "Liga Suica",
      divisoes: [
        {
          nome: "Liga Suica",
          clubes: 12,
          formato: "suico",
          reputacaoTopo: 80,
          reputacaoBase: 60,
          sobem: 0,
          descem: 0,
          rodadasSuicas: 5,
        },
      ],
      clubesPorDivisao: [
        Array.from({ length: 12 }, (_, i) => [
          `Clube S ${i + 1}`,
          `S${i + 1}`.padStart(3, "0").slice(0, 4),
          "#3366cc",
          "#ffffff",
        ]) as DadosClube[],
      ],
    };
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(moldeSuico, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    const [iniciada] = await iniciarTemporada(repositorios, 2027, 42);
    if (!iniciada) throw new Error("Temporada não criada.");

    expect(iniciada.calendario.datasDasRodadas).toHaveLength(5);
    const partidas = await repositorios.partidas.listarDaTemporada(iniciada.temporada.id);
    // Só a rodada 1 pareada (6 confrontos); as demais dependem dos resultados.
    expect(partidas).toHaveLength(6);
    expect(partidas.every((p) => p.rodada === 1)).toBe(true);
    const clubes = await repositorios.competicoes.listarIdsDosClubes(iniciada.competicao.id);
    expect(new Set(partidas.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(
      new Set(clubes),
    );
  });

  it("etapa suica sem rodadas declaradas é erro explícito na abertura (8.4-4)", async () => {
    const banco = await criarBancoDeTeste();
    const pack = gerarPackDesenvolvimento(1);
    pack.formato = 2;
    pack.competicoes[0]!.etapas = [
      {
        id: "regular",
        nome: "Fase suica",
        tipo: "suico",
        sequencia: 1,
        partidasPorConfronto: 1,
        mandoInvertido: false,
        quantidadeParticipantes: 20,
        pontosVitoria: 3,
        pontosEmpate: 1,
        pontosDerrota: 0,
      },
    ];
    await importarPackNoBanco(banco, pack);
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    await expect(iniciarTemporada(repositorios, 2027, 1)).rejects.toThrow(
      /declarar quantas rodadas/,
    );
  });

  it("recusa iniciar a mesma temporada duas vezes, sem criar nada novo", async () => {
    const repositorios = await prepararBanco();
    const [primeira] = await iniciarTemporada(repositorios, 2027, 1);
    if (!primeira) throw new Error("Temporada não criada.");

    await expect(iniciarTemporada(repositorios, 2027, 1)).rejects.toThrow();
    expect(await repositorios.partidas.listarDaTemporada(primeira.temporada.id)).toHaveLength(380);
  });
});
