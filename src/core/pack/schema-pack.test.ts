import { describe, it, expect } from "vitest";
import { packSchema } from "./schema-pack";

function criarPack() {
  return {
    formato: 1,
    nome: "Pack de Teste",
    competicoes: [{ nome: "Liga Alfa", tipo: "LIGA", nivel: 1 }],
    clubes: [
      {
        nome: "Clube Exemplo",
        sigla: "EXE",
        corPrimaria: "#ff0000",
        corSecundaria: "#ffffff",
        reputacao: 60,
        competicao: "Liga Alfa",
        jogadores: Array.from({ length: 18 }, (_, i) => ({
          nome: `Fulano da Silva ${i + 1}`,
          dataNascimento: "2000-05-10",
          nacionalidade: "Brasil",
          posicao: "ATA",
          pe: "D" as const,
          potencial: 80,
          atributos: {
            ritmo: 75,
            finalizacao: 78,
            passe: 60,
            drible: 70,
            defesa: 30,
            fisico: 68,
          },
        })),
      },
    ],
  };
}

describe("packSchema", () => {
  it("estadual com classificaPara para uma liga do pack é aceito (9.27)", () => {
    const pack = {
      ...criarPack(),
      competicoes: [
        { nome: "Liga Alfa", tipo: "LIGA", nivel: 1 },
        { nome: "Estadual Alfa", tipo: "ESTADUAL", sobem: 2, classificaPara: "Liga Alfa" },
      ],
    };
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("classificaPara inexistente, para não-liga ou para si mesmo é recusado (9.27)", () => {
    const base = criarPack();
    const comEstadual = (classificaPara: string, extra: object[] = []) => ({
      ...base,
      competicoes: [
        { nome: "Liga Alfa", tipo: "LIGA", nivel: 1 },
        { nome: "Estadual Alfa", tipo: "ESTADUAL", sobem: 1, classificaPara },
        ...extra,
      ],
    });
    expect(packSchema.safeParse(comEstadual("Liga Inexistente")).success).toBe(false);
    expect(
      packSchema.safeParse(
        comEstadual("Copa Alfa", [{ nome: "Copa Alfa", tipo: "COPA", nivel: null }]),
      ).success,
    ).toBe(false);
    expect(packSchema.safeParse(comEstadual("Estadual Alfa")).success).toBe(false);
  });

  it("estadual: inscrição do clube precisa citar uma competição ESTADUAL do pack (9.40)", () => {
    const base = criarPack();
    const comEstadual = (estadual?: string) => ({
      ...base,
      competicoes: [
        { nome: "Liga Alfa", tipo: "LIGA", nivel: 1 },
        { nome: "Estadual Alfa", tipo: "ESTADUAL", sobem: 1, classificaPara: "Liga Alfa" },
      ],
      clubes: [
        {
          ...base.clubes[0],
          ...(estadual ? { estadual } : {}),
        },
      ],
    });
    expect(packSchema.safeParse(comEstadual("Estadual Alfa")).success).toBe(true);
    // Citação de liga (não-estadual) ou de competição inexistente recusa.
    expect(packSchema.safeParse(comEstadual("Liga Alfa")).success).toBe(false);
    expect(packSchema.safeParse(comEstadual("Estadual Fantasma")).success).toBe(false);
  });

  it("aceita um pack válido", () => {
    expect(packSchema.safeParse(criarPack()).success).toBe(true);
  });

  it("rejeita elenco fora do limite global (18–30)", () => {
    const curto = criarPack();
    curto.clubes[0].jogadores = curto.clubes[0].jogadores.slice(0, 17);
    expect(packSchema.safeParse(curto).success).toBe(false);

    const longo = criarPack();
    longo.clubes[0].jogadores = [
      ...longo.clubes[0].jogadores,
      ...longo.clubes[0].jogadores.slice(0, 13),
    ];
    expect(longo.clubes[0].jogadores).toHaveLength(31);
    expect(packSchema.safeParse(longo).success).toBe(false);
  });

  it("aceita origem real/gerado do jogador e rejeita valor fora do enum (9.10)", () => {
    const pack = criarPack();
    Object.assign(pack.clubes[0].jogadores[0], { origem: "real" });
    expect(packSchema.safeParse(pack).success).toBe(true);
    Object.assign(pack.clubes[0].jogadores[0], { origem: "inventado" });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita cor fora do formato #rrggbb", () => {
    const pack = criarPack();
    pack.clubes[0].corPrimaria = "vermelho";
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita goleiro com atributos de linha", () => {
    const pack = criarPack();
    pack.clubes[0].jogadores[0].posicao = "GOL";
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita clube com competição inexistente", () => {
    const pack = criarPack();
    pack.clubes[0].competicao = "Liga Fantasma";
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita competição com país inexistente (FK do banco)", () => {
    const pack = {
      ...criarPack(),
      competicoes: [{ nome: "Liga Alfa", tipo: "LIGA", nivel: 1, paisId: "pais-fantasma" }],
    };
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita país com confederação inexistente (FK do banco)", () => {
    const pack = {
      ...criarPack(),
      paises: [{ id: "brasil", nome: "Brasil", confederacaoId: "conf-fantasma" }],
    };
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("aceita clube sem competição definida (8.2A: identidade sem divisão)", () => {
    const base = criarPack();
    const clube = base.clubes[0];
    const pack = {
      ...base,
      clubes: [
        {
          nome: clube.nome,
          sigla: clube.sigla,
          corPrimaria: clube.corPrimaria,
          corSecundaria: clube.corSecundaria,
          reputacao: clube.reputacao,
          jogadores: clube.jogadores,
        },
      ],
    };
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("rejeita campo desconhecido", () => {
    const pack = Object.assign(criarPack(), { campoExtra: 1 });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });
  it("aceita salário e fim de contrato opcionais", () => {
    const pack = criarPack();
    Object.assign(pack.clubes[0].jogadores[0], { salario: 8000, fimContrato: "2029-06-30" });
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  /** Pack de 4 clubes numa competição de grupos (a/b). */
  function criarPackComGrupos() {
    const pack = criarPack() as Record<string, unknown> & {
      competicoes: Record<string, unknown>[];
      clubes: Record<string, unknown>[];
    };
    pack.competicoes = [
      {
        nome: "Liga Alfa",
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
    ];
    const modelo = pack.clubes[0]!;
    pack.clubes = ["A", "B", "C", "D"].map((sufixo, i) => ({
      ...modelo,
      nome: `Clube ${sufixo}`,
      sigla: `C${sufixo}`,
      grupo: i < 2 ? "a" : "b",
    }));
    return pack;
  }

  it("aceita grupos fixos: todos os clubes da competição declaram grupo da etapa", () => {
    expect(packSchema.safeParse(criarPackComGrupos()).success).toBe(true);
  });

  it("rejeita declaração parcial de grupos (mistura declarado/sorteado)", () => {
    const pack = criarPackComGrupos();
    delete pack.clubes[3]!.grupo;
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita grupo que não existe na etapa regular da competição", () => {
    const pack = criarPackComGrupos();
    pack.clubes[0]!.grupo = "z";
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita grupo declarado em competição sem grupos na etapa", () => {
    const pack = criarPackComGrupos();
    (pack.competicoes[0]!.etapas as Record<string, unknown>[])[0]!.grupos = undefined;
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("aceita pack formato 2 com países, confederações e etapas", () => {
    const pack = criarPack();
    const pack2 = {
      ...pack,
      formato: 2,
      confederacoes: [{ id: "conmebol", nome: "CONMEBOL" }],
      paises: [{ id: "brasil", nome: "Brasil", confederacaoId: "conmebol" }],
      competicoes: [
        {
          ...pack.competicoes[0],
          id: "br-serie-a",
          formatoId: "round_robin",
          paisId: "brasil",
          confederacaoId: "conmebol",
          etapas: [
            {
              id: "regular",
              nome: "Fase regular",
              tipo: "liga",
              sequencia: 1,
              partidasPorConfronto: 2,
              mandoInvertido: true,
              quantidadeParticipantes: 20,
              pontosVitoria: 3,
              pontosEmpate: 1,
              pontosDerrota: 0,
            },
          ],
        },
      ],
    };
    expect(packSchema.safeParse(pack2).success).toBe(true);
    // Formato 1 continua válido (retrocompatível).
    expect(packSchema.safeParse(criarPack()).success).toBe(true);
  });

  it("aceita competição com regulamento de acesso/rebaixamento (8.3)", () => {
    const pack = criarPack();
    Object.assign(pack.competicoes[0], { sobem: 0, descem: 4 });
    expect(packSchema.safeParse(pack).success).toBe(true);

    Object.assign(pack.competicoes[0], { sobem: -1 });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita etapa com partidasPorConfronto fora de 1/2", () => {
    const pack = {
      ...criarPack(),
      formato: 2,
      competicoes: [
        {
          nome: "Liga Alfa",
          tipo: "LIGA",
          nivel: 1,
          etapas: [
            {
              id: "e",
              nome: "Fase",
              tipo: "liga",
              sequencia: 1,
              partidasPorConfronto: 3,
              mandoInvertido: true,
              quantidadeParticipantes: 20,
              pontosVitoria: 3,
              pontosEmpate: 1,
              pontosDerrota: 0,
            },
          ],
        },
      ],
    };
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita fim de contrato fora do formato", () => {
    const pack = criarPack();
    Object.assign(pack.clubes[0].jogadores[0], { fimContrato: "30/06/2029" });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });
});

describe("manifesto do pack (8.1a)", () => {
  const manifesto = {
    id: "pack:brasil:padrao",
    versao: "1.0.0",
    nome: "Brasil — padrão",
    dependencias: [],
  };

  it("aceita pack com manifesto", () => {
    const pack = Object.assign(criarPack(), { manifesto });
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("aceita manifesto com fontes (IA-2) e rejeita fonte sem nome ou data fora de AAAA-MM-DD", () => {
    const comFontes = Object.assign(criarPack(), {
      manifesto: {
        ...manifesto,
        fontes: [{ nome: "OpenFootball", licenca: "CC0-1.0", dataConsulta: "2026-12-29" }],
      },
    });
    expect(packSchema.safeParse(comFontes).success).toBe(true);

    const semNome = Object.assign(criarPack(), {
      manifesto: { ...manifesto, fontes: [{ nome: "" }] },
    });
    expect(packSchema.safeParse(semNome).success).toBe(false);

    const dataRuim = Object.assign(criarPack(), {
      manifesto: { ...manifesto, fontes: [{ nome: "X", dataConsulta: "29/12/2026" }] },
    });
    expect(packSchema.safeParse(dataRuim).success).toBe(false);
  });

  it("rejeita manifesto com id fora do formato pack:<pais>:<slug>", () => {
    const pack = Object.assign(criarPack(), {
      manifesto: { ...manifesto, id: "brasil" },
    });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita versão que não é MAIOR.MENOR.CORRECAO", () => {
    const pack = Object.assign(criarPack(), {
      manifesto: { ...manifesto, versao: "1.0" },
    });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita pack dependendo de si mesmo", () => {
    const pack = Object.assign(criarPack(), {
      manifesto: { ...manifesto, dependencias: [manifesto.id] },
    });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita dependência repetida", () => {
    const pack = Object.assign(criarPack(), {
      manifesto: {
        ...manifesto,
        dependencias: ["pack:argentina:padrao", "pack:argentina:padrao"],
      },
    });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita checksum que não é sha256 hexadecimal", () => {
    const pack = Object.assign(criarPack(), {
      manifesto: { ...manifesto, checksum: "abc" },
    });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });
});

describe("códigos externos no pack (8.1a)", () => {
  function clubeComCodigo(codigo: string, jogadores: Array<Record<string, unknown>> = []) {
    const base = criarPack().clubes[0];
    return { ...base, codigo, jogadores };
  }

  function jogadorComCodigo(codigo: string) {
    return { ...criarPack().clubes[0].jogadores[0], codigo };
  }

  it("aceita pack com código de clube e de jogadores", () => {
    const jogadores = criarPack().clubes[0].jogadores.map((jogador, indice) =>
      indice === 0 ? jogadorComCodigo("player:fulano-da-silva") : { ...jogador },
    ) as Array<Record<string, unknown>>;
    const pack = {
      ...criarPack(),
      clubes: [clubeComCodigo("club:brasil:clube-exemplo", jogadores)],
    };
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("rejeita código de clube fora do formato club:<pais>:<slug>", () => {
    const pack = { ...criarPack(), clubes: [clubeComCodigo("Clube Exemplo")] };
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita código de jogador fora do formato player:<slug>", () => {
    const pack = {
      ...criarPack(),
      clubes: [
        clubeComCodigo("club:brasil:clube-exemplo", [jogadorComCodigo("club:brasil:fulano")]),
      ],
    };
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita código de clube repetido no mesmo pack", () => {
    const pack = {
      ...criarPack(),
      clubes: [
        clubeComCodigo("club:brasil:clube-exemplo"),
        clubeComCodigo("club:brasil:clube-exemplo"),
      ],
    };
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita código de jogador repetido no mesmo pack", () => {
    const pack = {
      ...criarPack(),
      clubes: [
        clubeComCodigo("club:brasil:clube-a", [jogadorComCodigo("player:fulano-da-silva")]),
        clubeComCodigo("club:brasil:clube-b", [jogadorComCodigo("player:fulano-da-silva")]),
      ],
    };
    expect(packSchema.safeParse(pack).success).toBe(false);
  });
});

describe("identidade permanente no clube do pack (8.2A)", () => {
  it("aceita clube com país, cidade e estádio", () => {
    const pack = criarPack();
    Object.assign(pack, { paises: [{ id: "brasil", nome: "Brasil", confederacaoId: null }] });
    const clube = pack.clubes[0];
    Object.assign(clube, {
      paisId: "brasil",
      cidade: "Cidade A",
      estadio: { nome: "Arena A", cidade: "Cidade A", capacidade: 40000 },
    });
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("rejeita paisId que não está na lista de países do pack", () => {
    const pack = criarPack();
    Object.assign(pack.clubes[0], { paisId: "argentina" });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita estádio sem país declarado (código do estádio tem namespace do país)", () => {
    const pack = criarPack();
    Object.assign(pack.clubes[0], { cidade: "Cidade A", estadio: { nome: "Arena A" } });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejeita estádio com capacidade negativa", () => {
    const pack = criarPack();
    Object.assign(pack, { paises: [{ id: "brasil", nome: "Brasil", confederacaoId: null }] });
    Object.assign(pack.clubes[0], {
      paisId: "brasil",
      estadio: { nome: "Arena A", capacidade: -1 },
    });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });
});
