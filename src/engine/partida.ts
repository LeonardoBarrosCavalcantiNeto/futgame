import { Aleatorio } from "../core/aleatorio";
import { jogadoresEmCampo } from "./em-campo";
import { criarDisciplina, sortearFalta } from "./faltas";
import { sortearLesao } from "./lesoes";
import { ajustarTaticaNoIntervalo } from "./ia-tatica";
import { resolverFinalizacao } from "./finalizacao";
import { aplicarSubstituicoes, type Substituicao } from "./substituicoes";
import { calcularForca } from "./forca-time";
import {
  adversario,
  expulsosDo,
  resolverTick,
  sortearPortador,
  type ContextoTick,
  type EstadoBola,
} from "./tick";
import {
  TICKS_POR_PARTIDA,
  tickParaMinuto,
  type Escalacao,
  type EstatisticasLado,
  type EventoPartida,
  type Lado,
  type Lance,
  type RegistroTick,
  type ResultadoPartida,
  type TipoEvento,
} from "./tipos-partida";

function estatisticasVazias(): EstatisticasLado {
  return { posseTicks: 0, finalizacoes: 0, finalizacoesNoAlvo: 0, escanteios: 0, faltas: 0 };
}

function criarEvento(
  tick: number,
  time: Lado,
  tipo: TipoEvento,
  jogadorId: number | null,
  jogadorSaiuId?: number,
  extra?: { substitutoDoGoleiroId?: number; jogadorSacrificadoId?: number },
): EventoPartida {
  const evento: EventoPartida = { tick, minuto: tickParaMinuto(tick), time, tipo, jogadorId };
  if (jogadorSaiuId !== undefined) evento.jogadorSaiuId = jogadorSaiuId;
  if (extra?.substitutoDoGoleiroId !== undefined) {
    evento.substitutoDoGoleiroId = extra.substitutoDoGoleiroId;
  }
  if (extra?.jogadorSacrificadoId !== undefined) {
    evento.jogadorSacrificadoId = extra.jogadorSacrificadoId;
  }
  return evento;
}

function saidaDeBola(lado: Lado, contexto: ContextoTick): EstadoBola {
  const portador = sortearPortador(
    contexto.escalacoes[lado],
    "MEIO",
    contexto.aleatorio,
    expulsosDo(contexto),
    contexto.substitutosDoGoleiro?.[lado],
  );
  return { posse: lado, zona: "MEIO", jogadorComBolaId: portador.id };
}

/**
 * Simula a partida inteira. As substituições (no máximo 3 por time) são aplicadas
 * no tick indicado — no intervalo (270) por padrão, ou no tick da pausa se o
 * treinador trocar no meio do jogo. Sem substituições, o resultado é exatamente
 * o mesmo de antes desta opção existir.
 *
 * Se o goleiro é expulso, `substitutoDoGoleiro` diz quem assume o gol a partir
 * dali (jogador de linha já em campo, ou o reserva sacrificando um titular).
 * Sem a opção, vale o reserva se houver; senão, um jogador de linha assume.
 */
export interface SubstituicoesAgendadas {
  CASA?: readonly Substituicao[];
  FORA?: readonly Substituicao[];
  /**
   * Tick em que as trocas valem.
   * - Ausente: meio do jogo (intervalo, 270).
   * - `0`: na **próxima parada** (falta, gol, escanteio, lateral/bola fora ou intervalo)
   *   a partir do estado atual — é o que a pausa faz: o treinador pede a troca com a
   *   bola rolando e ela entra assim que o jogo parar.
   * - Outro valor: exatamente naquele tick.
   */
  tick?: number;
}

