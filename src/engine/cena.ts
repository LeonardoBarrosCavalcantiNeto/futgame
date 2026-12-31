import { Aleatorio } from "../core/aleatorio";
import { ehGoleiro, type Jogador } from "../core/modelos/jogador";
import { setorDaPosicao } from "./forca-time";
import { FORMACOES, type Ponto } from "./formacoes";
import { calcularPosicoes, type PosicoesTick } from "./posicionamento";
import { cotasDoEscanteio } from "./tatica";
import type { InstrucaoIndividual } from "./instrucoes";
import {
  TICKS_POR_PARTIDA,
  type CausaPerda,
  type Escalacao,
  type Lado,
  type Lance,
  type RegistroTick,
  type ResultadoChute,
  type ResultadoPartida,
  type Zona,
} from "./tipos-partida";

/** Duração de um tick na velocidade 1x. */
export const MS_POR_TICK = 1000;
export const PASSOS_POR_TICK = 30;
/** O tick de chute dura mais: passe, chute e desfecho precisam de tempo para aparecer. */
export const PASSOS_DO_CHUTE = 82;

const MS_POR_PASSO = MS_POR_TICK / PASSOS_POR_TICK;
const DT = 1 / PASSOS_POR_TICK;

/** Passos do tick em que a bola é conduzida por quem a tinha, voa e é conduzida por quem a recebe. */
const PASSO_INICIO_VOO = 8;
const PASSO_FIM_VOO = 22;

/** Contato da falta: contato possível a partir deste passo (o forçado é o fim da perseguição). */
const PASSO_CONTATO_MINIMO = 6;

/** Carrinho (desarme correndo): o defensor arranca, desliza até a bola e captura. */
export const PASSOS_DO_CARRINHO = 52;
const PASSO_CONTATO_MINIMO_CARRINHO = 14;
const PASSO_CONTATO_MAXIMO_CARRINHO = 34;
const DISTANCIA_DO_CARRINHO = 1.6;
const PASSOS_DA_CAPTURA_NO_CARRINHO = 6;
/** Quanto o carrinho avança além da bola no deslize. */
const AVANCO_DO_CARRINHO_M = 2.8;

/** Passe interceptado: corte possível entre estes passos (o último é forçado). */
const PASSO_CORTE_MINIMO = 11;
const PASSO_CORTE_MAXIMO = 16;
const DISTANCIA_DO_CORTE = 1.8;
const PASSOS_DA_CAPTURA_NO_CORTE = 3;

/** Bola fora: voo até sair (passos 8 a 17), reposicionamento (18 a 21), espera (22 a 25), reposição (26 a 29). */
const PASSO_FIM_DA_SAIDA = 18;
const PASSO_REPOSICAO = 22;
const PASSO_FIM_DA_ESPERA = 26;
const PASSOS_DA_REPOSICAO = 4;
const FORA_DA_LINHA = 1.2;

/** Chute (82 passos): passe até o chutador (8 a 25), ajuste (26 a 33), chute (34 a 45), bola parada no alvo (46 a 57), bola vai à reposição (58 a 73), espera (74 a 77), captura (78 a 81). */
const PASSO_FIM_DO_PASSE_AO_CHUTADOR = 26;
const PASSO_DO_CHUTE = 34;
export const PASSO_FIM_DO_CHUTE = 46;
interface FasesDoChute {
  /** Passo em que quem repõe a bola começa a correr até o ponto de reposição. */
  corridaDoReposto: number;
  /** Passo em que a bola sai do alvo rumo à reposição. */
  saidaDoAlvo: number;
  /** Passo em que a bola chega ao ponto de reposição. */
  bolaNaReposicao: number;
  /** Passo em que quem repõe pega a bola. */
  captura: number;
}

const FASES_DO_CHUTE: FasesDoChute = {
  corridaDoReposto: 0,
  saidaDoAlvo: 58,
  bolaNaReposicao: 74,
  captura: 78,
};

/** Gol: a comemoração ocupa os passos 46 a 109, e a bola só volta ao centro depois. */
export const PASSOS_DO_GOL = 240;
const PASSO_FIM_DA_COMEMORACAO = 110;
/** Depois da comemoração, todos voltam correndo à formação da saída de bola. */
const REFORCO_VOLTA_DO_GOL = 1.6;
const PASSO_INICIO_DA_COMEMORACAO_DOS_COLEGAS = 52;
const FASES_DO_GOL: FasesDoChute = {
  corridaDoReposto: PASSO_FIM_DA_COMEMORACAO,
  saidaDoAlvo: 120,
  bolaNaReposicao: 176,
  captura: 236,
};

/** Falta: o autor chega à vítima e o jogo para por um instante. */
export const PASSOS_DA_FALTA = 60;
const PASSO_FIM_DA_PERSEGUICAO_DA_FALTA = 45;
/** Distância do autor à vítima em que a falta acontece (contato). */
const DISTANCIA_DO_AUTOR_DA_FALTA = 3.4;
/** Distância que os adversários mantêm da bola parada (falta e escanteio). */
const DISTANCIA_DA_BARREIRA = 9.15;

/** Escanteio: a bola vai à bandeira e espera (passos 74 a 119) enquanto os times se posicionam na área. */
const PASSOS_DO_ESCANTEIO = 170;
const FASES_DO_ESCANTEIO: FasesDoChute = {
  corridaDoReposto: 0,
  saidaDoAlvo: 58,
  bolaNaReposicao: 74,
  captura: 166,
};

const FASES_POR_RESULTADO: Record<ResultadoChute, FasesDoChute> = {
  GOL: FASES_DO_GOL,
  ESCANTEIO: FASES_DO_ESCANTEIO,
  DEFESA: FASES_DO_CHUTE,
  PARA_FORA: FASES_DO_CHUTE,
};

/** Duração do tick de chute, conforme o desfecho. */
export const PASSOS_POR_RESULTADO: Record<ResultadoChute, number> = {
  GOL: PASSOS_DO_GOL,
  ESCANTEIO: PASSOS_DO_ESCANTEIO,
  DEFESA: PASSOS_DO_CHUTE,
  PARA_FORA: PASSOS_DO_CHUTE,
};
const PASSO_INICIO_DO_MERGULHO = 26;

const CAMPO_X = 105;
const CAMPO_Y = 68;
const MARGEM_CAMPO = 0.5;

const VELOCIDADE_BASE = 9;
const VELOCIDADE_POR_RITMO = 9;
const VELOCIDADE_MAXIMA_DE_ARRANQUE = 45;
const ACELERACAO_MAX = 45;
const GANHO_CHEGADA = 2.5;

const PESO_SETOR_DA_BOLA = 0.45;
const PESO_DEMAIS = 0.12;
const PESO_ANTECIPACAO = 0.8;
const ATRACAO_MAX = 18;
const AMPLITUDE_ONDULACAO = 2;
const DISTANCIA_MINIMA = 2.4;

const DISTANCIA_BOLA_CONDUZIDA = 0.9;
const CORRIDA_COM_A_BOLA = 6;
const REFORCO_CONDUCAO = 1.2;
const REFORCO_RECEPCAO = 1.4;
const REFORCO_PERSEGUICAO = 2.2;
const MULTIPLICADOR_ARRANQUE = 3;
const REFORCO_SAIDA_DE_BOLA = 2;

type Setor = ReturnType<typeof setorDaPosicao>;

