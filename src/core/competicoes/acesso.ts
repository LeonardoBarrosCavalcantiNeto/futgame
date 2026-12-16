import type { LinhaClassificacao } from "./classificacao";
import type { RegraDeAcessoRebaixamento } from "./mundial";

/**
 * Acesso/rebaixamento por regra configurável (task 7.5):
 * diretos sobem/descem pelas pontas; logo abaixo dos promovidos jogam o
 * playoff de acesso; logo acima dos rebaixados, o de permanência.
 * Quantidades vêm da regra da temporada — nunca fixas no código.
 * (O serviço atual de virada usa a versão legada com acesso fixo até a
 * integração da 7.8; este cálculo puro é o destino dela.)
 */
export interface ResultadoDeAcesso {
  promovidosDiretos: number[];
  classificadosPlayoffAcesso: number[];
  rebaixadosDiretos: number[];
  participantesPlayoffPermanencia: number[];
}

export function acessosERebaixamentos(
  classificacao: readonly LinhaClassificacao[],
  regra: RegraDeAcessoRebaixamento,
): ResultadoDeAcesso {
  const ordenada = [...classificacao].sort((a, b) => a.posicao - b.posicao);
  const ids = ordenada.map((linha) => linha.clubeId);
  const total = ids.length;

  const contagens = [
    regra.promovidosDiretos,
    regra.participantesPlayoffAcesso,
    regra.rebaixadosDiretos,
    regra.participantesPlayoffPermanencia,
  ];
  if (contagens.some((n) => n < 0) || contagens.reduce((a, b) => a + b, 0) > total) {
    throw new Error(
      "A regra de acesso/rebaixamento não cabe na quantidade de clubes da competição.",
    );
  }

  const promovidosDiretos = ids.slice(0, regra.promovidosDiretos);
  const classificadosPlayoffAcesso = ids.slice(
    regra.promovidosDiretos,
    regra.promovidosDiretos + regra.participantesPlayoffAcesso,
  );
  const rebaixadosDiretos = ids.slice(total - regra.rebaixadosDiretos);
  const participantesPlayoffPermanencia = ids.slice(
    total - regra.rebaixadosDiretos - regra.participantesPlayoffPermanencia,
    total - regra.rebaixadosDiretos,
  );

  return {
    promovidosDiretos,
    classificadosPlayoffAcesso,
    rebaixadosDiretos,
    participantesPlayoffPermanencia,
  };
}
