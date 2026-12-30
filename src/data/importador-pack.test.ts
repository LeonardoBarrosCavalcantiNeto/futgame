import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { gerarPackDePais } from "../core/pack/molde-competicao";
import { MOLDE_BRASIL } from "../core/pack/paises/brasil";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import type { Pack } from "../core/pack/schema-pack";
import type { Banco } from "./banco";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { criarEstadioRepositorio } from "./repositorios/estadio-repositorio";
import { abrirCopaDoAno } from "./servico-copa";

async function importar() {
  const banco = await criarBancoDeTeste();
  const resumo = await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  return { banco, resumo };
}

async function contar(banco: Banco, consulta: string): Promise<number> {
  const linhas = await banco.select<{ total: number }[]>(consulta);
  return linhas[0]?.total ?? 0;
}

async function idsDosClubes(banco: Banco): Promise<number[]> {
  const linhas = await banco.select<{ id: number }[]>("SELECT id FROM clubes ORDER BY id");
  return linhas.map((linha) => linha.id);
}

/** Pack mínimo com códigos externos (8.1): 2 clubes, um jogador com código e um sem. */
function packComCodigos(nomeLiga1: string, nomeLiga2: string): Pack {
  return {
    formato: 1,
    nome: "Pack com Códigos",
    competicoes: [
      { nome: nomeLiga1, tipo: "LIGA", nivel: 1 },
      { nome: nomeLiga2, tipo: "LIGA", nivel: 2 },
    ],
    clubes: [
      {
        codigo: "club:brasil:clube-a",
        nome: "Clube A",
        sigla: "CLA",
        corPrimaria: "#ff0000",
        corSecundaria: "#ffffff",
        reputacao: 60,
        competicao: nomeLiga1,
        jogadores: [
          {
            codigo: "player:fulano-da-silva",
            nome: "Fulano da Silva",
            dataNascimento: "2000-05-10",
            nacionalidade: "Brasil",
            posicao: "ATA",
            pe: "D",
            potencial: 80,
            atributos: {
              ritmo: 70,
              finalizacao: 75,
              passe: 60,
              drible: 65,
              defesa: 30,
              fisico: 68,
            },
          },
        ],
      },
      {
        codigo: "club:brasil:clube-b",
        nome: "Clube B",
        sigla: "CLB",
        corPrimaria: "#0000ff",
        corSecundaria: "#ffffff",
        reputacao: 55,
        competicao: nomeLiga2,
        jogadores: [
          {
            nome: "Sem Código",
            dataNascimento: "1999-01-01",
            nacionalidade: "Brasil",
            posicao: "MC",
            pe: "E",
            potencial: 70,
            atributos: {
              ritmo: 60,
              finalizacao: 55,
              passe: 70,
              drible: 60,
              defesa: 50,
              fisico: 65,
            },
          },
        ],
      },
    ],
  };
}