/** Setor que "joga" a bola, conforme a zona dela: o de quem a tem e o de quem defende. */
const SETOR_COM_A_BOLA: Record<Zona, Setor> = { DEFESA: "defesa", MEIO: "meio", ATAQUE: "ataque" };
const SETOR_SEM_A_BOLA: Record<Zona, Setor> = { DEFESA: "ataque", MEIO: "meio", ATAQUE: "defesa" };

export interface Cena {
  readonly totalTicks: number;
  readonly duracaoMs: number;
  /** Tick em andamento no instante informado (limitado ao primeiro e ao último). */
  tickEm(tempoMs: number): number;
  /** Instante (ms, no 1x) em que o tick começa. Com `totalTicks`, devolve o fim da cena. */
  inicioDoTickMs(tick: number): number;
  /** Posições dos jogadores e da bola no instante informado. */
  quadroEm(tempoMs: number): PosicoesTick;
  /** Lance do tick informado (para saber se a bola está parada). */
  lanceEm(tick: number): Lance | undefined;
}

interface Agente {
  id: number;
  lado: Lado;
  setor: Setor;
  /** Ordem do agente dentro do setor do seu time (0 = primeiro da vaga). */
  ordemNoSetor: number;
  velocidadeMax: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fases: readonly [number, number];
}

interface PontosDaBolaFora {
  /** Onde a bola atravessa a linha (fora do gramado). */
  saida: Ponto;
  /** Onde ela é reposta (lateral ou área do goleiro). */
  reposicao: Ponto;
}

interface PontosDoChute {
  /** Onde a bola chega com o chute (rede, mãos do goleiro, fora do gramado). */
  alvo: Ponto;
  /** Onde ela é reposta depois (centro, bandeira de escanteio, tiro de meta ou saída do goleiro). */
  reposicao: Ponto;
  /** Onde o artilheiro comemora (só no gol). */
  comemoracao: Ponto | null;
}

interface DadosDoChute {
  fases: FasesDoChute;
  chutador: Agente;
  goleiro: Agente | null;
  resultado: ResultadoChute;
  pontos: PontosDoChute;
}

interface ContextoDoTick {
  registro: RegistroTick;
  quemTinha: Agente;
  quemFicou: Agente;
  parado: boolean;
  causa: CausaPerda | null;
  /** Instruções individuais por jogador (desvio de linha, 9.17). */
  instrucoes?: ReadonlyMap<number, InstrucaoIndividual>;
  /** Tática de cada time (para as cotas do escanteio). */
  taticas?: Partial<Record<Lado, import("./tatica").Tatica>>;
  /** Companheiro a quem o passe interceptado era endereçado. */
  receptor: Agente | null;
  pontosFora: PontosDaBolaFora | null;
  /** Preenchido nos ticks de chute. */
  chute: DadosDoChute | null;
  /** O tick anterior terminou em escanteio ou falta: a bola está parada e quem a tem vai cobrar. */
  bolaParadaNoInicio: boolean;
  /** Quem cometeu a falta (só nos ticks de falta). */
  autorDaFalta: Agente | null;
  /** Quem recupera a bola no tick seguinte e já se aproxima da jogada. */
  antecipando: Agente | null;
}

interface EstadoDoLance {
  /** Passo do contato (desarme) ou do corte (interceptação), quando já aconteceu. */
  contato: number | null;
  inicioDoVoo: Ponto;
  inicioDaCaptura: Ponto;
}

interface Movimento {
  alvo: Ponto;
  velocidade: number;
  aceleracao: number;
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, valor));
}

function misturar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function misturarPontos(a: Ponto, b: Ponto, t: number): Ponto {
  return { x: misturar(a.x, b.x, t), y: misturar(a.y, b.y, t) };
}

function distancia(a: Ponto, b: Ponto): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Se o ponto está a menos de `raio` do centro, leva-o para a borda do círculo; senão, devolve-o igual. */
function afastarDe(ponto: Ponto, centro: Ponto, raio: number): Ponto {
  const dx = ponto.x - centro.x;
  const dy = ponto.y - centro.y;
  const d = Math.hypot(dx, dy);
  if (d >= raio) return ponto;
  const ux = d < 0.001 ? 1 : dx / d;
  const uy = d < 0.001 ? 0 : dy / d;
  return { x: centro.x + ux * raio, y: centro.y + uy * raio };
}

function sentidoDeAtaque(lado: Lado): number {
  return lado === "CASA" ? 1 : -1;
}

function quemTinhaABola(lance: Lance): number {
  switch (lance.tipo) {
    case "PASSE":
    case "CHUTE":
      return lance.passadorId;
    case "PERDA":
      return lance.perdedorId;
    case "FALTA":
      return lance.vitimaId;
  }
}

function criarAgentes(
  escalacoes: Record<Lado, Escalacao>,
  aleatorio: Aleatorio,
  entradas: readonly { lado: Lado; jogador: Jogador; vaga: number }[] = [],
): Agente[] {
  const agentes: Agente[] = [];
  for (const lado of ["CASA", "FORA"] as const) {
    const escalacao = escalacoes[lado];
    const vagas = FORMACOES[escalacao.formacao];
    const contagemPorSetor = new Map<string, number>();
    const proximaOrdem = (setor: string): number => {
      const atual = contagemPorSetor.get(setor) ?? 0;
      contagemPorSetor.set(setor, atual + 1);
      return atual;
    };

    escalacao.titulares.forEach((jogador, indice) => {
      const vaga = vagas[indice];
      if (!vaga) return;
      const ritmo = ehGoleiro(jogador) ? jogador.atributos.velocidade : jogador.atributos.ritmo;
      const setor = setorDaPosicao(vaga.posicao);
      agentes.push({
        id: jogador.id,
        lado,
        setor,
        ordemNoSetor: proximaOrdem(setor),
        velocidadeMax: VELOCIDADE_BASE + VELOCIDADE_POR_RITMO * (ritmo / 100),
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fases: [aleatorio.proximo() * 2 * Math.PI, aleatorio.proximo() * 2 * Math.PI],
      });
    });

    // Quem entra na substituição do intervalo também ganha agente (só aparece no 2º tempo).
    for (const entrada of entradas.filter((e) => e.lado === lado)) {
      const vaga = vagas[entrada.vaga];
      if (!vaga) continue;
      const jogador = entrada.jogador;
      const ritmo = ehGoleiro(jogador) ? jogador.atributos.velocidade : jogador.atributos.ritmo;
      const setor = setorDaPosicao(vaga.posicao);
      agentes.push({
        id: jogador.id,
        lado,
        setor,
        ordemNoSetor: proximaOrdem(setor),
        velocidadeMax: VELOCIDADE_BASE + VELOCIDADE_POR_RITMO * (ritmo / 100),
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fases: [aleatorio.proximo() * 2 * Math.PI, aleatorio.proximo() * 2 * Math.PI],
      });
    }
  }
  return agentes;
}

function colocarNaForma(agentes: Agente[], forma: PosicoesTick): void {
  agentes.forEach((agente, indice) => {
    const alvo = forma.jogadores[indice];
    if (!alvo) return;
    agente.x = alvo.x * CAMPO_X;
    agente.y = alvo.y * CAMPO_Y;
    agente.vx = 0;
    agente.vy = 0;
  });
}

