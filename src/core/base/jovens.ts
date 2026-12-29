import { Aleatorio } from "../aleatorio";
import type { AtributosGoleiro, AtributosLinha, Posicao } from "../modelos/jogador";
import {
  gerarAtributosGoleiro,
  gerarAtributosLinha,
  sortearNome,
  sortearPe,
} from "../pack/gerar-pack";

/**
 * Jovens da base (9.18): a cada virada de temporada, cada clube recebe
 * `JOVENS_POR_TEMPORADA` jovens procedurais (origem "gerado") na sua base —
 * piscina separada do elenco. Qualidade nasce da reputação do clube; o
 * potencial tem folga grande (a evolução por minutagem faz o resto).
 * Olheiros/detalhes de geração ficam para o futuro (decisão do Leonardo).
 */

export const JOVENS_POR_TEMPORADA = 2;
export const IDADE_MINIMA_BASE = 15;
export const IDADE_MAXIMA_BASE = 18;

/** Linhas de campo elegíveis (goleiro entra com chance própria). */
const LINHAS: readonly Exclude<Posicao, "GOL">[] = [
  "ZAG",
  "ZAG",
  "LD",
  "LE",
  "VOL",
  "MC",
  "MC",
  "MEI",
  "PON",
  "ATA",
];

export interface JovemGerado {
  nome: string;
  dataNascimento: string;
  nacionalidade: string;
  posicao: Posicao;
  pe: "D" | "E" | "A";
  potencial: number;
  origem: "gerado";
  atributos: AtributosLinha | AtributosGoleiro;
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, valor));
}

/** Gera os jovens do clube para a temporada que começa em `ano`. Determinístico pela seed. */
export function gerarJovens(
  ano: number,
  clubeId: number,
  reputacao: number,
  aleatorio: Aleatorio,
  nomesUsados: Set<string>,
): JovemGerado[] {
  const jovens: JovemGerado[] = [];
  for (let i = 0; i < JOVENS_POR_TEMPORADA; i++) {
    const qualidade = limitar(reputacao - 24 + aleatorio.inteiro(-6, 8), 30, 72);
    const posicao: Posicao = aleatorio.chance(0.12) ? "GOL" : aleatorio.escolher(LINHAS);
    const idade = aleatorio.inteiro(IDADE_MINIMA_BASE, IDADE_MAXIMA_BASE);
    const mes = String(aleatorio.inteiro(1, 12)).padStart(2, "0");
    const dia = String(aleatorio.inteiro(1, 28)).padStart(2, "0");
    jovens.push({
      nome: sortearNome(aleatorio, nomesUsados),
      dataNascimento: `${ano - idade}-${mes}-${dia}`,
      nacionalidade: "Brasil",
      posicao,
      pe: sortearPe(posicao, aleatorio),
      potencial: limitar(qualidade + aleatorio.inteiro(15, 35), 0, 99),
      origem: "gerado",
      atributos: gerarAtributos(posicao, qualidade, aleatorio),
    });
  }
  void clubeId; // identidade vem do insert; clubeId entra na seed do chamador
  return jovens;
}

function gerarAtributos(
  posicao: Posicao,
  qualidade: number,
  aleatorio: Aleatorio,
): AtributosLinha | AtributosGoleiro {
  if (posicao === "GOL") {
    // O gerador de pack usa o nome do pack (`velocidadeGol`); o core, `velocidade`.
    const pack = gerarAtributosGoleiro(qualidade, aleatorio);
    return {
      elasticidade: pack.elasticidade,
      manejo: pack.manejo,
      chute: pack.chute,
      reflexos: pack.reflexos,
      velocidade: pack.velocidadeGol,
      posicionamento: pack.posicionamento,
    };
  }
  return gerarAtributosLinha(posicao, qualidade, aleatorio);
}

/** Seed determinística por clube/temporada (mesma da geração de pack). */
export function seedDaBase(ano: number, clubeId: number): number {
  let hash = 5381;
  const chave = `base:${ano}:${clubeId}`;
  for (const caractere of chave) hash = ((hash << 5) + hash + caractere.codePointAt(0)!) >>> 0;
  return hash;
}
