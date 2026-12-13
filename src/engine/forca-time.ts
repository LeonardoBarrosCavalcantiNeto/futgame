import type { Posicao } from "../core/modelos/jogador";
import { calcularOvr } from "../core/ovr/calcular-ovr";
import { jogadoresEmCampo } from "./em-campo";
import { FORMACOES } from "./formacoes";
import { fatorDaFadiga } from "../core/fadiga/fadiga";
import { fatorDeRendimento } from "../core/moral/moral";
import { aplicarTatica, type Tatica } from "./tatica";
import type { Escalacao } from "./tipos-partida";

export interface ForcaTime {
  goleiro: number;
  defesa: number;
  meio: number;
  ataque: number;
}

type Setor = keyof ForcaTime;

/** Parte da força do setor que se perde quando todos os seus jogadores estão fora (proporcional aos ausentes). */
export const PENALIDADE_POR_AUSENTE = 0.6;

export function setorDaPosicao(posicao: Posicao): Setor {
  switch (posicao) {
    case "GOL":
      return "goleiro";
    case "ZAG":
    case "LD":
    case "LE":
      return "defesa";
    case "VOL":
    case "MC":
    case "MEI":
      return "meio";
    case "PON":
    case "ATA":
      return "ataque";
  }
}

export function calcularForca(
  escalacao: Escalacao,
  expulsos: ReadonlySet<number> = new Set(),
  substitutoDoGoleiro?: { jogadorId: number; sacrificouId?: number },
  tatica?: Tatica,
  /** Moral por jogador (0–100); ausente = neutra, sem efeito. */
  moralPorJogador?: ReadonlyMap<number, number>,
  /** Fadiga por jogador (0–100); ausente = descansado, sem efeito. */
  fadigaPorJogador?: ReadonlyMap<number, number>,
): ForcaTime {
  const vagas = FORMACOES[escalacao.formacao];
  if (escalacao.titulares.length !== vagas.length) {
    throw new Error(
      `Escalação inválida: ${escalacao.titulares.length} titulares para ${escalacao.formacao}.`,
    );
  }

  const somas: Record<Setor, number> = { goleiro: 0, defesa: 0, meio: 0, ataque: 0 };
  const contagens: Record<Setor, number> = { goleiro: 0, defesa: 0, meio: 0, ataque: 0 };

  for (const { jogador, vaga } of jogadoresEmCampo(escalacao, expulsos, substitutoDoGoleiro)) {
    const setor = setorDaPosicao(vaga.posicao);
    const moral = moralPorJogador?.get(jogador.id);
    const fatorMoral = moral !== undefined ? fatorDeRendimento(moral) : 1;
    const fadiga = fadigaPorJogador?.get(jogador.id);
    const fatorFadiga = fadiga !== undefined ? fatorDaFadiga(fadiga) : 1;
    somas[setor] += calcularOvr(jogador) * fatorMoral * fatorFadiga;
    contagens[setor] += 1;
  }

  const vagasPorSetor: Record<Setor, number> = { goleiro: 0, defesa: 0, meio: 0, ataque: 0 };
  for (const vaga of vagas) vagasPorSetor[setorDaPosicao(vaga.posicao)] += 1;

  const media = (setor: Setor): number => {
    if (contagens[setor] === 0) return 0;
    const ausentes = Math.max(0, vagasPorSetor[setor] - contagens[setor]);
    const penalidade = 1 - (PENALIDADE_POR_AUSENTE * ausentes) / vagasPorSetor[setor];
    return (somas[setor] / contagens[setor]) * penalidade;
  };

  const base: ForcaTime = {
    goleiro: media("goleiro"),
    defesa: media("defesa"),
    meio: media("meio"),
    ataque: media("ataque"),
  };
  return tatica ? aplicarTatica(base, tatica) : base;
}