function manterNoCampo(agente: Agente): void {
  const x = limitar(agente.x, MARGEM_CAMPO, CAMPO_X - MARGEM_CAMPO);
  const y = limitar(agente.y, MARGEM_CAMPO, CAMPO_Y - MARGEM_CAMPO);
  if (x !== agente.x) agente.vx = 0;
  if (y !== agente.y) agente.vy = 0;
  agente.x = x;
  agente.y = y;
}

/** Faz o agente acelerar e frear em direção ao alvo, sem passar da velocidade máxima. */
function mover(agente: Agente, alvo: Ponto, velocidadeMax: number, aceleracaoMax: number): void {
  const dx = alvo.x - agente.x;
  const dy = alvo.y - agente.y;
  const distanciaAoAlvo = Math.hypot(dx, dy);

  let desejadaX = 0;
  let desejadaY = 0;
  if (distanciaAoAlvo > 0.01) {
    const velocidade = Math.min(velocidadeMax, distanciaAoAlvo * GANHO_CHEGADA);
    desejadaX = (dx / distanciaAoAlvo) * velocidade;
    desejadaY = (dy / distanciaAoAlvo) * velocidade;
  }

  let ax = desejadaX - agente.vx;
  let ay = desejadaY - agente.vy;
  const limite = aceleracaoMax * DT;
  const modulo = Math.hypot(ax, ay);
  if (modulo > limite) {
    ax = (ax / modulo) * limite;
    ay = (ay / modulo) * limite;
  }

  agente.vx += ax;
  agente.vy += ay;
  agente.x += agente.vx * DT;
  agente.y += agente.vy * DT;
  manterNoCampo(agente);
}

/** Afasta jogadores que ficaram perto demais uns dos outros. */
function separar(agentes: Agente[], fixo: Agente | null): void {
  for (let i = 0; i < agentes.length; i++) {
    const a = agentes[i];
    if (!a) continue;
    for (let j = i + 1; j < agentes.length; j++) {
      const b = agentes[j];
      if (!b) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const separacao = Math.hypot(dx, dy);
      if (separacao >= DISTANCIA_MINIMA) continue;

      const ux = separacao < 0.001 ? 1 : dx / separacao;
      const uy = separacao < 0.001 ? 0 : dy / separacao;
      const empurrao = (DISTANCIA_MINIMA - separacao) / 2;
      const empurraoDeA = a === fixo ? 0 : b === fixo ? empurrao * 2 : empurrao;
      const empurraoDeB = b === fixo ? 0 : a === fixo ? empurrao * 2 : empurrao;
      a.x -= ux * empurraoDeA;
      a.y -= uy * empurraoDeA;
      b.x += ux * empurraoDeB;
      b.y += uy * empurraoDeB;
      manterNoCampo(a);
      manterNoCampo(b);
    }
  }
}

/** Alvo do jogador: lugar na formação, puxado pela bola e com uma ondulação própria. */
function alvoIndividual(
  agente: Agente,
  forma: Ponto,
  bola: Ponto,
  situacao: Pick<RegistroTick, "posse" | "zona">,
  tempo: number,
  antecipando: boolean,
): Ponto {
  if (agente.setor === "goleiro") {
    return { x: forma.x, y: limitar(CAMPO_Y / 2 + (bola.y - CAMPO_Y / 2) * 0.25, 24, 44) };
  }

  const setores = agente.lado === situacao.posse ? SETOR_COM_A_BOLA : SETOR_SEM_A_BOLA;
  let peso = agente.setor === setores[situacao.zona] ? PESO_SETOR_DA_BOLA : PESO_DEMAIS;
  if (antecipando) peso = PESO_ANTECIPACAO;

  let puxaoX = (bola.x - forma.x) * peso;
  let puxaoY = (bola.y - forma.y) * peso;
  const modulo = Math.hypot(puxaoX, puxaoY);
  if (modulo > ATRACAO_MAX) {
    puxaoX = (puxaoX / modulo) * ATRACAO_MAX;
    puxaoY = (puxaoY / modulo) * ATRACAO_MAX;
  }

  return {
    x: forma.x + puxaoX + AMPLITUDE_ONDULACAO * Math.sin(tempo * 0.9 + agente.fases[0]),
    y: forma.y + puxaoY + AMPLITUDE_ONDULACAO * Math.cos(tempo * 0.7 + agente.fases[1]),
  };
}

function alvoCorrendoComABola(agente: Agente): Ponto {
  return {
    x: limitar(agente.x + sentidoDeAtaque(agente.lado) * CORRIDA_COM_A_BOLA, 2, CAMPO_X - 2),
    y: agente.y + (CAMPO_Y / 2 - agente.y) * 0.2,
  };
}

/** Onde a bola fica quando o jogador a conduz: um pouco à frente, na direção em que ele corre. */
function posicaoDaBolaConduzida(agente: Agente): Ponto {
  const velocidade = Math.hypot(agente.vx, agente.vy);
  const ux = velocidade > 0.5 ? agente.vx / velocidade : sentidoDeAtaque(agente.lado);
  const uy = velocidade > 0.5 ? agente.vy / velocidade : 0;
  return {
    x: limitar(agente.x + ux * DISTANCIA_BOLA_CONDUZIDA, 0, CAMPO_X),
    y: limitar(agente.y + uy * DISTANCIA_BOLA_CONDUZIDA, 0, CAMPO_Y),
  };
}

/** A bola desliza do ponto onde estava até os pés do jogador. */
function capturar(inicio: Ponto, agente: Agente, passosDados: number, duracao: number): Ponto {
  return misturarPontos(inicio, posicaoDaBolaConduzida(agente), Math.min(1, passosDados / duracao));
}

/** Companheiro à frente (se houver) a quem o passe interceptado era endereçado. */
function escolherReceptor(quemTinha: Agente, agentes: Agente[], aleatorio: Aleatorio): Agente {
  const colegas = agentes.filter(
    (agente) =>
      agente.lado === quemTinha.lado && agente !== quemTinha && agente.setor !== "goleiro",
  );
  const sentido = sentidoDeAtaque(quemTinha.lado);
  const adiante = colegas.filter((agente) => (agente.x - quemTinha.x) * sentido > 3);
  return aleatorio.escolher(adiante.length > 0 ? adiante : colegas);
}

/** Ataque: a bola sai pela linha de fundo (tiro de meta). Meio e defesa: sai pela lateral. */
function pontosDaBolaFora(agente: Agente, zonaOrigem: Zona): PontosDaBolaFora {
  const sentido = sentidoDeAtaque(agente.lado);

  if (zonaOrigem === "ATAQUE") {
    const linhaDeFundo = agente.lado === "CASA" ? CAMPO_X : 0;
    const xDoTiroDeMeta = agente.lado === "CASA" ? CAMPO_X - 5.5 : 5.5;
    return {
      saida: { x: linhaDeFundo + sentido * FORA_DA_LINHA, y: limitar(agente.y, 12, CAMPO_Y - 12) },
      reposicao: { x: xDoTiroDeMeta, y: CAMPO_Y / 2 + (agente.y < CAMPO_Y / 2 ? -6 : 6) },
    };
  }

  const noTopo = agente.y < CAMPO_Y / 2;
  const x = limitar(agente.x + sentido * 8, 4, CAMPO_X - 4);
  return {
    saida: { x, y: noTopo ? -FORA_DA_LINHA : CAMPO_Y + FORA_DA_LINHA },
    reposicao: { x, y: noTopo ? 0.6 : CAMPO_Y - 0.6 },
  };
}

