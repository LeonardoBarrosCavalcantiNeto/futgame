import { describe, it, expect } from "vitest";
import type { Jogador, Posicao } from "../core/modelos/jogador";
import { criarJogador } from "./auxiliares-teste";
import { FORMACOES } from "./formacoes";
import { montarEscalacao } from "./montar-escalacao";
import type { Formacao } from "./tipos-partida";

const POSICOES_ELENCO: Posicao[] = [
  "GOL",
  "GOL",
  "ZAG",
  "ZAG",
  "ZAG",
  "ZAG",
  "LD",
  "LD",
  "LE",
  "LE",
  "VOL",
  "VOL",
  "MC",
  "MC",
  "MC",
  "MEI",
  "PON",
  "PON",
  "ATA",
  "ATA",
];

function elencoCompleto(valor = 70): Jogador[] {
  return POSICOES_ELENCO.map((posicao, i) => criarJogador(i + 1, posicao, valor));
}

describe("montarEscalacao", () => {
  it.each(Object.keys(FORMACOES) as Formacao[])(
    "monta 11 titulares na ordem das vagas da %s",
    (formacao) => {
      const escalacao = montarEscalacao(elencoCompleto(), formacao, 7);
      expect(escalacao.clubeId).toBe(7);
      expect(escalacao.formacao).toBe(formacao);
      expect(escalacao.titulares).toHaveLength(11);
      expect(escalacao.titulares[0]?.posicao).toBe("GOL");
      escalacao.titulares.forEach((jogador, i) => {
        expect(jogador.posicao).toBe(FORMACOES[formacao][i]?.posicao);
      });
    },
  );

  it("não repete jogadores e separa o restante como reservas", () => {
    const elenco = elencoCompleto();
    const escalacao = montarEscalacao(elenco, "4-3-3", 1);
    const ids = [...escalacao.titulares, ...escalacao.reservas].map((j) => j.id);
    expect(new Set(ids).size).toBe(elenco.length);
    expect(escalacao.reservas).toHaveLength(elenco.length - 11);
  });

  it("escolhe o melhor jogador de cada posição", () => {
    const elenco = [
      ...elencoCompleto(60),
      criarJogador(100, "GOL", 85),
      criarJogador(101, "ATA", 90),
    ];
    const escalacao = montarEscalacao(elenco, "4-3-3", 1);
    expect(escalacao.titulares[0]?.id).toBe(100);
    expect(escalacao.titulares[9]?.id).toBe(101);
  });

  it("ordena os reservas do maior para o menor OVR", () => {
    const elenco = [
      ...elencoCompleto(60),
      criarJogador(100, "MC", 65),
      criarJogador(101, "MC", 75),
    ];
    const escalacao = montarEscalacao(elenco, "4-3-3", 1);
    const comMais = montarEscalacao(
      [...elenco, criarJogador(102, "MC", 70), criarJogador(103, "MC", 80)],
      "4-3-3",
      1,
    );
    const reservasMais = comMais.reservas.map((j) => j.id);
    expect(comMais.titulares.map((j) => j.id)).toEqual(expect.arrayContaining([103, 101]));
    expect(reservasMais.indexOf(102)).toBeLessThan(reservasMais.indexOf(100));
    expect(reservasMais.indexOf(100)).toBeLessThan(reservasMais.indexOf(13));
    expect(escalacao.titulares.map((j) => j.id)).toContain(101);
    expect(escalacao.titulares.map((j) => j.id)).toContain(100);
  });

  it("desempata pelo menor id", () => {
    const elenco = [...elencoCompleto(70), criarJogador(100, "GOL", 70)];
    const escalacao = montarEscalacao(elenco, "4-3-3", 1);
    expect(escalacao.titulares[0]?.id).toBe(1);
  });

  it("preenche vaga sem jogador da posição com o melhor jogador de linha restante", () => {
    const elenco = elencoCompleto(60).filter((j) => j.posicao !== "VOL");
    elenco.push(criarJogador(100, "MC", 80));
    const escalacao = montarEscalacao(elenco, "4-3-3", 1);
    expect(escalacao.titulares).toHaveLength(11);
    expect(escalacao.titulares[5]?.posicao).not.toBe("GOL");
  });

  it("não usa jogador de linha no gol", () => {
    const elenco = elencoCompleto().filter((j) => j.posicao !== "GOL");
    expect(() => montarEscalacao(elenco, "4-3-3", 1)).toThrow();
  });

  it("falha com elenco menor que 11", () => {
    expect(() => montarEscalacao(elencoCompleto().slice(0, 10), "4-3-3", 1)).toThrow();
  });

  it("não altera o elenco recebido", () => {
    const elenco = elencoCompleto();
    const copia = [...elenco];
    montarEscalacao(elenco, "4-4-2", 1);
    expect(elenco).toEqual(copia);
  });
});
