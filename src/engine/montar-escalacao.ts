import type { Jogador } from "../core/modelos/jogador";
import { calcularOvr } from "../core/ovr/calcular-ovr";
import { FORMACOES } from "./formacoes";
import type { Escalacao, Formacao } from "./tipos-partida";

function melhoresPrimeiro(elenco: Jogador[]): Jogador[] {
  return elenco
    .map((jogador) => ({ jogador, ovr: calcularOvr(jogador) }))
    .sort((a, b) => b.ovr - a.ovr || a.jogador.id - b.jogador.id)
    .map((item) => item.jogador);
}

/**
 * Monta a escalação a partir de uma ordem já decidida (melhores primeiro):
 * 1ª passada por posição exata, 2ª adaptando (goleiro só por goleiro).
 * Devolve também quantas vagas foram adaptadas (o assistente explica).
 */
export function montarAPartirDaOrdem(
  ordenados: Jogador[],
  formacao: Formacao,
  clubeId: number,
): { escalacao: Escalacao; vagasAdaptadas: number } {
  const vagas = FORMACOES[formacao];
  if (ordenados.length < vagas.length) {
    throw new Error(`Elenco com ${ordenados.length} jogadores; são necessários ${vagas.length}.`);
  }

  const usados = new Set<number>();
  const titulares: (Jogador | null)[] = vagas.map(() => null);

  // 1ª passada: jogador da posição exata.
  vagas.forEach((vaga, i) => {
    const achado = ordenados.find((j) => !usados.has(j.id) && j.posicao === vaga.posicao);
    if (achado) {
      titulares[i] = achado;
      usados.add(achado.id);
    }
  });

  // 2ª passada: vagas sem jogador da posição recebem o melhor restante
  // (goleiro só por goleiro, jogador de linha só por jogador de linha).
  let adaptadas = 0;
  vagas.forEach((vaga, i) => {
    if (titulares[i]) return;
    const precisaGoleiro = vaga.posicao === "GOL";
    const achado = ordenados.find(
      (j) => !usados.has(j.id) && (j.posicao === "GOL") === precisaGoleiro,
    );
    if (!achado) {
      throw new Error(`Elenco sem jogador disponível para a vaga ${i} (${vaga.posicao}).`);
    }
    titulares[i] = achado;
    usados.add(achado.id);
    adaptadas++;
  });

  return {
    escalacao: {
      clubeId,
      formacao,
      titulares: titulares.filter((j): j is Jogador => j !== null),
      reservas: ordenados.filter((j) => !usados.has(j.id)),
    },
    vagasAdaptadas: adaptadas,
  };
}

/**
 * Monta a escalação com os melhores jogadores de cada vaga da formação.
 * Titulares na ordem das vagas (goleiro primeiro); reservas por OVR decrescente.
 */
export function montarEscalacao(elenco: Jogador[], formacao: Formacao, clubeId: number): Escalacao {
  return montarAPartirDaOrdem(melhoresPrimeiro(elenco), formacao, clubeId).escalacao;
}
