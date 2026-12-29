import type { Jogador } from "../core/modelos/jogador";
import type { Escalacao, Formacao } from "./tipos-partida";
import { montarAPartirDaOrdem } from "./montar-escalacao";
import { calcularOvr } from "../core/ovr/calcular-ovr";

/**
 * Assistente de escalação (9.16): sugere titulares/banco considerando
 * disponibilidade (suspenso/lesionado fora), fadiga (mesma penalidade da
 * partida: até −12% na força) e OVR, respeitando as vagas da formação.
 * Explica os critérios em texto; o treinador revisa e altera tudo depois —
 * a sugestão só preenche a escalação em edição.
 */

/** Mesma penalidade máxima de fadiga da partida (Marco 3): −12%. */
const PENALIDADE_FADIGA = 0.0012;
/** Fadiga a partir da qual o assistente avisa sobre desgaste. */
const FADIGA_ALTA = 70;

export interface SugestaoDeEscalacao {
  escalacao: Escalacao;
  criterios: string[];
}

export function sugerirEscalacao(
  elenco: Jogador[],
  fadiga: ReadonlyMap<number, number>,
  indisponiveis: ReadonlySet<number>,
  formacao: Formacao,
  clubeId: number,
): SugestaoDeEscalacao {
  const disponiveis = elenco.filter((jogador) => !indisponiveis.has(jogador.id));
  const criterios: string[] = [];

  if (indisponiveis.size > 0) {
    const nomes = elenco
      .filter((jogador) => indisponiveis.has(jogador.id))
      .map((jogador) => jogador.nome);
    criterios.push(
      `${indisponiveis.size} fora por suspensão/lesão: ${nomes.slice(0, 4).join(", ")}${nomes.length > 4 ? "…" : ""}.`,
    );
  }

  const notaDe = (jogador: Jogador): number =>
    calcularOvr(jogador) * (1 - Math.min(100, fadiga.get(jogador.id) ?? 0) * PENALIDADE_FADIGA);

  const ordenados = [...disponiveis].sort((a, b) => notaDe(b) - notaDe(a) || a.id - b.id);
  const { escalacao, vagasAdaptadas } = montarAPartirDaOrdem(ordenados, formacao, clubeId);

  if (vagasAdaptadas > 0) {
    criterios.push(
      `${vagasAdaptadas} vaga(s) adaptada(s): sem jogador da posição exata disponível.`,
    );
  }
  const cansados = escalacao.titulares.filter((j) => (fadiga.get(j.id) ?? 0) >= FADIGA_ALTA);
  if (cansados.length > 0) {
    criterios.push(
      `${cansados.length} titular(es) com fadiga alta (≥${FADIGA_ALTA}): ${cansados
        .map((j) => j.nome)
        .join(", ")}.`,
    );
  }
  if (criterios.length === 0) {
    criterios.push("Melhores por OVR, com fadiga descontada (até −12%).");
  }

  return { escalacao, criterios };
}