/** Alvo e reposição da bola num chute. O time que ataca é o do chutador; o gol dele fica no fundo do lado de ataque. */
function dadosDoChute(
  resultado: ResultadoChute,
  chutador: Agente,
  goleiro: Agente | null,
): DadosDoChute {
  const sentido = sentidoDeAtaque(chutador.lado);
  const fundo = chutador.lado === "CASA" ? CAMPO_X : 0;
  const lado = chutador.y < CAMPO_Y / 2 ? -1 : 1;
  const meio = CAMPO_Y / 2;

  let pontos: Omit<PontosDoChute, "comemoracao">;
  switch (resultado) {
    case "GOL":
      pontos = {
        alvo: { x: fundo + sentido * 0.8, y: meio + lado * 2.6 },
        reposicao: { x: CAMPO_X / 2, y: meio },
      };
      break;
    case "DEFESA":
      pontos = {
        alvo: { x: fundo - sentido * 2.5, y: meio + lado * 1.8 },
        reposicao: { x: fundo - sentido * 16, y: meio - lado * 14 },
      };
      break;
    case "ESCANTEIO":
      pontos = {
        alvo: { x: fundo - sentido * 2.5, y: meio + lado * 3 },
        reposicao: { x: fundo - sentido * 0.6, y: lado < 0 ? 0.6 : CAMPO_Y - 0.6 },
      };
      break;
    case "PARA_FORA":
      pontos = {
        alvo: { x: fundo + sentido * FORA_DA_LINHA, y: meio + lado * 8.5 },
        reposicao: { x: fundo - sentido * 5.5, y: meio + lado * 6 },
      };
      break;
  }
  const fases = FASES_POR_RESULTADO[resultado];
  const comemoracao: Ponto | null =
    resultado === "GOL" ? { x: fundo - sentido * 3, y: lado < 0 ? 3 : CAMPO_Y - 3 } : null;
  return { fases, chutador, goleiro, resultado, pontos: { ...pontos, comemoracao } };
}

/** Até onde o goleiro vai: às mãos da bola na defesa, só parte do caminho nos outros casos. */
function pontoDoMergulho(chute: DadosDoChute, goleiro: Agente): Ponto {
  const meio = CAMPO_Y / 2;
  const { alvo } = chute.pontos;
  switch (chute.resultado) {
    case "DEFESA":
    case "ESCANTEIO":
      return alvo;
    case "GOL":
      return { x: goleiro.x, y: meio + (alvo.y - meio) * 0.6 };
    case "PARA_FORA":
      return { x: goleiro.x, y: meio + (alvo.y - meio) * 0.2 };
  }
}

function vaiParaAreaDoEscanteio(
  agente: Agente,
  quemCobra: boolean,
  mentalidade: import("./tatica").Mentalidade = "equilibrada",
): boolean {
  if (agente.setor === "goleiro") return false;
  const papel = quemCobra ? "cobra" : "defende";
  const cotas = cotasDoEscanteio(papel, mentalidade);
  const limite = cotas[agente.setor as keyof typeof cotas] ?? 0;
  return agente.ordemNoSetor < limite;
}

/** Ponto na área para onde o jogador vai durante a espera do escanteio (perto da pequena área). */
function pontoNaAreaDoEscanteio(agente: Agente, chute: DadosDoChute): Ponto {
  const fundo = chute.chutador.lado === "CASA" ? CAMPO_X : 0;
  const sentido = sentidoDeAtaque(chute.chutador.lado);
  const meio = CAMPO_Y / 2;
  // Espalha os jogadores ao redor do ponto do pênalti/pequena área, conforme o setor.
  const deslocamentoY = agente.setor === "ataque" ? 6 : agente.setor === "meio" ? 11 : 16;
  const lado = agente.lado === chute.chutador.lado ? 1 : -1;
  return {
    x: limitar(fundo - sentido * 11 + lado * 2, 2, CAMPO_X - 2),
    y: limitar(meio + (agente.setor === "defesa" ? -1 : 1) * deslocamentoY * 0.35, 4, CAMPO_Y - 4),
  };
}