export function simularPartida(
  casa: Escalacao,
  fora: Escalacao,
  seed: number,
  substituicoesDoIntervalo: SubstituicoesAgendadas = {},
  substitutoDoGoleiro: {
    CASA?: { jogadorId: number; sacrificouId?: number };
    FORA?: { jogadorId: number; sacrificouId?: number };
  } = {},
  taticas: { CASA?: import("./tatica").Tatica; FORA?: import("./tatica").Tatica } = {},
  /** Se true, cada time ajusta a própria tática no intervalo pelo placar (IA da CPU). */
  cpuAjustaNoIntervalo = false,
  /** Moral por jogador de cada lado (0–100); ausente = neutra, sem efeito. */
  moral: { CASA?: ReadonlyMap<number, number>; FORA?: ReadonlyMap<number, number> } = {},
  /** Fadiga por jogador de cada lado (0–100); ausente = descansado, sem efeito. */
  fadiga: { CASA?: ReadonlyMap<number, number>; FORA?: ReadonlyMap<number, number> } = {},
): ResultadoPartida {
  const tickDasTrocas = substituicoesDoIntervalo.tick ?? TICKS_POR_PARTIDA / 2;
  const trocasNaProximaParada = substituicoesDoIntervalo.tick === 0;
  let trocasAplicadas = false;
  const disciplina = criarDisciplina();
  const lesionados = new Set<number>();
  const contexto: ContextoTick = {
    escalacoes: { CASA: casa, FORA: fora },
    forcas: {
      CASA: calcularForca(casa, new Set(), undefined, taticas.CASA, moral.CASA, fadiga.CASA),
      FORA: calcularForca(fora, new Set(), undefined, taticas.FORA, moral.FORA, fadiga.FORA),
    },
    aleatorio: new Aleatorio(seed),
    expulsos: new Set([...disciplina.expulsos, ...lesionados]),
    substitutosDoGoleiro: { ...substitutoDoGoleiro },
    taticas: { ...taticas },
  };

  const sincronizarForaDeCampo = () => {
    contexto.expulsos = new Set([...disciplina.expulsos, ...lesionados]);
  };

  const placar = { casa: 0, fora: 0 };
  const eventos: EventoPartida[] = [];
  const ticks: RegistroTick[] = [];
  const estatisticas: Record<Lado, EstatisticasLado> = {
    CASA: estatisticasVazias(),
    FORA: estatisticasVazias(),
  };
  let estado = saidaDeBola("CASA", contexto);

  // Aplica as substituições agendadas (intervalo, tick exato, ou próxima parada).
  const aplicarTrocasAgendadas = (tick: number) => {
    if (trocasAplicadas) return;
    trocasAplicadas = true;
    for (const lado of ["CASA", "FORA"] as const) {
      const trocas = substituicoesDoIntervalo[lado];
      if (trocas && trocas.length > 0) {
        const expulsosDoLado = new Set(
          [...(contexto.expulsos ?? disciplina.expulsos)].filter((id) =>
            contexto.escalacoes[lado].titulares.some((jogador) => jogador.id === id),
          ),
        );
        const nova = aplicarSubstituicoes(contexto.escalacoes[lado], trocas, expulsosDoLado);
        contexto.escalacoes[lado] = nova;
        contexto.forcas[lado] = calcularForca(
          nova,
          contexto.expulsos ?? disciplina.expulsos,
          substitutoDoGoleiro[lado],
          taticas[lado],
          moral[lado],
          fadiga[lado],
        );
        for (const troca of trocas) {
          eventos.push(criarEvento(tick, lado, "SUBSTITUICAO", troca.entrouId, troca.saiuId));
        }
      }
    }
  };

  for (let tick = 0; tick < TICKS_POR_PARTIDA; tick++) {
    const ehIntervalo = tick === TICKS_POR_PARTIDA / 2;
    // Tick exato (ou intervalo) sempre aplica; "próxima parada" (0) só nos lances parados abaixo.
    if (ehIntervalo || (!trocasNaProximaParada && tick === tickDasTrocas)) {
      aplicarTrocasAgendadas(tick);
    }
    if (ehIntervalo) {
      if (cpuAjustaNoIntervalo) {
        for (const lado of ["CASA", "FORA"] as const) {
          const taticaAtual = taticas[lado];
          if (!taticaAtual) continue;
          const meusGols = lado === "CASA" ? placar.casa : placar.fora;
          const golsDeles = lado === "CASA" ? placar.fora : placar.casa;
          taticas[lado] = ajustarTaticaNoIntervalo(taticaAtual, meusGols, golsDeles);
          contexto.taticas = { ...contexto.taticas, [lado]: taticas[lado] };
          contexto.forcas[lado] = calcularForca(
            contexto.escalacoes[lado],
            contexto.expulsos ?? disciplina.expulsos,
            substitutoDoGoleiro[lado],
            taticas[lado],
            moral[lado],
            fadiga[lado],
          );
        }
      }
      estado = saidaDeBola("FORA", contexto);
    }

    // Lesão: sorteada a cada tick; o lesionado sai e não volta nesta partida.
    const lesao = sortearLesao(
      contexto.escalacoes,
      contexto.expulsos ?? new Set(),
      contexto.aleatorio,
      estado.posse,
    );
    if (lesao !== null) {
      lesionados.add(lesao.jogadorId);
      sincronizarForaDeCampo();
      const evento = criarEvento(tick, estado.posse, "LESAO", lesao.jogadorId);
      evento.gravidadeLesao = lesao.gravidade;
      evento.diasLesao = lesao.dias;
      eventos.push(evento);
      contexto.forcas[estado.posse] = calcularForca(
        contexto.escalacoes[estado.posse],
        contexto.expulsos ?? new Set(),
        substitutoDoGoleiro[estado.posse],
        taticas[estado.posse],
        moral[estado.posse],
        fadiga[estado.posse],
      );
    }

    const ocorrencias = sortearFalta(estado, contexto, disciplina);
    if (ocorrencias.length > 0) {
      // Falta = bola parada: a troca pendente entra agora.
      if (trocasNaProximaParada) aplicarTrocasAgendadas(tick);
      const faltoso = adversario(estado.posse);
      const goleiroExpulso = contexto.escalacoes[faltoso].titulares[0];
      const foiExpulsoAgora =
        goleiroExpulso !== undefined &&
        ocorrencias.some((o) => o.tipo === "CARTAO_VERMELHO" && o.jogadorId === goleiroExpulso.id);
      const escolha = substitutoDoGoleiro[faltoso];
      for (const ocorrencia of ocorrencias) {
        const ehVermelhoDoGoleiro = foiExpulsoAgora && ocorrencia.tipo === "CARTAO_VERMELHO";
        eventos.push(
          criarEvento(
            tick,
            faltoso,
            ocorrencia.tipo,
            ocorrencia.jogadorId,
            undefined,
            ehVermelhoDoGoleiro && escolha
              ? {
                  substitutoDoGoleiroId: escolha.jogadorId,
                  jogadorSacrificadoId: escolha.sacrificouId,
                }
              : undefined,
          ),
        );
      }
      estatisticas[faltoso].faltas += 1;
      if (ocorrencias.some((o) => o.tipo === "CARTAO_VERMELHO")) {
        sincronizarForaDeCampo();
        contexto.forcas[faltoso] = calcularForca(
          contexto.escalacoes[faltoso],
          contexto.expulsos ?? disciplina.expulsos,
          escolha,
          taticas[faltoso],
          moral[faltoso],
          fadiga[faltoso],
        );
      }

      const autorId = ocorrencias.find((o) => o.tipo === "FALTA")?.jogadorId ?? -1;
      ticks.push({
        tick,
        ...estado,
        lance: { tipo: "FALTA", autorId, vitimaId: estado.jogadorComBolaId },
      });
      estatisticas[estado.posse].posseTicks += 1;
      continue;
    }

    const inicio = estado;
    const resultadoTick = resolverTick(estado, contexto);
    estado = resultadoTick.estado;
    estatisticas[estado.posse].posseTicks += 1;

    let lance: Lance;

    if (resultadoTick.finalizacao) {
      const atacante = estado.posse;
      const defensor = adversario(atacante);
      const chutadorId = estado.jogadorComBolaId;
      const goleiroId =
        jogadoresEmCampo(
          contexto.escalacoes[defensor],
          contexto.expulsos ?? disciplina.expulsos,
          substitutoDoGoleiro[defensor],
        ).find(({ vaga }) => vaga.posicao === "GOL")?.jogador.id ?? null;
      const chute = resolverFinalizacao(estado, contexto);

      estatisticas[atacante].finalizacoes += 1;
      if (chute.noAlvo) {
        estatisticas[atacante].finalizacoesNoAlvo += 1;
      }

      // Gol e escanteio param o jogo: a troca pendente entra agora.
      if (trocasNaProximaParada && (chute.resultado === "GOL" || chute.resultado === "ESCANTEIO")) {
        aplicarTrocasAgendadas(tick);
      }
      switch (chute.resultado) {
        case "GOL": {
          if (atacante === "CASA") {
            placar.casa += 1;
          } else {
            placar.fora += 1;
          }
          const eventoGol = criarEvento(tick, atacante, "GOL", chutadorId);
          if (inicio.posse === atacante && inicio.jogadorComBolaId !== chutadorId) {
            eventoGol.assistId = inicio.jogadorComBolaId;
          }
          eventos.push(eventoGol);
          break;
        }
        case "DEFESA":
          eventos.push(criarEvento(tick, defensor, "DEFESA_GOLEIRO", goleiroId));
          break;
        case "ESCANTEIO":
          eventos.push(criarEvento(tick, defensor, "DEFESA_GOLEIRO", goleiroId));
          eventos.push(criarEvento(tick, atacante, "ESCANTEIO", null));
          estatisticas[atacante].escanteios += 1;
          break;
        case "PARA_FORA":
          eventos.push(criarEvento(tick, atacante, "CHUTE_PARA_FORA", chutadorId));
          break;
      }

      lance = {
        tipo: "CHUTE",
        passadorId: inicio.jogadorComBolaId,
        chutadorId,
        goleiroId,
        resultado: chute.resultado,
      };
      estado = chute.estado;
    } else if (resultadoTick.causaPerda) {
      // Lateral/tiro de meta (bola fora) também para o jogo.
      if (trocasNaProximaParada && resultadoTick.causaPerda === "BOLA_FORA") {
        aplicarTrocasAgendadas(tick);
      }
      lance = {
        tipo: "PERDA",
        causa: resultadoTick.causaPerda,
        perdedorId: inicio.jogadorComBolaId,
        zonaOrigem: inicio.zona,
      };
    } else {
      lance = { tipo: "PASSE", passadorId: inicio.jogadorComBolaId, zonaOrigem: inicio.zona };
    }

    ticks.push({ tick, ...estado, lance });
  }

  return { placar, eventos, ticks, estatisticas };
}
