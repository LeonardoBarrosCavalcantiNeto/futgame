import type { Jogador } from "../core/modelos/jogador";
import { calcularOvr } from "../core/ovr/calcular-ovr";
import { FORMACOES, type Vaga } from "./formacoes";
import type { Escalacao } from "./tipos-partida";

export interface JogadorEmCampo {
  jogador: Jogador;
  vaga: Vaga;
}

function ehVagaDeAtaque(vaga: Vaga): boolean {
  return vaga.posicao === "PON" || vaga.posicao === "ATA";
}

function ehMenor(a: JogadorEmCampo, b: JogadorEmCampo): boolean {
  const ovrA = calcularOvr(a.jogador);
  const ovrB = calcularOvr(b.jogador);
  return ovrA !== ovrB ? ovrA < ovrB : a.jogador.id < b.jogador.id;
}

/** Regra provisória (Marco 2): o atacante de menor OVR vai para o gol. O Marco 3 troca por um menu. */
function escolherSubstitutoDoGoleiro(linha: JogadorEmCampo[]): JogadorEmCampo | undefined {
  const atacantes = linha.filter((item) => ehVagaDeAtaque(item.vaga));
  const candidatos = atacantes.length > 0 ? atacantes : linha;
  return candidatos.reduce<JogadorEmCampo | undefined>(
    (menor, item) => (menor === undefined || ehMenor(item, menor) ? item : menor),
    undefined,
  );
}

/**
 * Jogadores que seguem em campo, cada um com a vaga que ocupa agora.
 * Expulsos saem. Se o goleiro foi expulso, um jogador de linha assume a vaga do gol.
 * A ordem do resultado não garante o goleiro na primeira posição.
 */
export function jogadoresEmCampo(
  escalacao: Escalacao,
  expulsos: ReadonlySet<number>,
): JogadorEmCampo[] {
  const vagas = FORMACOES[escalacao.formacao];
  const titulares: JogadorEmCampo[] = [];
  escalacao.titulares.forEach((jogador, indice) => {
    const vaga = vagas[indice];
    if (vaga) titulares.push({ jogador, vaga });
  });

  const goleiro = titulares[0];
  const emCampo = titulares.filter((item) => !expulsos.has(item.jogador.id));
  if (!goleiro || !expulsos.has(goleiro.jogador.id)) return emCampo;

  const substituto = escolherSubstitutoDoGoleiro(emCampo);
  if (!substituto) return emCampo;

  return emCampo.map((item) =>
    item === substituto ? { jogador: item.jogador, vaga: goleiro.vaga } : item,
  );
}