/** Decide para onde cada jogador vai e com que velocidade, conforme o lance do tick. */
function decidirMovimento(
  agente: Agente,
  passo: number,
  base: Ponto,
  bola: Ponto,
  contexto: ContextoDoTick,
  estado: EstadoDoLance,
  reforcoGeral: number,
): Movimento {
  const { quemTinha, quemFicou, causa, receptor, pontosFora, chute } = contexto;

  let alvo = base;
  let reforco = reforcoGeral;
  let aceleracao = ACELERACAO_MAX;
  let velocidade: number | null = null;

  if (contexto.parado && agente === quemFicou) {
    if (estado.contato === null) {
      alvo = alvoCorrendoComABola(agente);
      reforco *= REFORCO_CONDUCAO;
    } else {
      alvo = { x: agente.x, y: agente.y };
    }
  } else if (contexto.parado && agente === contexto.autorDaFalta) {
    aceleracao = ACELERACAO_MAX * MULTIPLICADOR_ARRANQUE;
    if (estado.contato === null) {
      alvo = { x: quemFicou.x + quemFicou.vx * 0.2, y: quemFicou.y + quemFicou.vy * 0.2 };
      reforco *= REFORCO_PERSEGUICAO;
    } else {
      alvo = { x: agente.x, y: agente.y };
    }
  } else if (causa === "DESARME") {
    if (agente === quemFicou) {
      if (estado.contato === null) {
        // Carrinho: arranca em direção à bola e desliza um pouco além dela no contato.
        alvo = { x: quemTinha.x + quemTinha.vx * 0.2, y: quemTinha.y + quemTinha.vy * 0.2 };
        reforco *= REFORCO_PERSEGUICAO;
        aceleracao = ACELERACAO_MAX * MULTIPLICADOR_ARRANQUE;
      } else if (passo >= estado.contato + PASSOS_DA_CAPTURA_NO_CARRINHO) {
        alvo = alvoCorrendoComABola(agente);
        reforco *= REFORCO_CONDUCAO;
      } else {
        // Deslize: continua na direção da bola por um trecho curto.
        const dx = quemTinha.x - agente.x;
        const dy = quemTinha.y - agente.y;
        const modulo = Math.hypot(dx, dy);
        const ux = modulo > 0.01 ? dx / modulo : sentidoDeAtaque(agente.lado);
        const uy = modulo > 0.01 ? dy / modulo : 0;
        alvo = {
          x: limitar(agente.x + ux * AVANCO_DO_CARRINHO_M, 2, CAMPO_X - 2),
          y: limitar(agente.y + uy * AVANCO_DO_CARRINHO_M, 2, CAMPO_Y - 2),
        };
        reforco *= REFORCO_PERSEGUICAO;
      }
    } else if (agente === quemTinha) {
      if (estado.contato === null) {
        alvo = alvoCorrendoComABola(agente);
        reforco *= REFORCO_CONDUCAO;
      } else {
        alvo = { x: agente.x, y: agente.y };
      }
    }
  } else if (causa === "PASSE_INTERCEPTADO" && receptor) {
    if (agente === quemTinha && passo < PASSO_INICIO_VOO) {
      alvo = alvoCorrendoComABola(agente);
      reforco *= REFORCO_CONDUCAO;
    } else if (agente === quemFicou) {
      if (estado.contato === null) {
        const origem = passo < PASSO_INICIO_VOO ? quemTinha : bola;
        alvo = misturarPontos(origem, receptor, 0.55);
        reforco *= REFORCO_PERSEGUICAO;
        aceleracao = ACELERACAO_MAX * MULTIPLICADOR_ARRANQUE;
      } else if (passo >= estado.contato + PASSOS_DA_CAPTURA_NO_CORTE) {
        alvo = alvoCorrendoComABola(agente);
        reforco *= REFORCO_CONDUCAO;
      } else {
        alvo = { x: agente.x, y: agente.y };
      }
    } else if (agente === receptor && estado.contato === null) {
      alvo = misturarPontos(alvo, bola, 0.5);
      reforco *= REFORCO_RECEPCAO;
    }
  } else if (causa === "BOLA_FORA" && pontosFora) {
    if (agente === quemTinha && passo < PASSO_INICIO_VOO) {
      alvo = alvoCorrendoComABola(agente);
      reforco *= REFORCO_CONDUCAO;
    } else if (agente === quemFicou) {
      if (passo < PASSO_FIM_DA_ESPERA) {
        alvo = pontosFora.reposicao;
        const restante = Math.max((PASSO_REPOSICAO - passo) * DT, DT);
        const necessaria = distancia(agente, pontosFora.reposicao) / restante;
        velocidade = Math.min(
          VELOCIDADE_MAXIMA_DE_ARRANQUE,
          Math.max(agente.velocidadeMax * REFORCO_PERSEGUICAO, necessaria),
        );
        aceleracao = ACELERACAO_MAX * MULTIPLICADOR_ARRANQUE;
      } else {
        alvo = alvoCorrendoComABola(agente);
        reforco *= REFORCO_CONDUCAO;
      }
    }
  } else if (chute) {
    // Escanteio parado: parte do time se posiciona na área; o resto fica na formação (contra-ataque).
    // Hoje a cota é fixa por setor; a tática futura vai escolher quantos sobem.
    if (chute.resultado === "ESCANTEIO" && agente === quemFicou) {
      // Quem cobra é quem fica com a bola (o chutador é quem defendeu): corre para a bandeira e espera lá.
      const bandeira = chute.pontos.reposicao;
      const perto = distancia(agente, bandeira) < 1.5;
      if (passo < chute.fases.captura) {
        if (perto) {
          return { alvo: { x: agente.x, y: agente.y }, velocidade: 0, aceleracao: ACELERACAO_MAX };
        }
        return {
          alvo: bandeira,
          velocidade: VELOCIDADE_MAXIMA_DE_ARRANQUE,
          aceleracao: ACELERACAO_MAX * MULTIPLICADOR_ARRANQUE,
        };
      }
    }
    if (
      chute.resultado === "ESCANTEIO" &&
      passo >= chute.fases.bolaNaReposicao &&
      passo < chute.fases.captura &&
      agente !== chute.chutador
    ) {
      if (agente === chute.goleiro) {
        alvo = { x: agente.x, y: CAMPO_Y / 2 };
        return { alvo, velocidade: agente.velocidadeMax * reforco, aceleracao };
      }
      const mentalidadeDoAgente = contexto.taticas?.[agente.lado]?.mentalidade ?? "equilibrada";
      if (
        vaiParaAreaDoEscanteio(agente, agente.lado === chute.chutador.lado, mentalidadeDoAgente)
      ) {
        alvo = pontoNaAreaDoEscanteio(agente, chute);
        reforco *= REFORCO_RECEPCAO;
        return { alvo, velocidade: agente.velocidadeMax * reforco, aceleracao };
      }
      // Quem não sobe continua na formação (alvo = base), sem ir para a área.
    }
    const inicioDaCorrida =
      agente === chute.chutador ? PASSO_DO_CHUTE : agente === quemTinha ? PASSO_INICIO_VOO : 0;
    if (agente === quemFicou && passo >= Math.max(inicioDaCorrida, chute.fases.corridaDoReposto)) {
      if (passo < chute.fases.captura) {
        alvo = chute.pontos.reposicao;
        const restante = Math.max((chute.fases.bolaNaReposicao - passo) * DT, DT);
        const necessaria = (distancia(agente, chute.pontos.reposicao) / restante) * 1.3;
        velocidade = Math.min(
          VELOCIDADE_MAXIMA_DE_ARRANQUE,
          Math.max(agente.velocidadeMax * REFORCO_CONDUCAO, necessaria),
        );
        aceleracao = ACELERACAO_MAX * MULTIPLICADOR_ARRANQUE;
      } else {
        alvo = alvoCorrendoComABola(agente);
        reforco *= REFORCO_CONDUCAO;
      }
    } else if (agente === quemTinha && passo < PASSO_INICIO_VOO) {
      alvo = alvoCorrendoComABola(agente);
      reforco *= REFORCO_CONDUCAO;
    } else if (agente === chute.chutador) {
      if (passo < PASSO_FIM_DO_PASSE_AO_CHUTADOR) {
        alvo = misturarPontos(alvo, bola, 0.5);
        reforco *= REFORCO_RECEPCAO;
      } else if (passo < PASSO_DO_CHUTE) {
        alvo = alvoCorrendoComABola(agente);
        reforco *= REFORCO_CONDUCAO;
      } else if (passo < PASSO_FIM_DO_CHUTE || !chute.pontos.comemoracao) {
        alvo = { x: agente.x, y: agente.y };
      } else if (passo < PASSO_FIM_DA_COMEMORACAO) {
        alvo = chute.pontos.comemoracao;
        reforco *= REFORCO_PERSEGUICAO;
      }
    } else if (
      chute.pontos.comemoracao &&
      agente.lado === chute.chutador.lado &&
      agente.setor !== "goleiro" &&
      passo >= PASSO_INICIO_DA_COMEMORACAO_DOS_COLEGAS &&
      passo < PASSO_FIM_DA_COMEMORACAO
    ) {
      alvo = { x: chute.chutador.x, y: chute.chutador.y };
      reforco *= REFORCO_CONDUCAO;
    } else if (
      agente === chute.goleiro &&
      passo >= PASSO_INICIO_DO_MERGULHO &&
      passo < chute.fases.saidaDoAlvo
    ) {
      alvo = pontoDoMergulho(chute, agente);
      const restante = Math.max((PASSO_FIM_DO_CHUTE - passo) * DT, DT);
      velocidade = Math.min(
        VELOCIDADE_MAXIMA_DE_ARRANQUE,
        Math.max(
          agente.velocidadeMax * REFORCO_CONDUCAO,
          (distancia(agente, alvo) / restante) * 1.3,
        ),
      );
      aceleracao = ACELERACAO_MAX * MULTIPLICADOR_ARRANQUE;
    }
  } else if (agente === quemTinha && passo < PASSO_INICIO_VOO) {
    alvo = alvoCorrendoComABola(agente);
    reforco *= REFORCO_CONDUCAO;
  } else if (agente === quemFicou) {
    if (passo < PASSO_FIM_VOO) {
      alvo = misturarPontos(alvo, bola, 0.5);
      reforco *= REFORCO_RECEPCAO;
    } else {
      alvo = alvoCorrendoComABola(agente);
      reforco *= REFORCO_CONDUCAO;
    }
  }

  if (contexto.bolaParadaNoInicio && agente === quemTinha && passo < PASSO_INICIO_VOO) {
    alvo = { x: agente.x, y: agente.y };
  }

  if (chute?.resultado === "GOL" && passo >= PASSO_FIM_DA_COMEMORACAO) {
    reforco *= REFORCO_VOLTA_DO_GOL;
  }

  const bolaParada =
    (contexto.parado && estado.contato !== null) ||
    (contexto.bolaParadaNoInicio && passo < PASSO_INICIO_VOO);
  if (bolaParada && agente.lado !== quemTinha.lado && agente.setor !== "goleiro") {
    alvo = afastarDe(alvo, bola, DISTANCIA_DA_BARREIRA);
  }

  return { alvo, velocidade: velocidade ?? agente.velocidadeMax * reforco, aceleracao };
}

