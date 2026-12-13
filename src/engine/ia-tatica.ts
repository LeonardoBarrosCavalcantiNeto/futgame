import type { Jogador } from "../core/modelos/jogador";
import { calcularOvr } from "../core/ovr/calcular-ovr";
import { montarEscalacao } from "./montar-escalacao";
import type { Tatica } from "./tatica";
import type { Escalacao, Formacao } from "./tipos-partida";

const FORMACOES_LISTA: readonly Formacao[] = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2"];

/**
 * Força média do elenco (OVR médio dos melhores 11 por posição não importa aqui:
 * é só a média geral, para comparar times).
 */
export function forcaMediaDoElenco(elenco: readonly Jogador[]): number {
  if (elenco.length === 0) return 0;
  const soma = elenco.reduce((total, jogador) => total + calcularOvr(jogador), 0);
  return soma / elenco.length;
}

/**
 * Escolhe a formação que melhor aproveita o elenco: monta o time em cada esquema
 * e fica com o de maior soma de OVR dos titulares (desempate pela ordem da lista).
 */
export function escolherFormacaoDaCPU(elenco: readonly Jogador[], clubeId: number): Formacao {
  let melhor: Formacao = "4-3-3";
  let melhorSoma = -1;
  for (const formacao of FORMACOES_LISTA) {
    try {
      const escalacao = montarEscalacao([...elenco], formacao, clubeId);
      const soma = escalacao.titulares.reduce((total, jogador) => total + calcularOvr(jogador), 0);
      if (soma > melhorSoma) {
        melhorSoma = soma;
        melhor = formacao;
      }
    } catch {
      // Elenco não fecha a formação: ignora.
    }
  }
  return melhor;
}

/**
 * Mentalidade da CPU pela força relativa: bem mais forte vai para cima,
 * bem mais fraco se fecha, o resto fica equilibrado.
 */
export function escolherMentalidadeDaCPU(
  forcaDoClube: number,
  forcaDoAdversario: number,
): Tatica["mentalidade"] {
  const diferenca = forcaDoClube - forcaDoAdversario;
  if (diferenca >= 4) return "ofensiva";
  if (diferenca <= -4) return "defensiva";
  return "equilibrada";
}

/**
 * Ajuste da CPU no intervalo conforme o placar do primeiro tempo:
 * perdendo por 2+, vai para cima; perdendo, adianta as linhas;
 * ganhando por 2+, fecha (defensiva/recuadas); ganhando por 1, mantém.
 */
export function ajustarTaticaNoIntervalo(
  tatica: Tatica,
  golsDoClube: number,
  golsDoAdversario: number,
): Tatica {
  const saldo = golsDoClube - golsDoAdversario;
  if (saldo <= -2) return { mentalidade: "ofensiva", linhas: "adiantadas" };
  if (saldo === -1) return { ...tatica, linhas: "adiantadas" };
  if (saldo >= 2) return { mentalidade: "defensiva", linhas: "recuadas" };
  return tatica;
}

/** Monta a escalação + tática que a CPU usa numa partida (formação pelo elenco, mentalidade pela força). */
export function escalacaoDaCPU(
  elenco: readonly Jogador[],
  clubeId: number,
  forcaDoAdversario: number,
): { escalacao: Escalacao; tatica: Tatica } {
  const formacao = escolherFormacaoDaCPU(elenco, clubeId);
  const escalacao = montarEscalacao([...elenco], formacao, clubeId);
  const tatica: Tatica = {
    mentalidade: escolherMentalidadeDaCPU(forcaMediaDoElenco(elenco), forcaDoAdversario),
    linhas: "normais",
  };
  return { escalacao, tatica };
}
