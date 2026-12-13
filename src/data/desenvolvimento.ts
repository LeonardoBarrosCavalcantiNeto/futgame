import { evoluirJogador } from "../core/desenvolvimento/evolucao";
import type { Jogador } from "../core/modelos/jogador";
import type { Banco } from "./banco";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";

/**
 * Minutagem aproximada por jogador a partir dos eventos gravados da temporada:
 * cada evento (gol, cartão, substituição, lesão) conta como presença em campo.
 * Sem tabela de escalação por partida, é o proxy disponível — quem aparece
 * nos eventos jogou; quem nunca aparece, não evolui.
 */
export async function minutagemDaTemporada(
  partidas: PartidaRepositorio,
  temporadaId: number,
): Promise<Map<number, number>> {
  const minutos = new Map<number, number>();
  for (const tipo of [
    "GOL",
    "CARTAO_AMARELO",
    "CARTAO_VERMELHO",
    "SUBSTITUICAO",
    "LESAO",
  ] as const) {
    const contagens = await partidas.contarEventosPorJogador(temporadaId, tipo);
    for (const contagem of contagens) {
      const minutosPorEvento = tipo === "SUBSTITUICAO" ? 30 : 45;
      minutos.set(
        contagem.jogadorId,
        (minutos.get(contagem.jogadorId) ?? 0) + contagem.quantidade * minutosPorEvento,
      );
    }
  }
  return minutos;
}

/** Grava os atributos evoluídos de todos os jogadores com contrato ativo. */
export async function gravarAtributos(banco: Banco, jogador: Jogador): Promise<void> {
  if (jogador.posicao === "GOL") {
    const a = jogador.atributos;
    await banco.execute(
      `UPDATE atributos_jogador SET elasticidade = $1, manejo = $2, chute = $3,
         reflexos = $4, velocidade_gol = $5, posicionamento = $6
       WHERE jogador_id = $7`,
      [a.elasticidade, a.manejo, a.chute, a.reflexos, a.velocidade, a.posicionamento, jogador.id],
    );
  } else {
    const a = jogador.atributos;
    await banco.execute(
      `UPDATE atributos_jogador SET ritmo = $1, finalizacao = $2, passe = $3,
         drible = $4, defesa = $5, fisico = $6
       WHERE jogador_id = $7`,
      [a.ritmo, a.finalizacao, a.passe, a.drible, a.defesa, a.fisico, jogador.id],
    );
  }
}

/**
 * Atualização de fim de temporada de todos os jogadores com contrato:
 * jovem com minutos evolui até o potencial; veterano declina.
 * Devolve quantos jogadores foram atualizados.
 */
export async function atualizarDesenvolvimentoDaTemporada(
  partidas: PartidaRepositorio,
  banco: Banco,
  temporadaId: number,
  clubeIds: readonly number[],
  dataReferencia: string,
): Promise<number> {
  const minutos = await minutagemDaTemporada(partidas, temporadaId);
  let atualizados = 0;
  for (const clubeId of clubeIds) {
    const elenco = await jogadorRepositorio.listarPorClube(clubeId, banco);
    for (const jogador of elenco) {
      const evoluido = evoluirJogador(jogador, minutos.get(jogador.id) ?? 0, dataReferencia);
      if (evoluido.atributos === jogador.atributos) continue;
      await gravarAtributos(banco, evoluido);
      atualizados += 1;
    }
  }
  return atualizados;
}
