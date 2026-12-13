import type { AtributosGoleiro, AtributosLinha, Jogador } from "../modelos/jogador";
import { calcularOvr } from "../ovr/calcular-ovr";

/** Idade a partir da qual o declínio começa a pesar. */
const IDADE_DO_DECLINIO = 30;
/** Ritmo físico cai primeiro; o técnico cai depois e menos. */
const QUEDA_FISICA_POR_ANO = 2;
const QUEDA_TECNICA_POR_ANO = 1;

/** Idade em anos completos na data de referência. */
export function idadeNaData(dataNascimento: string, dataReferencia: string): number {
  const anos = Number(dataReferencia.slice(0, 4)) - Number(dataNascimento.slice(0, 4));
  const antesDoAniversario = dataReferencia.slice(5) < dataNascimento.slice(5) ? 1 : 0;
  return anos - antesDoAniversario;
}

function limitar(valor: number): number {
  return Math.min(99, Math.max(0, Math.round(valor)));
}

function subirLinha(atributos: AtributosLinha, ganho: number, potencial: number): AtributosLinha {
  if (ganho <= 0) return atributos;
  const sobe = (valor: number) => limitar(Math.min(potencial, valor + ganho));
  return {
    ritmo: sobe(atributos.ritmo),
    finalizacao: sobe(atributos.finalizacao),
    passe: sobe(atributos.passe),
    drible: sobe(atributos.drible),
    defesa: sobe(atributos.defesa),
    fisico: sobe(atributos.fisico),
  };
}

function subirGoleiro(
  atributos: AtributosGoleiro,
  ganho: number,
  potencial: number,
): AtributosGoleiro {
  if (ganho <= 0) return atributos;
  const sobe = (valor: number) => limitar(Math.min(potencial, valor + ganho));
  return {
    elasticidade: sobe(atributos.elasticidade),
    manejo: sobe(atributos.manejo),
    chute: sobe(atributos.chute),
    reflexos: sobe(atributos.reflexos),
    velocidade: sobe(atributos.velocidade),
    posicionamento: sobe(atributos.posicionamento),
  };
}

function cairLinha(atributos: AtributosLinha, anos: number): AtributosLinha {
  if (anos <= 0) return atributos;
  const fisico = QUEDA_FISICA_POR_ANO * anos;
  const tecnico = QUEDA_TECNICA_POR_ANO * anos;
  return {
    ritmo: limitar(atributos.ritmo - fisico),
    finalizacao: limitar(atributos.finalizacao - tecnico),
    passe: limitar(atributos.passe - tecnico),
    drible: limitar(atributos.drible - fisico),
    defesa: limitar(atributos.defesa - tecnico),
    fisico: limitar(atributos.fisico - fisico),
  };
}

function cairGoleiro(atributos: AtributosGoleiro, anos: number): AtributosGoleiro {
  if (anos <= 0) return atributos;
  const fisico = QUEDA_FISICA_POR_ANO * anos;
  const tecnico = QUEDA_TECNICA_POR_ANO * anos;
  return {
    elasticidade: limitar(atributos.elasticidade - fisico),
    manejo: limitar(atributos.manejo - tecnico),
    chute: limitar(atributos.chute - tecnico),
    reflexos: limitar(atributos.reflexos - tecnico),
    velocidade: limitar(atributos.velocidade - fisico),
    posicionamento: limitar(atributos.posicionamento - tecnico),
  };
}

/**
 * Novos atributos de um jogador para a próxima temporada:
 * - Veterano (30+): cai — físico mais que o técnico.
 * - Jovem com minutagem: sobe em direção ao potencial (mais teto sobrando, ganho maior).
 * - Jovem sem minutagem: fica como está.
 */
export function evoluirJogador(
  jogador: Jogador,
  minutosNaTemporada: number,
  dataReferencia: string,
): Jogador {
  const idade = idadeNaData(jogador.dataNascimento, dataReferencia);
  const anosDeDeclinio = Math.max(0, idade - IDADE_DO_DECLINIO);

  if (anosDeDeclinio > 0) {
    if (jogador.posicao === "GOL") {
      return { ...jogador, atributos: cairGoleiro(jogador.atributos, anosDeDeclinio) };
    }
    return { ...jogador, atributos: cairLinha(jogador.atributos, anosDeDeclinio) };
  }

  const ovr = calcularOvr(jogador);
  const tetoQueFalta = Math.max(0, jogador.potencial - ovr);
  const ganhoBase = idade <= 21 ? 3 : idade <= 23 ? 2 : 1;
  let ganho = 0;
  if (minutosNaTemporada >= 900) ganho = ganhoBase + (tetoQueFalta >= 5 ? 1 : 0);
  else if (minutosNaTemporada >= 300) ganho = 1;

  if (jogador.posicao === "GOL") {
    return { ...jogador, atributos: subirGoleiro(jogador.atributos, ganho, jogador.potencial) };
  }
  return { ...jogador, atributos: subirLinha(jogador.atributos, ganho, jogador.potencial) };
}
