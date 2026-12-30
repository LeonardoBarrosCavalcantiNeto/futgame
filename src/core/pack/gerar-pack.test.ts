import { describe, expect, it } from "vitest";
import { FORMACOES } from "../../engine/formacoes";
import type { Jogador } from "../modelos/jogador";
import { calcularOvr } from "../ovr/calcular-ovr";
import { gerarPackDesenvolvimento } from "./gerar-pack";
import { packSchema, type Pack } from "./schema-pack";

type ClubeDoPack = Pack["clubes"][number];
type JogadorDoPack = ClubeDoPack["jogadores"][number];

const pack = gerarPackDesenvolvimento(1);
const serieA = pack.clubes.filter((c) => c.competicao === "Série A");
const serieB = pack.clubes.filter((c) => c.competicao === "Série B");

describe("gerarPackDesenvolvimento — copa nacional declarada (9.7)", () => {
  it("declara a Copa do Brasil como copa nacional (todas as divisões)", () => {
    const copa = pack.competicoes.find((c) => c.tipo === "COPA");
    expect(copa).toMatchObject({
      nome: "Copa do Brasil",
      tipo: "COPA",
      formatoId: "copa-nacional",
      etapas: [expect.objectContaining({ tipo: "mata-mata", quantidadeParticipantes: 40 })],
    });
  });
});

function media(valores: number[]): number {
  return valores.reduce((soma, v) => soma + v, 0) / valores.length;
}

function elencoCompleto(clube: ClubeDoPack): boolean {
  const contar = (posicao: string) => clube.jogadores.filter((j) => j.posicao === posicao).length;
  if (clube.jogadores.length < 18 || contar("GOL") < 2) return false;
  return Object.values(FORMACOES).every((vagas) => {
    const exigidas = new Map<string, number>();
    for (const vaga of vagas) {
      exigidas.set(vaga.posicao, (exigidas.get(vaga.posicao) ?? 0) + 1);
    }
    return [...exigidas].every(([posicao, quantidade]) => contar(posicao) >= quantidade);
  });
}

function paraJogador(jogador: JogadorDoPack, id: number): Jogador {
  const base = {
    id,
    nome: jogador.nome,
    dataNascimento: jogador.dataNascimento,
    nacionalidade: jogador.nacionalidade,
    pe: jogador.pe,
    potencial: jogador.potencial,
    contrato: null,
  };
  if (jogador.posicao === "GOL" && "reflexos" in jogador.atributos) {
    const { velocidadeGol, ...resto } = jogador.atributos;
    return { ...base, posicao: "GOL", atributos: { ...resto, velocidade: velocidadeGol } };
  }
  if (jogador.posicao !== "GOL" && "ritmo" in jogador.atributos) {
    return { ...base, posicao: jogador.posicao, atributos: jogador.atributos };
  }
  throw new Error(`Atributos incompatíveis com a posição de ${jogador.nome}.`);
}

describe("gerarPackDesenvolvimento", () => {
  it("é válido segundo o schema", () => {
    const resultado = packSchema.safeParse(pack);
    if (!resultado.success) console.log(resultado.error.issues);
    expect(resultado.success).toBe(true);
  });

  it("tem as duas ligas, 4 estaduais e a copa, com 20 clubes por liga", () => {
    expect(pack.competicoes.map((c) => c.nome)).toEqual([
      "Série A",
      "Série B",
      "Estadual Leste",
      "Estadual Oeste",
      "Estadual Norte",
      "Estadual Sul",
      "Copa do Brasil",
    ]);
    expect(serieA).toHaveLength(20);
    expect(serieB).toHaveLength(20);
    // Os 40 clubes distribuídos, 10 por estadual (9.40b).
    const porEstadual = new Map<string, number>();
    for (const clube of pack.clubes) {
      porEstadual.set(clube.estadual!, (porEstadual.get(clube.estadual!) ?? 0) + 1);
    }
    expect([...porEstadual.values()]).toEqual([10, 10, 10, 10]);
  });

  it("não repete nome nem sigla de clube", () => {
    expect(new Set(pack.clubes.map((c) => c.nome)).size).toBe(40);
    expect(new Set(pack.clubes.map((c) => c.sigla)).size).toBe(40);
  });

  it("dá 20 jogadores de nomes únicos a cada clube", () => {
    for (const clube of pack.clubes) {
      expect(clube.jogadores).toHaveLength(20);
    }
    const nomes = pack.clubes.flatMap((c) => c.jogadores.map((j) => j.nome));
    expect(new Set(nomes).size).toBe(800);
  });

  it("deixa todos os clubes com elenco completo para todas as formações", () => {
    for (const clube of pack.clubes) {
      expect(elencoCompleto(clube)).toBe(true);
    }
  });

  it("sorteia idades entre 17 e 36 anos", () => {
    for (const clube of pack.clubes) {
      for (const jogador of clube.jogadores) {
        const ano = Number(jogador.dataNascimento.slice(0, 4));
        expect(ano).toBeGreaterThanOrEqual(1991);
        expect(ano).toBeLessThanOrEqual(2010);
      }
    }
  });

  it("é reproduzível com a mesma seed e muda com outra", () => {
    expect(gerarPackDesenvolvimento(7)).toEqual(gerarPackDesenvolvimento(7));
    expect(gerarPackDesenvolvimento(1)).not.toEqual(gerarPackDesenvolvimento(2));
  });

  it("deixa a Série A mais forte que a Série B", () => {
    expect(media(serieA.map((c) => c.reputacao))).toBeGreaterThan(
      media(serieB.map((c) => c.reputacao)),
    );

    const ovrMedio = (clubes: ClubeDoPack[]): number =>
      media(
        clubes.flatMap((clube) =>
          clube.jogadores.map((jogador, i) => calcularOvr(paraJogador(jogador, i))),
        ),
      );
    const mediaA = ovrMedio(serieA);
    const mediaB = ovrMedio(serieB);
    console.log("OVR médio dos elencos:", { serieA: mediaA, serieB: mediaB });
    expect(mediaA).toBeGreaterThan(mediaB);
    expect(mediaA - mediaB).toBeLessThan(15);
  });
});
