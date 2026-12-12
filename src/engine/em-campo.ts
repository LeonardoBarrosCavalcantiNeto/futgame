import type { Jogador } from "../core/modelos/jogador";
import { FORMACOES, type Vaga } from "./formacoes";
import type { Escalacao } from "./tipos-partida";

export interface JogadorEmCampo {
  jogador: Jogador;
  vaga: Vaga;
}

/**
 * Quem assume o gol quando o goleiro é expulso (decisão do treinador, Passo 6):
 * - um jogador de linha já em campo (ele troca de vaga, o time fica com 10);
 * - ou o goleiro reserva do banco (ele entra no lugar do expulso, o time fica com 11
 *   e o jogador de linha sacrificado volta para o banco).
 * Sem escolha (CPU e simulação rápida), vale o reserva se houver; senão, um jogador
 * de linha qualquer assume o gol (o time nunca fica sem ninguém na baliza).
 */
export interface SubstitutoDoGoleiro {
  /** Id de quem vai para o gol (titular de linha ou reserva). */
  jogadorId: number;
  /** Só se `jogadorId` é reserva: quem sai para dar lugar a ele. */
  sacrificouId?: number;
}

/**
 * Jogadores que seguem em campo, cada um com a vaga que ocupa agora.
 * Expulsos saem. Se o goleiro foi expulso, quem assume o gol é o substituto
 * escolhido (titular de linha ou reserva); sem escolha, o reserva se houver.
 * A ordem do resultado não garante o goleiro na primeira posição.
 */
export function jogadoresEmCampo(
  escalacao: Escalacao,
  expulsos: ReadonlySet<number>,
  substituto?: SubstitutoDoGoleiro,
): JogadorEmCampo[] {
  const vagas = FORMACOES[escalacao.formacao];
  const titulares: JogadorEmCampo[] = [];
  escalacao.titulares.forEach((jogador, indice) => {
    const vaga = vagas[indice];
    if (vaga) titulares.push({ jogador, vaga });
  });

  const goleiro = titulares[0];
  if (!goleiro || !expulsos.has(goleiro.jogador.id)) {
    return titulares.filter((item) => !expulsos.has(item.jogador.id));
  }

  const vagaDoGol = goleiro.vaga;
  const ehReserva = (jogador: Jogador) =>
    escalacao.reservas.some((reserva) => reserva.id === jogador.id);

  let escolhido: Jogador | undefined;
  let sacrificouId: number | undefined = substituto?.sacrificouId;

  if (substituto) {
    escolhido =
      titulares.find((item) => item.jogador.id === substituto.jogadorId)?.jogador ??
      escalacao.reservas.find((reserva) => reserva.id === substituto.jogadorId);
  }
  if (!escolhido) {
    // Sem escolha: o goleiro reserva entra (sem sacrificar ninguém de linha além do expulso).
    escolhido = escalacao.reservas.find((reserva) => reserva.posicao === "GOL");
    sacrificouId = undefined;
  }
  if (!escolhido) {
    // Sem reserva: um jogador de linha em campo assume o gol (time com 10).
    const linha = titulares.filter(
      (item) => item.vaga.posicao !== "GOL" && !expulsos.has(item.jogador.id),
    );
    escolhido = linha[linha.length - 1]?.jogador;
    sacrificouId = undefined;
  }
  if (!escolhido) return titulares.filter((item) => !expulsos.has(item.jogador.id));

  const emCampo = titulares.filter((item) => !expulsos.has(item.jogador.id));

  if (ehReserva(escolhido)) {
    // Reserva no gol: ele entra na vaga do expulso; quem foi sacrificado sai (volta ao banco).
    const comReserva = emCampo.map((item) =>
      item.jogador.id === sacrificouId ? { jogador: escolhido!, vaga: vagaDoGol } : item,
    );
    const semSacrificado = comReserva.filter((item) => item.jogador.id !== sacrificouId);
    // Se não houve sacrifício nomeado, o reserva entra no lugar do expulso (11 em campo).
    if (sacrificouId === undefined) {
      return [...emCampo, { jogador: escolhido!, vaga: vagaDoGol }];
    }
    return semSacrificado;
  }

  return emCampo.map((item) =>
    item.jogador.id === escolhido!.id ? { jogador: escolhido!, vaga: vagaDoGol } : item,
  );
}