describe("importarPackNoBanco com o pack de desenvolvimento", () => {
  it("importa 3 competições, 40 clubes e 800 jogadores com atributos e contratos", async () => {
    const { banco, resumo } = await importar();
    expect(resumo).toEqual({ competicoes: 3, clubes: 40, jogadores: 800 });
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM competicoes")).toBe(3);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM clubes")).toBe(40);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM jogadores")).toBe(800);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM atributos_jogador")).toBe(800);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM contratos")).toBe(800);
  });

  it("liga 20 clubes à Série A e 20 à Série B", async () => {
    const { banco } = await importar();
    for (const nome of ["Série A", "Série B"]) {
      const total = await contar(
        banco,
        `SELECT COUNT(*) AS total FROM clubes c
         JOIN competicoes p ON p.id = c.competicao_id WHERE p.nome = '${nome}'`,
      );
      expect(total).toBe(20);
    }
  });

  it("lê o elenco de um clube do banco, com 2 goleiros", async () => {
    const { banco } = await importar();
    const [primeiro] = await idsDosClubes(banco);
    if (primeiro === undefined) throw new Error("Sem clubes.");

    const elenco = await jogadorRepositorio.listarPorClube(primeiro, banco);
    expect(elenco).toHaveLength(20);
    expect(elenco.filter((j) => j.posicao === "GOL")).toHaveLength(2);
  });

  it("monta escalações e simula uma partida com elencos lidos do banco", async () => {
    const { banco } = await importar();
    const [primeiro, segundo] = await idsDosClubes(banco);
    if (primeiro === undefined || segundo === undefined) throw new Error("Sem clubes.");

    const casa = montarEscalacao(
      await jogadorRepositorio.listarPorClube(primeiro, banco),
      "4-3-3",
      primeiro,
    );
    const fora = montarEscalacao(
      await jogadorRepositorio.listarPorClube(segundo, banco),
      "4-3-3",
      segundo,
    );
    const resultado = simularPartida(casa, fora, 1);
    expect(resultado.placar.casa).toBeGreaterThanOrEqual(0);
    expect(resultado.placar.fora).toBeGreaterThanOrEqual(0);
  });

  it("recusa importar o mesmo pack duas vezes", async () => {
    const { banco } = await importar();
    await expect(importarPackNoBanco(banco, gerarPackDesenvolvimento(1))).rejects.toThrow();
  });

  it("grava os códigos externos do pack em clubes e jogadores (8.1)", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, packComCodigos("Liga A", "Liga B"));

    const clubes = await banco.select<{ nome: string; codigo: string | null }[]>(
      "SELECT nome, codigo FROM clubes ORDER BY id",
    );
    expect(clubes.map((c) => [c.nome, c.codigo])).toEqual([
      ["Clube A", "club:brasil:clube-a"],
      ["Clube B", "club:brasil:clube-b"],
    ]);
    const jogadores = await banco.select<{ nome: string; codigo: string | null }[]>(
      "SELECT nome, codigo FROM jogadores ORDER BY id",
    );
    expect(jogadores.map((j) => [j.nome, j.codigo])).toEqual([
      ["Fulano da Silva", "player:fulano-da-silva"],
      ["Sem Código", null],
    ]);

    // Leitura pelos repositórios, por id e por código externo.
    const elenco = await jogadorRepositorio.listarPorClube(1, banco);
    expect(elenco[0]?.codigo).toBe("player:fulano-da-silva");
    expect((await jogadorRepositorio.buscarPorCodigo("player:fulano-da-silva", banco))?.nome).toBe(
      "Fulano da Silva",
    );
    expect(await jogadorRepositorio.buscarPorCodigo("player:inexistente", banco)).toBeNull();
  });

  it("grava a origem do jogador (9.10) e volta na leitura; ausente fica nula", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComCodigos("Liga A", "Liga B");
    Object.assign(pack.clubes[0]!.jogadores[0]!, { origem: "gerado" });
    await importarPackNoBanco(banco, pack);

    const elenco = await jogadorRepositorio.listarPorClube(1, banco);
    expect(elenco[0]?.origem).toBe("gerado");
    const elencoB = await jogadorRepositorio.listarPorClube(2, banco);
    expect(elencoB[0]?.origem).toBeNull();
  });

  it("pack antigo sem códigos (formato 1/2) deixa as colunas nulas", async () => {
    const { banco } = await importar();
    const nulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM clubes WHERE codigo IS NULL",
    );
    expect(nulos[0]?.total).toBe(40);
  });

  it("competição sem regulamento declarado (formato 1) não materializa regra de acesso", async () => {
    const { banco } = await importar();
    const regras = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM regras_acesso_rebaixamento",
    );
    expect(regras[0]?.total).toBe(0);
  });

  it("recusa pack com código externo de clube já existente, mesmo com competições novas", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, packComCodigos("Liga A", "Liga B"));

    const conflito = packComCodigos("Liga C", "Liga D");
    await expect(importarPackNoBanco(banco, conflito)).rejects.toThrow(
      /Códigos externos de clubes já existentes no banco: club:brasil:clube-a/,
    );
  });

  it("recusa pack com código externo de jogador já existente", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, packComCodigos("Liga A", "Liga B"));

    const conflito = packComCodigos("Liga C", "Liga D");
    conflito.clubes = conflito.clubes.map((clube, i) => ({
      ...clube,
      // Códigos de clube novos (só os de jogador entram em conflito).
      codigo: i === 0 ? "club:brasil:clube-x" : "club:brasil:clube-y",
      jogadores: clube.jogadores.map((jogador) => ({
        ...jogador,
        codigo: "player:fulano-da-silva",
      })),
    }));
    await expect(importarPackNoBanco(banco, conflito)).rejects.toThrow(
      /Códigos externos de jogadores já existentes no banco: player:fulano-da-silva/,
    );
  });

  it("pack com manifesto registra packs_aplicados na importação (save nasce sabendo o pack)", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComCodigos("Liga A", "Liga B");
    pack.formato = 2;
    pack.manifesto = { id: "pack:brasil:padrao", versao: "1.0.0", nome: "Brasil — padrão" };
    await importarPackNoBanco(banco, pack);

    const registro = await banco.select<{ id: string; versao: string; nome: string }[]>(
      "SELECT id, versao, nome FROM packs_aplicados",
    );
    expect(registro).toEqual([
      { id: "pack:brasil:padrao", versao: "1.0.0", nome: "Brasil — padrão" },
    ]);
  });

  it("pack sem manifesto não registra packs_aplicados", async () => {
    const { banco } = await importar();
    const registro = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM packs_aplicados",
    );
    expect(registro[0]?.total).toBe(0);
  });

  it("grava país, cidade e estádio do pack (arena compartilhada cai num registro só)", async () => {
    const banco = await criarBancoDeTeste();
    const estadios = criarEstadioRepositorio(async () => banco);
    const pack = packComCodigos("Liga A", "Liga B");
    pack.paises = [{ id: "brasil", nome: "Brasil", confederacaoId: null }];
    const [clubeA, clubeB] = pack.clubes;
    Object.assign(clubeA, {
      paisId: "brasil",
      cidade: "Cidade A",
      estadio: { nome: "Arena A", cidade: "Cidade A", capacidade: 40000 },
    });
    // Clássico compartilhando a mesma arena (mesmo nome, mesmo país).
    Object.assign(clubeB, {
      paisId: "brasil",
      cidade: "Cidade B",
      estadio: { nome: "Arena A", capacidade: 40000 },
    });
    await importarPackNoBanco(banco, pack);

    const registro = await banco.select<{ id: string; nome: string; cidade: string | null }[]>(
      "SELECT id, nome, cidade FROM estadios",
    );
    expect(registro).toEqual([
      { id: "stadium:brasil:arena-a", nome: "Arena A", cidade: "Cidade A" },
    ]);

    const clubes = await banco.select<
      { nome: string; pais_id: string | null; cidade: string | null; estadio_id: string | null }[]
    >("SELECT nome, pais_id, cidade, estadio_id FROM clubes ORDER BY id");
    expect(clubes).toEqual([
      {
        nome: "Clube A",
        pais_id: "brasil",
        cidade: "Cidade A",
        estadio_id: "stadium:brasil:arena-a",
      },
      {
        nome: "Clube B",
        pais_id: "brasil",
        cidade: "Cidade B",
        estadio_id: "stadium:brasil:arena-a",
      },
    ]);

    // Leitura pelo repositório: estádio do clube e clube com identidade.
    expect((await estadios.buscarDoClube(1))?.nome).toBe("Arena A");
    expect(await estadios.buscarDoClube(1)).toEqual({
      id: "stadium:brasil:arena-a",
      nome: "Arena A",
      cidade: "Cidade A",
      capacidade: 40000,
    });
  });

  it("clube sem competição definida importa com competicao_id nulo (8.2A)", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComCodigos("Liga A", "Liga B");
    delete pack.clubes[0].competicao;
    await importarPackNoBanco(banco, pack);

    const clubes = await banco.select<{ nome: string; competicao_id: number | null }[]>(
      "SELECT nome, competicao_id FROM clubes ORDER BY id",
    );
    expect(clubes).toEqual([
      { nome: "Clube A", competicao_id: null },
      { nome: "Clube B", competicao_id: 2 },
    ]);
  });

  it("pack Brasil (formato 2): persiste país/formato/etapas e abre Série C em 2 grupos de 14", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE_BRASIL, 1));

    expect(await contar(banco, "SELECT COUNT(*) AS total FROM paises")).toBe(1);
    expect(await contar(banco, "SELECT COUNT(*) AS total FROM confederacoes")).toBe(1);
    const serieC = await banco.select<{ formato_id: string }[]>(
      "SELECT formato_id FROM competicoes WHERE nome = 'Série C'",
    );
    expect(serieC[0]?.formato_id).toBe("liga-grupos-turno-returno");

    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);
    const daSerieC = temporadas.find((t) => t.competicao.nome === "Série C")!;
    const partidasC = await repositorios.partidas.listarDaTemporada(daSerieC.temporada.id);
    expect(partidasC).toHaveLength(364); // 2 grupos de 14 em ida e volta: 26 rodadas × 14 jogos
    const daSerieA = temporadas.find((t) => t.competicao.nome === "Série A")!;
    expect((await repositorios.partidas.listarDaTemporada(daSerieA.temporada.id)).length).toBe(380);

    const etapas = await banco.select<{ id: string }[]>(
      "SELECT id FROM etapas WHERE temporada_id = $1",
      [daSerieC.temporada.id],
    );
    expect(etapas.map((e) => e.id)).toEqual([
      `regular@${daSerieC.temporada.id}`,
      `segunda-fase@${daSerieC.temporada.id}`,
    ]);

    // Participações reais da abertura (8.3): 164 clubes nas 4 divisões.
    const totalParticipacoes = await contar(banco, "SELECT COUNT(*) AS total FROM participacoes");
    expect(totalParticipacoes).toBe(164);
    const daSerieCParticipacoes = await banco.select<{ etapa_id: string; clube_id: number }[]>(
      "SELECT etapa_id, clube_id FROM participacoes WHERE temporada_id = $1 ORDER BY clube_id",
      [daSerieC.temporada.id],
    );
    expect(daSerieCParticipacoes).toHaveLength(28);
    expect(
      daSerieCParticipacoes.every((p) => p.etapa_id === `regular@${daSerieC.temporada.id}`),
    ).toBe(true);

    // Regras de acesso/rebaixamento congeladas por temporada (8.3), do molde:
    // A (0↑/4↓), B (4↑/4↓), C (4↑/6↓), D (6↑/0↓).
    const regras = await banco.select<{ promovidos_diretos: number; rebaixados_diretos: number }[]>(
      `SELECT r.promovidos_diretos, r.rebaixados_diretos
       FROM regras_acesso_rebaixamento r
       JOIN temporadas t ON t.id = r.temporada_id
       JOIN competicoes c ON c.id = t.competicao_id
       ORDER BY c.nome`,
    );
    expect(regras).toEqual([
      { promovidos_diretos: 0, rebaixados_diretos: 4 },
      { promovidos_diretos: 4, rebaixados_diretos: 4 },
      { promovidos_diretos: 4, rebaixados_diretos: 6 },
      { promovidos_diretos: 6, rebaixados_diretos: 0 },
    ]);

    // Copa nacional declarada no pack (9.5) com participações reais (8.3-4):
    // liga + copa no mesmo ano — as 164 participações da copa (todas as divisões).
    const copa = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(copa).not.toBeNull();

    // Reabrir a copa (idempotente) não duplica participação.
    await abrirCopaDoAno(repositorios, 2027, 42);
    const totalParticipacoesComCopa = await contar(
      banco,
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(totalParticipacoesComCopa).toBe(164 + 164);

    const etapaDaCopa = await banco.select<
      { id: string; tipo: string; quantidade_participantes: number }[]
    >("SELECT id, tipo, quantidade_participantes FROM etapas WHERE temporada_id = $1", [
      copa!.temporadaId,
    ]);
    expect(etapaDaCopa).toEqual([
      { id: `mata-mata@${copa!.temporadaId}`, tipo: "mata-mata", quantidade_participantes: 164 },
    ]);

    // Vínculo multi-competição: um clube da copa tem participação na liga E na copa.
    const participacoesDaCopa = await repositorios.participacoes.listarDaTemporada(
      copa!.temporadaId,
    );
    expect(participacoesDaCopa).toHaveLength(164);
    const primeiroClube = participacoesDaCopa[0]!.clubeId;
    const temporadaDaLigaDoClube = await banco.select<{ temporada_id: number }[]>(
      `SELECT DISTINCT p.temporada_id FROM participacoes p
       JOIN etapas e ON e.id = p.etapa_id
       JOIN competicoes c ON c.id = (SELECT competicao_id FROM temporadas WHERE id = e.temporada_id)
       WHERE p.clube_id = $1 AND c.tipo = 'LIGA' LIMIT 1`,
      [primeiroClube],
    );
    const doClube = await repositorios.participacoes.listarDoClube(
      primeiroClube,
      copa!.temporadaId,
    );
    expect(doClube).toHaveLength(1);
    expect(doClube[0]?.etapaId).toBe(`mata-mata@${copa!.temporadaId}`);
    expect(temporadaDaLigaDoClube.length).toBeGreaterThan(0);
    const naLiga = await repositorios.participacoes.listarDoClube(
      primeiroClube,
      temporadaDaLigaDoClube[0]!.temporada_id,
    );
    expect(naLiga).toHaveLength(1);
  });

  it("persiste o grupo fixo declarado do clube (9.6)", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, packComGruposFixos());

    const linhas = await banco.select<{ grupo_fixo: string | null }[]>(
      "SELECT grupo_fixo FROM clubes ORDER BY id",
    );
    expect(linhas.map((l) => l.grupo_fixo)).toEqual(["a", "a", "b", "b"]);
  });

  it("persiste a inscrição no estadual e o atalho resolve os inscritos (9.40)", async () => {
    const banco = await criarBancoDeTeste();
    const pack = {
      formato: 1,
      nome: "Pack com Estadual",
      competicoes: [
        { nome: "Liga", tipo: "LIGA", nivel: 1 },
        { nome: "Estadual X", tipo: "ESTADUAL", sobem: 1 },
      ],
      clubes: [
        ...packComGruposFixos()
          .clubes.slice(0, 2)
          .map((c) => ({
            ...c,
            competicao: "Liga",
            grupo: undefined,
          })),
        ...packComGruposFixos()
          .clubes.slice(2)
          .map((c) => ({
            ...c,
            competicao: undefined,
            grupo: undefined,
            estadual: "Estadual X",
          })),
      ],
    } as unknown as Pack;
    await importarPackNoBanco(banco, pack);

    const coluna = await banco.select<{ estadual: string | null }[]>(
      "SELECT estadual FROM clubes ORDER BY id",
    );
    expect(coluna.map((l) => l.estadual)).toEqual([null, null, "Estadual X", "Estadual X"]);

    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const estadual = (await repositorios.competicoes.listar()).find((c) => c.tipo === "ESTADUAL")!;
    const inscritos = await repositorios.competicoes.listarIdsDosClubes(estadual.id);
    expect(inscritos).toHaveLength(2);
  });
});

/** Pack enxuto de uma competição de grupos com 4 clubes declarados (a/a/b/b). */
function packComGruposFixos(): Pack {
  const clube = (sufixo: string, grupo: string): Pack["clubes"][number] => ({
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
        posicao: "ATA",
        pe: "D",
        potencial: 80,
        atributos: { ritmo: 70, finalizacao: 75, passe: 60, drible: 65, defesa: 30, fisico: 68 },
      },
    ],
  });
  return {
    formato: 1,
    nome: "Pack Grupos Fixos",
    competicoes: [
      {
        nome: "Liga Grupos",
        tipo: "LIGA",
        nivel: 1,
        etapas: [
          {
            id: "regular",
            nome: "Regular",
            tipo: "grupo",
            sequencia: 1,
            partidasPorConfronto: 2,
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