/** Onde a bola está no fim do passo, conforme o lance. Atualiza o estado do lance (contato, voo, captura). */
function posicaoDaBola(
  passo: number,
  contexto: ContextoDoTick,
  estado: EstadoDoLance,
  bola: Ponto,
): Ponto {
  const { quemTinha, quemFicou, causa, receptor, pontosFora, chute } = contexto;

  if (chute) {
    const { chutador, pontos, fases } = chute;
    if (passo < PASSO_INICIO_VOO) return posicaoDaBolaConduzida(quemTinha);
    if (passo < PASSO_FIM_DO_PASSE_AO_CHUTADOR) {
      if (passo === PASSO_INICIO_VOO) estado.inicioDoVoo = { x: bola.x, y: bola.y };
      const u =
        (passo - PASSO_INICIO_VOO + 1) / (PASSO_FIM_DO_PASSE_AO_CHUTADOR - PASSO_INICIO_VOO);
      return misturarPontos(estado.inicioDoVoo, posicaoDaBolaConduzida(chutador), u);
    }
    if (passo < PASSO_DO_CHUTE) return posicaoDaBolaConduzida(chutador);
    if (passo < PASSO_FIM_DO_CHUTE) {
      if (passo === PASSO_DO_CHUTE) estado.inicioDoVoo = { x: bola.x, y: bola.y };
      const u = (passo - PASSO_DO_CHUTE + 1) / (PASSO_FIM_DO_CHUTE - PASSO_DO_CHUTE);
      return misturarPontos(estado.inicioDoVoo, pontos.alvo, u);
    }
    if (passo < fases.saidaDoAlvo) return pontos.alvo;
    if (passo < fases.bolaNaReposicao) {
      const u = (passo - fases.saidaDoAlvo + 1) / (fases.bolaNaReposicao - fases.saidaDoAlvo);
      return misturarPontos(pontos.alvo, pontos.reposicao, u);
    }
    if (passo < fases.captura) return pontos.reposicao;
    return capturar(pontos.reposicao, quemFicou, passo - fases.captura + 1, PASSOS_DA_REPOSICAO);
  }

  if (contexto.parado) {
    const autor = contexto.autorDaFalta;
    if (
      estado.contato === null &&
      passo >= PASSO_CONTATO_MINIMO &&
      (!autor ||
        distancia(autor, quemFicou) < DISTANCIA_DO_AUTOR_DA_FALTA ||
        passo >= PASSO_FIM_DA_PERSEGUICAO_DA_FALTA)
    ) {
      estado.contato = passo;
    }
    return posicaoDaBolaConduzida(quemFicou);
  }

  if (causa === "DESARME") {
    if (
      estado.contato === null &&
      passo >= PASSO_CONTATO_MINIMO_CARRINHO &&
      (distancia(quemTinha, quemFicou) < DISTANCIA_DO_CARRINHO ||
        passo >= PASSO_CONTATO_MAXIMO_CARRINHO)
    ) {
      estado.contato = passo;
      estado.inicioDaCaptura = { x: bola.x, y: bola.y };
    }
    if (estado.contato === null) return posicaoDaBolaConduzida(quemTinha);
    return capturar(
      estado.inicioDaCaptura,
      quemFicou,
      passo - estado.contato + 1,
      PASSOS_DA_CAPTURA_NO_CARRINHO,
    );
  }

  if (causa === "PASSE_INTERCEPTADO" && receptor) {
    if (passo < PASSO_INICIO_VOO) return posicaoDaBolaConduzida(quemTinha);
    if (passo === PASSO_INICIO_VOO) estado.inicioDoVoo = { x: bola.x, y: bola.y };

    if (estado.contato === null) {
      const u = (passo - PASSO_INICIO_VOO + 1) / (PASSO_FIM_VOO - PASSO_INICIO_VOO);
      const voo = misturarPontos(estado.inicioDoVoo, posicaoDaBolaConduzida(receptor), u);
      const cortou =
        passo >= PASSO_CORTE_MINIMO &&
        (distancia(voo, quemFicou) < DISTANCIA_DO_CORTE || passo >= PASSO_CORTE_MAXIMO);
      if (!cortou) return voo;
      estado.contato = passo;
      estado.inicioDaCaptura = voo;
    }
    return capturar(
      estado.inicioDaCaptura,
      quemFicou,
      passo - estado.contato + 1,
      PASSOS_DA_CAPTURA_NO_CORTE,
    );
  }

  if (causa === "BOLA_FORA" && pontosFora) {
    if (passo < PASSO_INICIO_VOO) return posicaoDaBolaConduzida(quemTinha);
    if (passo === PASSO_INICIO_VOO) estado.inicioDoVoo = { x: bola.x, y: bola.y };
    if (passo < PASSO_FIM_DA_SAIDA) {
      const u = (passo - PASSO_INICIO_VOO + 1) / (PASSO_FIM_DA_SAIDA - PASSO_INICIO_VOO);
      return misturarPontos(estado.inicioDoVoo, pontosFora.saida, u);
    }
    if (passo < PASSO_REPOSICAO) {
      const u = (passo - PASSO_FIM_DA_SAIDA + 1) / (PASSO_REPOSICAO - PASSO_FIM_DA_SAIDA);
      return misturarPontos(pontosFora.saida, pontosFora.reposicao, u);
    }
    if (passo < PASSO_FIM_DA_ESPERA) return pontosFora.reposicao;
    return capturar(
      pontosFora.reposicao,
      quemFicou,
      passo - PASSO_FIM_DA_ESPERA + 1,
      PASSOS_DA_REPOSICAO,
    );
  }

  if (passo < PASSO_INICIO_VOO) return posicaoDaBolaConduzida(quemTinha);
  if (passo < PASSO_FIM_VOO) {
    if (passo === PASSO_INICIO_VOO) estado.inicioDoVoo = { x: bola.x, y: bola.y };
    const u = (passo - PASSO_INICIO_VOO + 1) / (PASSO_FIM_VOO - PASSO_INICIO_VOO);
    return misturarPontos(estado.inicioDoVoo, posicaoDaBolaConduzida(quemFicou), u);
  }
  return posicaoDaBolaConduzida(quemFicou);
}

