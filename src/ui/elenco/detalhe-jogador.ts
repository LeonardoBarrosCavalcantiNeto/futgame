import type { AtributosGoleiro, AtributosLinha, Jogador, Pe } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { valorDeMercado as calcularValorDeMercado } from "../../core/mercado/valor-jogador";
import { calcularIdade, statusDoContrato } from "./elenco";

export interface LinhaAtributo {
  rotulo: string;
  valor: number;
}

export interface DetalheJogador {
  ovr: number;
  idade: number;
  statusContrato: string;
  peRotulo: string;
  /** Suspenso agora: jogos que ainda cumpre + motivo, ou null se disponível. */
  suspensao: { jogosRestantes: number; motivo: string } | null;
  /** Lesionado agora: gravidade + volta em <data> (N dias), ou null. */
  lesao: { gravidade: string; voltaEm: string; diasRestantes: number } | null;
  /** Fadiga atual (0 descansado – 100 exausto). */
  fadiga: number;
  /** Valor de mercado atual (para a venda). */
  valorDeMercado: number;
  /** Atributos na ordem de exibição (linha ou goleiro, conforme a posição). */
  atributos: LinhaAtributo[];
}

export function rotuloDoPe(pe: Pe): string {
  switch (pe) {
    case "D":
      return "Destro";
    case "E":
      return "Canhoto";
    case "A":
      return "Ambidestro";
  }
}

export const ROTULOS_LINHA: Record<keyof AtributosLinha, string> = {
  ritmo: "Ritmo",
  finalizacao: "Finalização",
  passe: "Passe",
  drible: "Drible",
  defesa: "Defesa",
  fisico: "Físico",
};

export const ROTULOS_GOLEIRO: Record<keyof AtributosGoleiro, string> = {
  elasticidade: "Elasticidade",
  manejo: "Manejo",
  chute: "Chute",
  reflexos: "Reflexos",
  velocidade: "Velocidade",
  posicionamento: "Posicionamento",
};

/** Linhas rotuladas dos atributos do jogador (linha ou goleiro), para fichas e detalhe. */
export function linhasDeAtributo(jogador: Jogador): LinhaAtributo[] {
  return jogador.posicao === "GOL"
    ? (Object.keys(ROTULOS_GOLEIRO) as (keyof AtributosGoleiro)[]).map((chave) => ({
        rotulo: ROTULOS_GOLEIRO[chave],
        valor: jogador.atributos[chave],
      }))
    : (Object.keys(ROTULOS_LINHA) as (keyof AtributosLinha)[]).map((chave) => ({
        rotulo: ROTULOS_LINHA[chave],
        valor: jogador.atributos[chave],
      }));
}

/** Monta o detalhe de um jogador para a tela (OVR, idade, contrato, pé, suspensão e atributos). */
export function montarDetalhe(
  jogador: Jogador,
  dataReferencia: string,
  suspensao: { jogosRestantes: number; motivo: string } | null = null,
  lesao: { gravidade: string; voltaEm: string; diasRestantes: number } | null = null,
  fadiga = 0,
  reputacaoDoClube = 50,
): DetalheJogador {
  const atributos = linhasDeAtributo(jogador);

  return {
    ovr: calcularOvr(jogador),
    idade: calcularIdade(jogador.dataNascimento, dataReferencia),
    statusContrato: statusDoContrato(jogador, dataReferencia),
    peRotulo: rotuloDoPe(jogador.pe),
    suspensao,
    lesao,
    fadiga,
    valorDeMercado: calcularValorDeMercado(jogador, reputacaoDoClube, dataReferencia),
    atributos,
  };
}
