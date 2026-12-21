import { describe, expect, it } from "vitest";
import {
  gerarPackDePais,
  rodadasDaFaseRegular,
  vagasEliminatorias,
  validarMoldePais,
  type MoldeDivisao,
  type MoldePais,
} from "./molde-competicao";
import { packSchema } from "./schema-pack";
import type { DadosClube } from "./gerar-pack";

function clubesFicticios(prefixo: string, quantidade: number): DadosClube[] {
  return Array.from({ length: quantidade }, (_, i) => [
    `Clube ${prefixo} ${i + 1}`,
    `${prefixo}${i + 1}`.slice(0, 4).toUpperCase(),
    "#3366cc",
    "#ffffff",
  ]);
}

function divisao(
  parcial: Partial<MoldeDivisao> & Pick<MoldeDivisao, "nome" | "clubes">,
): MoldeDivisao {
  return {
    formato: "turno-returno",
    reputacaoTopo: 80,
    reputacaoBase: 60,
    sobem: 0,
    descem: 0,
    ...parcial,
  };
}

function moldeValido(): MoldePais {
  return {
    id: "teste",
    nomeDoPack: "Pack Teste",
    divisoes: [
      divisao({ nome: "Série A", clubes: 8, descem: 2 }),
      divisao({
        nome: "Série B",
        clubes: 8,
        reputacaoTopo: 65,
        reputacaoBase: 45,
        sobem: 2,
      }),
    ],
    clubesPorDivisao: [clubesFicticios("A", 8), clubesFicticios("B", 8)],
  };
}