export function criarCena(
  resultado: ResultadoPartida,
  escalacoes: Record<Lado, Escalacao>,
  seed = 1,
  taticas?: Partial<Record<Lado, import("./tatica").Tatica>>,
  instrucoes?: ReadonlyMap<number, InstrucaoIndividual>,
): Cena {
  const totalTicks = resultado.ticks.length;
  if (totalTicks === 0) {
    throw new Error("A partida não tem ticks para encenar.");
  }

  const aleatorio = new Aleatorio(seed);

  /** Substituições do intervalo: quem sai deixa de aparecer e quem entra passa a aparecer no 2º tempo. */
  interface Entrada {
    lado: Lado;
    jogador: Jogador;
    vaga: number;
    tick: number;
    saiuId: number;
  }
  const entradas: Entrada[] = [];
  const tickDaSubstituicao = new Map<number, number>();
  for (const evento of resultado.eventos) {
    if (
      evento.tipo === "SUBSTITUICAO" &&
      evento.jogadorId !== null &&
      evento.jogadorSaiuId !== undefined
    ) {
      const lado = evento.time;
      const elenco = [...escalacoes[lado].titulares, ...escalacoes[lado].reservas];
      const quemEntrou = elenco.find((jogador) => jogador.id === evento.jogadorId);
      const vaga = escalacoes[lado].titulares.findIndex(
        (jogador) => jogador.id === evento.jogadorSaiuId,
      );
      if (quemEntrou && vaga >= 0) {
        entradas.push({
          lado,
          jogador: quemEntrou,
          vaga,
          tick: evento.tick,
          saiuId: evento.jogadorSaiuId,
        });
        tickDaSubstituicao.set(evento.jogadorSaiuId, evento.tick);
        tickDaSubstituicao.set(evento.jogadorId, evento.tick);
      }
    }
  }

  const agentes = criarAgentes(
    escalacoes,
    aleatorio,
    entradas.map((entrada) => ({
      lado: entrada.lado,
      jogador: entrada.jogador,
      vaga: entrada.vaga,
    })),
  );
  const porId = new Map(agentes.map((agente) => [agente.id, agente] as const));
  const buscar = (id: number): Agente => {
    const agente = porId.get(id);
    if (!agente) throw new Error(`O jogador ${id} não está em campo.`);
    return agente;
  };

  /** Tick da falta que terminou em cartão vermelho, por jogador. */
  const tickDaExpulsao = new Map<number, number>();
  for (const evento of resultado.eventos) {
    if (evento.tipo === "CARTAO_VERMELHO" && evento.jogadorId !== null) {
      tickDaExpulsao.set(evento.jogadorId, evento.tick);
    }
  }

  /** Escalação vigente em cada tempo (a troca do intervalo vale a partir do tick da troca). */
  function escalacoesNoTick(tick: number): Record<Lado, Escalacao> {
    const vigentes: Record<Lado, Escalacao> = { CASA: escalacoes.CASA, FORA: escalacoes.FORA };
    for (const entrada of entradas) {
      if (tick < entrada.tick) continue;
      const atual = vigentes[entrada.lado];
      const titulares = atual.titulares.map((jogador, indice) =>
        indice === entrada.vaga ? entrada.jogador : jogador,
      );
      const reservas = atual.reservas.filter((jogador) => jogador.id !== entrada.jogador.id);
      reservas.push(...atual.titulares.filter((jogador) => jogador.id === entrada.saiuId));
      vigentes[entrada.lado] = { ...atual, titulares, reservas };
    }
    return vigentes;
  }

  /** Passos de cada tick: 30 nos normais, mais nos lances longos (carrinho, falta, chute). */
  const passosPorTick = resultado.ticks.map((registro) =>
    registro.lance.tipo === "CHUTE"
      ? PASSOS_POR_RESULTADO[registro.lance.resultado]
      : registro.lance.tipo === "FALTA"
        ? PASSOS_DA_FALTA
        : registro.lance.tipo === "PERDA" && registro.lance.causa === "DESARME"
          ? PASSOS_DO_CARRINHO
          : PASSOS_POR_TICK,
  );
  const passoInicialDoTick: number[] = [];
  let totalPassos = 0;
  for (const passos of passosPorTick) {
    passoInicialDoTick.push(totalPassos);
    totalPassos += passos;
  }
  const larguraQuadro = agentes.length * 2 + 2;
  const quadros = new Float32Array((totalPassos + 1) * larguraQuadro);
  const bola: Ponto = { x: CAMPO_X / 2, y: CAMPO_Y / 2 };

  const gravar = (indice: number): void => {
    const base = indice * larguraQuadro;
    agentes.forEach((agente, k) => {
      quadros[base + k * 2] = agente.x / CAMPO_X;
      quadros[base + k * 2 + 1] = agente.y / CAMPO_Y;
    });
    quadros[base + agentes.length * 2] = bola.x / CAMPO_X;
    quadros[base + agentes.length * 2 + 1] = bola.y / CAMPO_Y;
  };

  let tempoSimulado = 0;

  for (let tick = 0; tick < totalTicks; tick++) {
    const registro = resultado.ticks[tick];
    if (!registro) throw new Error(`O tick ${tick} não tem registro.`);

    const idDeQuemTinha = quemTinhaABola(registro.lance);
    const quemTinha = buscar(idDeQuemTinha);
    const quemFicou = buscar(registro.jogadorComBolaId);

    // Quem foi expulso em um tick anterior já saiu; no tick da falta ele ainda está em campo.
    const expulsosNoTick = new Set<number>();
    tickDaExpulsao.forEach((tickDoVermelho, id) => {
      if (tickDoVermelho < tick) expulsosNoTick.add(id);
    });
    // Quem sai na substituição some a partir do tick da troca; quem entra só aparece dali em diante.
    const foraDaSubstituicao = new Set<number>();
    for (const entrada of entradas) {
      if (tick < entrada.tick) foraDaSubstituicao.add(entrada.jogador.id);
      else foraDaSubstituicao.add(entrada.saiuId);
    }
    const vigentes = escalacoesNoTick(tick);
    const escalacoesDoTick: Record<Lado, Escalacao> = vigentes;

    // Substituto do goleiro expulso (escolha do treinador): vale a partir do vermelho.
    const substitutosDoTick: Partial<Record<Lado, { jogadorId: number; sacrificouId?: number }>> =
      {};
    for (const evento of resultado.eventos) {
      if (
        evento.tipo === "CARTAO_VERMELHO" &&
        evento.substitutoDoGoleiroId !== undefined &&
        tick > evento.tick
      ) {
        substitutosDoTick[evento.time] = {
          jogadorId: evento.substitutoDoGoleiroId,
          sacrificouId: evento.jogadorSacrificadoId,
        };
      }
    }

    const ordemDoTick: number[] = [];
    for (const lado of ["CASA", "FORA"] as const) {
      const substituto = substitutosDoTick[lado];
      const ehReserva =
        substituto !== undefined &&
        escalacoesDoTick[lado].reservas.some((reserva) => reserva.id === substituto.jogadorId);
      for (const jogador of escalacoesDoTick[lado].titulares) {
        if (expulsosNoTick.has(jogador.id) || foraDaSubstituicao.has(jogador.id)) continue;
        if (ehReserva && substituto?.sacrificouId === jogador.id) continue;
        ordemDoTick.push(jogador.id);
      }
      if (ehReserva && substituto) ordemDoTick.push(substituto.jogadorId);
    }
    const ativos = ordemDoTick.map((id) => buscar(id));

    const comecoDeTempo = tick === 0 || tick === TICKS_POR_PARTIDA / 2;
    let forma = calcularPosicoes(
      registro,
      escalacoesDoTick,
      expulsosNoTick,
      substitutosDoTick,
      taticas,
      instrucoes,
    );
    let reforcoGeral = 1;

    if (comecoDeTempo) {
      forma = calcularPosicoes(
        { posse: quemTinha.lado, zona: "MEIO", jogadorComBolaId: idDeQuemTinha },
        escalacoesDoTick,
        expulsosNoTick,
        substitutosDoTick,
        taticas,
        instrucoes,
      );
      reforcoGeral = REFORCO_SAIDA_DE_BOLA;
      // No começo de cada tempo todo mundo (inclusive quem acaba de entrar) parte da formação.
      colocarNaForma(ativos, forma);

      quemTinha.x = CAMPO_X / 2;
      quemTinha.y = CAMPO_Y / 2;
      quemTinha.vx = 0;
      quemTinha.vy = 0;
      const saida = posicaoDaBolaConduzida(quemTinha);
      bola.x = saida.x;
      bola.y = saida.y;
      if (tick === 0) gravar(0);
    }

    forma.jogadores.forEach((jogador, k) => {
      if (ativos[k]?.id !== jogador.id) {
        throw new Error("A ordem dos jogadores da cena não bate com a das posições.");
      }
    });
    const alvosDaForma: Ponto[] = forma.jogadores.map((j) => ({
      x: j.x * CAMPO_X,
      y: j.y * CAMPO_Y,
    }));

    const perda = registro.lance.tipo === "PERDA" ? registro.lance : null;
    const causa = perda ? perda.causa : null;
    const proximo = resultado.ticks[tick + 1];

    const anteriorLance = tick > 0 ? resultado.ticks[tick - 1]?.lance : undefined;
    const contexto: ContextoDoTick = {
      registro,
      quemTinha,
      quemFicou,
      parado: registro.lance.tipo === "FALTA",
      causa,
      taticas,
      instrucoes,
      receptor:
        causa === "PASSE_INTERCEPTADO" ? escolherReceptor(quemTinha, ativos, aleatorio) : null,
      pontosFora:
        perda && causa === "BOLA_FORA" ? pontosDaBolaFora(quemTinha, perda.zonaOrigem) : null,
      bolaParadaNoInicio:
        anteriorLance?.tipo === "FALTA" ||
        (anteriorLance?.tipo === "CHUTE" &&
          (anteriorLance.resultado === "ESCANTEIO" || anteriorLance.resultado === "GOL")),
      autorDaFalta:
        registro.lance.tipo === "FALTA" ? (porId.get(registro.lance.autorId) ?? null) : null,
      antecipando:
        proximo && proximo.lance.tipo === "PERDA"
          ? buscar(proximo.jogadorComBolaId)
          : proximo && proximo.lance.tipo === "FALTA"
            ? buscar(proximo.lance.autorId)
            : null,
      chute:
        registro.lance.tipo === "CHUTE"
          ? dadosDoChute(
              registro.lance.resultado,
              buscar(registro.lance.chutadorId),
              registro.lance.goleiroId === null ? null : buscar(registro.lance.goleiroId),
            )
          : null,
    };

    const estado: EstadoDoLance = {
      contato: null,
      inicioDoVoo: { x: bola.x, y: bola.y },
      inicioDaCaptura: { x: bola.x, y: bola.y },
    };

    const passosDesteTick = passosPorTick[tick] ?? PASSOS_POR_TICK;
    for (let passo = 0; passo < passosDesteTick; passo++) {
      tempoSimulado += DT;
      const bolaNoCampo: Ponto = {
        x: limitar(bola.x, 0, CAMPO_X),
        y: limitar(bola.y, 0, CAMPO_Y),
      };

      ativos.forEach((agente, k) => {
        const alvoDaForma = alvosDaForma[k] ?? { x: agente.x, y: agente.y };
        const base = alvoIndividual(
          agente,
          alvoDaForma,
          bolaNoCampo,
          registro,
          tempoSimulado,
          agente === contexto.antecipando,
        );
        const movimento = decidirMovimento(
          agente,
          passo,
          base,
          bola,
          contexto,
          estado,
          reforcoGeral,
        );
        mover(agente, movimento.alvo, movimento.velocidade, movimento.aceleracao);
      });

      const fixo = contexto.parado
        ? quemFicou
        : contexto.bolaParadaNoInicio && passo < PASSO_INICIO_VOO
          ? quemTinha
          : null;
      separar(ativos, fixo);

      const novaBola = posicaoDaBola(passo, contexto, estado, bola);
      bola.x = novaBola.x;
      bola.y = novaBola.y;

      gravar((passoInicialDoTick[tick] ?? 0) + passo + 1);
    }
  }

  const tickEm = (tempoMs: number): number => {
    const passo = Math.floor(tempoMs / MS_POR_PASSO);
    let baixo = 0;
    let alto = totalTicks - 1;
    while (baixo < alto) {
      const meio = Math.ceil((baixo + alto) / 2);
      if ((passoInicialDoTick[meio] ?? 0) <= passo) {
        baixo = meio;
      } else {
        alto = meio - 1;
      }
    }
    return baixo;
  };

  const inicioDoTickMs = (tick: number): number => {
    const passo = tick >= totalTicks ? totalPassos : (passoInicialDoTick[Math.max(0, tick)] ?? 0);
    return (passo * MS_POR_TICK) / PASSOS_POR_TICK;
  };

  /** Instante em que cada expulso deixa de aparecer: o fim do tick da falta que levou ao vermelho. */
  const saidaDoAgenteMs = new Map<number, number>();
  tickDaExpulsao.forEach((tickDoVermelho, id) => {
    saidaDoAgenteMs.set(id, inicioDoTickMs(tickDoVermelho + 1));
  });
  for (const entrada of entradas) {
    saidaDoAgenteMs.set(entrada.saiuId, inicioDoTickMs(entrada.tick));
  }
  const entradaDoAgenteMs = new Map<number, number>();
  for (const entrada of entradas) {
    entradaDoAgenteMs.set(entrada.jogador.id, inicioDoTickMs(entrada.tick));
  }

  const quadroEm = (tempoMs: number): PosicoesTick => {
    const posicao = limitar(tempoMs / MS_POR_PASSO, 0, totalPassos);
    const indice = Math.min(Math.floor(posicao), totalPassos - 1);
    const t = posicao - indice;
    const a = indice * larguraQuadro;
    const b = (indice + 1) * larguraQuadro;
    const valor = (deslocamento: number): number =>
      misturar(quadros[a + deslocamento] ?? 0, quadros[b + deslocamento] ?? 0, t);

    return {
      jogadores: agentes.flatMap((agente, k) => {
        const saiuEm = saidaDoAgenteMs.get(agente.id);
        if (saiuEm !== undefined && tempoMs >= saiuEm) return [];
        const entrouEm = entradaDoAgenteMs.get(agente.id);
        if (entrouEm !== undefined && tempoMs < entrouEm) return [];
        return [{ id: agente.id, lado: agente.lado, x: valor(k * 2), y: valor(k * 2 + 1) }];
      }),
      bola: { x: valor(agentes.length * 2), y: valor(agentes.length * 2 + 1) },
    };
  };

  const lanceEm = (tick: number): Lance | undefined =>
    tick >= 0 && tick < totalTicks ? resultado.ticks[tick]?.lance : undefined;

  return {
    totalTicks,
    duracaoMs: (totalPassos * MS_POR_TICK) / PASSOS_POR_TICK,
    tickEm,
    inicioDoTickMs,
    quadroEm,
    lanceEm,
  };
}
