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
        jogadores: [
          {
            nome: "Fulano da Silva",
            dataNascimento: "2000-05-10",
            nacionalidade: "Brasil",
            posicao: "ATA",
            pe: "D",
            potencial: 80,
            atributos: {
              ritmo: 75,
              finalizacao: 78,
              passe: 60,
              drible: 70,
              defesa: 30,
              fisico: 68,
            },
          },
        ],
      },
    ],
  };
}

describe("packSchema", () => {
  it("aceita um pack válido", () => {
    expect(packSchema.safeParse(criarPack()).success).toBe(true);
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

  it("rejeita campo desconhecido", () => {
    const pack = Object.assign(criarPack(), { campoExtra: 1 });
    expect(packSchema.safeParse(pack).success).toBe(false);
  });
  it("aceita salário e fim de contrato opcionais", () => {
    const pack = criarPack();
    Object.assign(pack.clubes[0].jogadores[0], { salario: 8000, fimContrato: "2029-06-30" });
    expect(packSchema.safeParse(pack).success).toBe(true);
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
