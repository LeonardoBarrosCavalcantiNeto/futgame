import { jogadoresEmCampo } from "./em-campo";
import { setorDaPosicao } from "./forca-time";
import { adversario, type ContextoTick, type EstadoBola } from "./tick";
import type { Zona } from "./tipos-partida";

/** Cerca de 16 faltas por jogo (540 ticks), somando os dois times. */
export const CHANCE_FALTA_POR_TICK = 0.03;
const CHANCE_AMARELO = 0.17;
const CHANCE_VERMELHO_DIRETO = 0.004;
/** Chance de a falta ser do goleiro saindo do gol (pode ser expulso como qualquer um). */
const CHANCE_FALTA_DO_GOLEIRO = 0.06;
/** Quem já tem amarelo tenta evitar a falta: chance de o sorteio do autor ser repetido uma vez. */
const CHANCE_CAUTELA = 0.8;

/** Setor de quem defende, conforme a zona do time com a bola. */
const SETOR_DO_DEFENSOR: Record<Zona, "defesa" | "meio" | "ataque"> = {
  DEFESA: "ataque",
  MEIO: "meio",
  ATAQUE: "defesa",
};

export interface Disciplina {
  amarelos: Map<number, number>;
  expulsos: Set<number>;
}

export interface OcorrenciaFalta {
  tipo: "FALTA" | "CARTAO_AMARELO" | "CARTAO_VERMELHO";
  jogadorId: number;
}

export function criarDisciplina(): Disciplina {
  return { amarelos: new Map(), expulsos: new Set() };
}

/** Sorteia se há falta neste tick. Devolve a lista de ocorrências (vazia se não houve falta). */
export function sortearFalta(
  estado: EstadoBola,
  contexto: ContextoTick,
  disciplina: Disciplina,
): OcorrenciaFalta[] {
  const { escalacoes, aleatorio } = contexto;
  if (!aleatorio.chance(CHANCE_FALTA_POR_TICK)) return [];

  const escalacao = escalacoes[adversario(estado.posse)];

  const foraDeCampo = contexto.expulsos ?? disciplina.expulsos;

  // Goleiro saindo do gol pode fazer falta (e ser expulso) — sem isso ele nunca saía.
  if (aleatorio.chance(CHANCE_FALTA_DO_GOLEIRO)) {
    const goleiro = escalacao.titulares[0];
    if (goleiro && !foraDeCampo.has(goleiro.id)) {
      const ocorrencias: OcorrenciaFalta[] = [{ tipo: "FALTA", jogadorId: goleiro.id }];
      if (aleatorio.chance(CHANCE_VERMELHO_DIRETO)) {
        disciplina.expulsos.add(goleiro.id);
        ocorrencias.push({ tipo: "CARTAO_VERMELHO", jogadorId: goleiro.id });
      } else if (aleatorio.chance(CHANCE_AMARELO)) {
        const amarelos = (disciplina.amarelos.get(goleiro.id) ?? 0) + 1;
        disciplina.amarelos.set(goleiro.id, amarelos);
        ocorrencias.push({ tipo: "CARTAO_AMARELO", jogadorId: goleiro.id });
        if (amarelos >= 2) {
          disciplina.expulsos.add(goleiro.id);
          ocorrencias.push({ tipo: "CARTAO_VERMELHO", jogadorId: goleiro.id });
        }
      }
      return ocorrencias;
    }
  }

  const setor = SETOR_DO_DEFENSOR[estado.zona];

  const candidatos = jogadoresEmCampo(
    escalacao,
    foraDeCampo,
    contexto.substitutosDoGoleiro?.[adversario(estado.posse)],
  )
    .filter(({ vaga }) => setorDaPosicao(vaga.posicao) === setor)
    .map(({ jogador }) => jogador);
  if (candidatos.length === 0) return [];

  let autor = aleatorio.escolher(candidatos);
  if (disciplina.amarelos.has(autor.id) && aleatorio.chance(CHANCE_CAUTELA)) {
    autor = aleatorio.escolher(candidatos);
  }

  const ocorrencias: OcorrenciaFalta[] = [{ tipo: "FALTA", jogadorId: autor.id }];

  if (aleatorio.chance(CHANCE_VERMELHO_DIRETO)) {
    disciplina.expulsos.add(autor.id);
    ocorrencias.push({ tipo: "CARTAO_VERMELHO", jogadorId: autor.id });
  } else if (aleatorio.chance(CHANCE_AMARELO)) {
    const amarelos = (disciplina.amarelos.get(autor.id) ?? 0) + 1;
    disciplina.amarelos.set(autor.id, amarelos);
    ocorrencias.push({ tipo: "CARTAO_AMARELO", jogadorId: autor.id });

    if (amarelos >= 2) {
      disciplina.expulsos.add(autor.id);
      ocorrencias.push({ tipo: "CARTAO_VERMELHO", jogadorId: autor.id });
    }
  }

  return ocorrencias;
}
