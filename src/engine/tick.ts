import type { Aleatorio } from "../core/aleatorio";
import type { Jogador } from "../core/modelos/jogador";
import { jogadoresEmCampo } from "./em-campo";
import { setorDaPosicao, type ForcaTime } from "./forca-time";
import type { Tatica } from "./tatica";
import type { CausaPerda, Escalacao, Lado, RegistroTick, Zona } from "./tipos-partida";

/** Com quem está a bola, em que zona e quem a conduz (sem o lance do tick). */
export type EstadoBola = Pick<RegistroTick, "posse" | "zona" | "jogadorComBolaId">;

export interface ContextoTick {
  escalacoes: Record<Lado, Escalacao>;
  forcas: Record<Lado, ForcaTime>;
  aleatorio: Aleatorio;
  /** Ids dos expulsos até agora. Ausente significa ninguém expulso. */
  expulsos?: ReadonlySet<number>;
  /** Quem assumiu o gol após a expulsão do goleiro, por lado (se houver). */
  substitutosDoGoleiro?: Partial<Record<Lado, { jogadorId: number; sacrificouId?: number }>>;
  /** Tática de cada time (ausente = equilibrada/normais, sem efeito). */
  taticas?: Partial<Record<Lado, Tatica>>;
}

export interface ResultadoTick {
  estado: EstadoBola;
  /** true quando o time com a bola chuta neste tick; o chutador é estado.jogadorComBolaId. */
  finalizacao: boolean;
  /** Preenchida quando a bola trocou de time neste tick. */
  causaPerda: CausaPerda | null;
}

/** Chance base de perder a bola em cada zona (time com a força igual à do rival). */
const CHANCE_PERDA: Record<Zona, number> = { DEFESA: 0.1, MEIO: 0.22, ATAQUE: 0.3 };

/** Chance base de avançar (no ataque, de finalizar) quando não perdeu a bola. */
const CHANCE_AVANCO: Record<Zona, number> = { DEFESA: 0.5, MEIO: 0.25, ATAQUE: 0.25 };

const ZONA_APOS_AVANCO: Record<Zona, Zona> = { DEFESA: "MEIO", MEIO: "ATAQUE", ATAQUE: "ATAQUE" };

/** Zona de quem recupera a bola, do ponto de vista dele. */
const ZONA_APOS_PERDA: Record<Zona, Zona> = { DEFESA: "MEIO", MEIO: "MEIO", ATAQUE: "DEFESA" };

/** Como a bola é perdida: parte de cada causa no total de perdas. */
const CAUSAS_DA_PERDA: readonly (readonly [CausaPerda, number])[] = [
  ["DESARME", 0.4],
  ["PASSE_INTERCEPTADO", 0.4],
  ["BOLA_FORA", 0.2],
];

const SETOR_DA_ZONA: Record<Zona, "defesa" | "meio" | "ataque"> = {
  DEFESA: "defesa",
  MEIO: "meio",
  ATAQUE: "ataque",
};

export function adversario(lado: Lado): Lado {
  return lado === "CASA" ? "FORA" : "CASA";
}

const SEM_EXPULSOS: ReadonlySet<number> = new Set();

export function expulsosDo(contexto: ContextoTick): ReadonlySet<number> {
  return contexto.expulsos ?? SEM_EXPULSOS;
}

function limitar(valor: number): number {
  return Math.min(1, Math.max(0, valor));
}

function sortearCausaDaPerda(aleatorio: Aleatorio): CausaPerda {
  const sorteio = aleatorio.proximo();
  let acumulado = 0;
  for (const [causa, peso] of CAUSAS_DA_PERDA) {
    acumulado += peso;
    if (sorteio < acumulado) return causa;
  }
  return "BOLA_FORA";
}

/** Parte do duelo que fica com quem tem a bola (0 a 1). */
function vantagemDoAtacante(zona: Zona, atacante: ForcaTime, defensor: ForcaTime): number {
  let forcaAtaque: number;
  let forcaDefesa: number;

  if (zona === "DEFESA") {
    forcaAtaque = atacante.meio;
    forcaDefesa = defensor.ataque;
  } else if (zona === "MEIO") {
    forcaAtaque = atacante.meio;
    forcaDefesa = defensor.meio;
  } else {
    forcaAtaque = atacante.ataque;
    forcaDefesa = defensor.defesa;
  }

  const total = forcaAtaque + forcaDefesa;
  return total === 0 ? 0.5 : forcaAtaque / total;
}

export function sortearPortador(
  escalacao: Escalacao,
  zona: Zona,
  aleatorio: Aleatorio,
  expulsos: ReadonlySet<number> = SEM_EXPULSOS,
  substitutoDoGoleiro?: { jogadorId: number; sacrificouId?: number },
): Jogador {
  const setor = SETOR_DA_ZONA[zona];
  const emCampo = jogadoresEmCampo(escalacao, expulsos, substitutoDoGoleiro);
  const doSetor = emCampo.filter(({ vaga }) => setorDaPosicao(vaga.posicao) === setor);
  // Se as expulsões esvaziaram o setor, qualquer jogador de linha em campo conduz a bola.
  const candidatos =
    doSetor.length > 0 ? doSetor : emCampo.filter(({ vaga }) => vaga.posicao !== "GOL");
  return aleatorio.escolher(candidatos.map(({ jogador }) => jogador));
}

export function resolverTick(estado: EstadoBola, contexto: ContextoTick): ResultadoTick {
  const { escalacoes, forcas, aleatorio } = contexto;
  const atacante = estado.posse;
  const defensor = adversario(atacante);

  const vantagem = vantagemDoAtacante(estado.zona, forcas[atacante], forcas[defensor]);
  const chancePerda = limitar(CHANCE_PERDA[estado.zona] * 2 * (1 - vantagem));
  const chanceAvanco = limitar(CHANCE_AVANCO[estado.zona] * 2 * vantagem);

  let posse: Lado = atacante;
  let zona: Zona = estado.zona;
  let finalizacao = false;
  let causaPerda: CausaPerda | null = null;

  if (aleatorio.chance(chancePerda)) {
    posse = defensor;
    zona = ZONA_APOS_PERDA[estado.zona];
    causaPerda = sortearCausaDaPerda(aleatorio);
  } else if (aleatorio.chance(chanceAvanco)) {
    if (estado.zona === "ATAQUE") {
      finalizacao = true;
    } else {
      zona = ZONA_APOS_AVANCO[estado.zona];
    }
  }

  const portador = sortearPortador(
    escalacoes[posse],
    zona,
    aleatorio,
    expulsosDo(contexto),
    contexto.substitutosDoGoleiro?.[posse],
  );

  return {
    estado: { posse, zona, jogadorComBolaId: portador.id },
    finalizacao,
    causaPerda,
  };
}