describe("molde de competição", () => {
  it("gera pack válido no schema com níveis por divisão", () => {
    const pack = gerarPackDePais(moldeValido(), 7);
    expect(packSchema.parse(pack)).toBeTruthy();
    expect(pack.formato).toBe(2);
    expect(
      pack.competicoes.map((c) => ({
        nome: c.nome,
        tipo: c.tipo,
        nivel: c.nivel,
        formatoId: c.formatoId,
      })),
    ).toEqual([
      { nome: "Série A", tipo: "LIGA", nivel: 1, formatoId: "liga-turno-returno" },
      { nome: "Série B", tipo: "LIGA", nivel: 2, formatoId: "liga-turno-returno" },
    ]);
    expect(pack.competicoes[0]?.etapas?.[0]?.id).toBe("regular");
    expect(pack.clubes).toHaveLength(16);
    expect(pack.clubes[0]?.jogadores.length).toBeGreaterThanOrEqual(18);
    // Determinístico: mesma seed, mesmo pack.
    expect(gerarPackDePais(moldeValido(), 7)).toEqual(pack);
  });

  it("divisão de grupos-mata-mata emite os grupos declarados na etapa (8.4)", () => {
    const pack = gerarPackDePais(
      {
        id: "grupos",
        nomeDoPack: "Grupos",
        divisoes: [
          divisao({
            nome: "Liga Grupos",
            clubes: 16,
            formato: "grupos-mata-mata",
            grupos: 4,
            classificadosPorGrupo: 2,
          }),
        ],
        clubesPorDivisao: [clubesFicticios("G", 16)],
      },
      3,
    );
    const etapa = pack.competicoes[0]?.etapas?.[0];
    expect(etapa?.tipo).toBe("grupo");
    expect(etapa?.grupos).toEqual([
      { id: "a", nome: "Grupo A" },
      { id: "b", nome: "Grupo B" },
      { id: "c", nome: "Grupo C" },
      { id: "d", nome: "Grupo D" },
    ]);
    // Mata-mata pós-grupos (8.4-3): 2 classificados × 4 grupos = 8 na chave.
    expect(pack.competicoes[0]?.etapas).toHaveLength(2);
    expect(pack.competicoes[0]?.etapas?.[1]).toMatchObject({
      id: "mata-mata",
      tipo: "mata-mata",
      sequencia: 2,
      partidasPorConfronto: 1,
      quantidadeParticipantes: 8,
    });
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("divisão de playoffs emite a etapa eliminatória após a regular (8.4-2)", () => {
    const pack = gerarPackDePais(
      {
        id: "playoffs",
        nomeDoPack: "Playoffs",
        divisoes: [
          divisao({
            nome: "Liga Playoffs",
            clubes: 12,
            formato: "playoffs",
            classificadosPlayoffs: 4,
          }),
        ],
        clubesPorDivisao: [clubesFicticios("P", 12)],
      },
      3,
    );
    const competicao = pack.competicoes[0];
    expect(competicao?.formatoId).toBe("hibrido-liga-playoffs");
    expect(competicao?.etapas).toHaveLength(2);
    expect(competicao?.etapas?.[0]).toMatchObject({ id: "regular", tipo: "liga", sequencia: 1 });
    expect(competicao?.etapas?.[1]).toMatchObject({
      id: "playoffs",
      tipo: "playoff",
      sequencia: 2,
      partidasPorConfronto: 1,
      quantidadeParticipantes: 4,
    });
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("divisão de suíço emite a etapa suica com as rodadas declaradas (8.4-4)", () => {
    const divisaoSuica = divisao({
      nome: "Liga Suica",
      clubes: 12,
      formato: "suico",
      rodadasSuicas: 5,
    });
    const pack = gerarPackDePais(
      {
        id: "suico",
        nomeDoPack: "Suico",
        divisoes: [divisaoSuica],
        clubesPorDivisao: [clubesFicticios("S", 12)],
      },
      3,
    );
    const competicao = pack.competicoes[0];
    expect(competicao?.formatoId).toBe("sistema-suico");
    expect(competicao?.etapas?.[0]).toMatchObject({
      tipo: "suico",
      partidasPorConfronto: 1,
      quantidadeParticipantes: 12,
      rodadas: 5,
    });
    expect(rodadasDaFaseRegular(divisaoSuica)).toBe(5);
    expect(packSchema.safeParse(pack).success).toBe(true);
  });

  it("rejeita acesso/rebaixamento que não fecha entre divisões", () => {
    const molde = moldeValido();
    const quebrado: MoldePais = {
      ...molde,
      divisoes: [molde.divisoes[0]!, divisao({ nome: "Série B", clubes: 8, sobem: 3 })],
    };
    expect(() => validarMoldePais(quebrado)).toThrow(/não fecha/);
  });

  it("rejeita contagem de clubes divergente da lista", () => {
    const molde = moldeValido();
    expect(() =>
      validarMoldePais({
        ...molde,
        clubesPorDivisao: [clubesFicticios("A", 7), clubesFicticios("B", 8)],
      }),
    ).toThrow(/declara 8 clubes, mas a lista tem 7/);
  });

  it("rodadas por formato e vagas eliminatórias", () => {
    expect(rodadasDaFaseRegular(divisao({ nome: "X", clubes: 20 }))).toBe(38);
    expect(rodadasDaFaseRegular(divisao({ nome: "X", clubes: 20, formato: "turno-unico" }))).toBe(
      19,
    );
    expect(
      rodadasDaFaseRegular(
        divisao({ nome: "X", clubes: 16, formato: "grupos-mata-mata", grupos: 4 }),
      ),
    ).toBe(6); // grupo de 4: ida e volta = 6 rodadas

    expect(
      vagasEliminatorias(
        divisao({
          nome: "X",
          clubes: 32,
          formato: "grupos-mata-mata",
          grupos: 8,
          classificadosPorGrupo: 2,
        }),
      ),
    ).toBe(16);
    expect(
      vagasEliminatorias(
        divisao({ nome: "X", clubes: 30, formato: "playoffs", classificadosPlayoffs: 18 }),
      ),
    ).toBe(18);
    expect(vagasEliminatorias(divisao({ nome: "X", clubes: 20 }))).toBe(0);
  });

  it("valida parâmetros de grupos e playoffs", () => {
    expect(() =>
      validarMoldePais({
        id: "x",
        nomeDoPack: "X",
        divisoes: [divisao({ nome: "G", clubes: 20, formato: "grupos-mata-mata", grupos: 3 })],
        clubesPorDivisao: [clubesFicticios("G", 20)],
      }),
    ).toThrow(/grupos/);
    expect(() =>
      validarMoldePais({
        id: "x",
        nomeDoPack: "X",
        divisoes: [
          divisao({ nome: "P", clubes: 20, formato: "playoffs", classificadosPlayoffs: 1 }),
        ],
        clubesPorDivisao: [clubesFicticios("P", 20)],
      }),
    ).toThrow(/playoffs/);
  });
});
