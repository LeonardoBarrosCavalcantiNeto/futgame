/**
 * Regra de disciplina da liga (decisão do Passo 5):
 * - a cada 3 cartões amarelos, o jogador cumpre 1 partida de suspensão;
 * - cartão vermelho direto suspende por 2 partidas.
 *
 * Não há tabela nova: a suspensão é derivada dos eventos já gravados, rodada a
 * rodada. Quem está suspenso fica fora da partida seguinte do seu clube (a
 * escalação pula suspensos) — e essa ausência conta como cumprimento, então
 * ninguém fica suspenso para sempre. Os amarelos que geraram a suspensão são
 * zerados (não contam de novo para o próximo ciclo).
 */

/** Amarelos que geram uma partida de suspensão. */
export const AMARELOS_POR_SUSPENSAO = 3;
/** Partidas de suspensão por cartão vermelho direto. */
export const JOGOS_POR_VERMELHO = 2;

export interface CartoesNaPartida {
  jogadorId: number;
  clubeId: number;
  /** Quantidade de amarelos NESTA partida (0, 1 ou 2 via segundo amarelo). */
  amarelos: number;
  /** 1 se houve vermelho direto nesta partida. */
  vermelhos: number;
}

export interface PartidaCartoes {
  partidaId: number;
  /** Rodada da partida na temporada. */
  rodada: number;
  mandanteId: number;
  visitanteId: number;
  cartoes: readonly CartoesNaPartida[];
}

export interface SuspensaoDoJogador {
  jogadorId: number;
  clubeId: number;
  /** Partidas que ainda precisa cumprir (depois da última partida considerada). */
  jogosRestantes: number;
  /** Amarelos acumulados no ciclo atual (0–2, até gerar a próxima suspensão). */
  amarelosNoCiclo: number;
  vermelhosAcumulados: number;
  /** Motivo legível para a tela de elenco/detalhe. */
  motivo: string;
}

interface EstadoJogador {
  clubeId: number;
  amarelosNoCiclo: number;
  vermelhosAcumulados: number;
  suspensaoPendente: number;
}

/**
 * Reaproveita a linha do tempo das partidas já jogadas (em ordem de rodada/id) e
 * devolve quem está suspenso AGORA. Para cada partida do clube do jogador:
 * primeiro cumpre um jogo se estava suspenso, depois soma os cartões dela
 * (3 amarelos no ciclo = +1 jogo; vermelho = +2 jogos, e o ciclo zera).
 */
export function suspensosAposPartidas(partidas: readonly PartidaCartoes[]): SuspensaoDoJogador[] {
  const estado = new Map<number, EstadoJogador>();

  const obter = (jogadorId: number, clubeId: number): EstadoJogador => {
    const existente = estado.get(jogadorId);
    if (existente) return existente;
    const novo: EstadoJogador = {
      clubeId,
      amarelosNoCiclo: 0,
      vermelhosAcumulados: 0,
      suspensaoPendente: 0,
    };
    estado.set(jogadorId, novo);
    return novo;
  };

  for (const partida of partidas) {
    // Quem estava suspenso cumpre esta partida do seu clube ao ficar de fora dela.
    // A escalação já pula suspensos; ausência sem cartão = cumpriu um jogo.
    const clubesDaPartida = new Set([partida.mandanteId, partida.visitanteId]);

    for (const [jogadorId, jogadorEstado] of estado) {
      if (!clubesDaPartida.has(jogadorEstado.clubeId)) continue;
      if (jogadorEstado.suspensaoPendente <= 0) continue;
      const jogou = partida.cartoes.some((cartao) => cartao.jogadorId === jogadorId);
      if (!jogou) jogadorEstado.suspensaoPendente -= 1;
    }

    for (const cartao of partida.cartoes) {
      const jogadorEstado = obter(cartao.jogadorId, cartao.clubeId);
      jogadorEstado.amarelosNoCiclo += cartao.amarelos;
      jogadorEstado.vermelhosAcumulados += cartao.vermelhos;

      const ciclos = Math.floor(jogadorEstado.amarelosNoCiclo / AMARELOS_POR_SUSPENSAO);
      if (ciclos > 0) {
        jogadorEstado.suspensaoPendente += ciclos;
        jogadorEstado.amarelosNoCiclo -= ciclos * AMARELOS_POR_SUSPENSAO;
      }
      if (cartao.vermelhos > 0) {
        jogadorEstado.suspensaoPendente += cartao.vermelhos * JOGOS_POR_VERMELHO;
      }
    }
  }

  const suspensos: SuspensaoDoJogador[] = [];
  for (const [jogadorId, jogadorEstado] of estado) {
    if (jogadorEstado.suspensaoPendente <= 0) continue;
    const partes: string[] = [];
    if (jogadorEstado.vermelhosAcumulados > 0) {
      partes.push(
        `${jogadorEstado.vermelhosAcumulados} vermelho(s) (${jogadorEstado.vermelhosAcumulados * JOGOS_POR_VERMELHO} jogo(s))`,
      );
    }
    partes.push(`${jogadorEstado.suspensaoPendente} jogo(s) a cumprir`);
    suspensos.push({
      jogadorId,
      clubeId: jogadorEstado.clubeId,
      jogosRestantes: jogadorEstado.suspensaoPendente,
      amarelosNoCiclo: jogadorEstado.amarelosNoCiclo,
      vermelhosAcumulados: jogadorEstado.vermelhosAcumulados,
      motivo: partes.join(" + "),
    });
  }
  return suspensos.sort((a, b) => b.jogosRestantes - a.jogosRestantes || a.jogadorId - b.jogadorId);
}

/** Contagem acumulada (amarelos no ciclo atual + vermelhos) de todos os jogadores. */
export function contagensAposPartidas(
  partidas: readonly PartidaCartoes[],
): Map<number, { clubeId: number; amarelosNoCiclo: number; vermelhos: number }> {
  const suspensos = suspensosAposPartidas(partidas);
  const mapa = new Map<number, { clubeId: number; amarelosNoCiclo: number; vermelhos: number }>();
  for (const suspensao of suspensos) {
    mapa.set(suspensao.jogadorId, {
      clubeId: suspensao.clubeId,
      amarelosNoCiclo: suspensao.amarelosNoCiclo,
      vermelhos: suspensao.vermelhosAcumulados,
    });
  }
  return mapa;
}

/** Está suspenso agora (tem saldo a cumprir)? */
export function estaSuspenso(partidas: readonly PartidaCartoes[], jogadorId: number): boolean {
  return suspensosAposPartidas(partidas).some((suspensao) => suspensao.jogadorId === jogadorId);
}
