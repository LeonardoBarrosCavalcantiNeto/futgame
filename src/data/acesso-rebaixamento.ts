import type { LinhaClassificacao } from "../core/competicoes/classificacao";
import type { Competicao } from "../core/modelos/competicao";
import type { Banco } from "./banco";
import { criarRegraAcessoRepositorio } from "./repositorios/regra-acesso-repositorio";

/** Quantos clubes sobem e descem entre divisões vizinhas (legado: 4 na Série A/B atual). */
export const SOBEM_E_DESCEM = 4;

export interface MovimentacaoDeClube {
  clubeId: number;
  /** Competição de destino do clube na próxima temporada. */
  destinoId: number;
  /** Competição de origem do clube. */
  origemId: number;
}

export interface EntradaDeLiga {
  competicao: Competicao;
  classificacao: readonly LinhaClassificacao[];
  /**
   * Cota congelada da temporada (regra de acesso da 8.3). Quando ausente,
   * a liga usa o valor legado `sobemEDescem`.
   */
  promovidosDiretos?: number;
  rebaixadosDiretos?: number;
}

function exigirCotaValida(cota: number | undefined, campo: string, liga: Competicao): void {
  if (cota !== undefined && (!Number.isInteger(cota) || cota < 0)) {
    throw new Error(`Cota inválida de ${campo} em ${liga.nome}: ${cota}.`);
  }
}

/**
 * Calcula quem sobe e quem desce a partir das classificações finais das ligas,
 * ordenadas por nível (Série A nível 1, Série B nível 2...). Cada liga usa a
 * própria cota (regra congelada da temporada) ou o legado `sobemEDescem`; a
 * última divisão só desce ninguém (não há para onde descer) e a primeira só
 * sobe ninguém. Sem ligas vizinhas ou com menos clubes que o dobro da cota,
 * não há movimentação.
 */
export function calcularMovimentacoes(
  ligasPorNivel: readonly EntradaDeLiga[],
  sobemEDescem: number = SOBEM_E_DESCEM,
): MovimentacaoDeClube[] {
  if (!Number.isInteger(sobemEDescem) || sobemEDescem < 1) {
    throw new Error("A cota de sobe/desce precisa ser um inteiro positivo.");
  }

  const movimentacoes: MovimentacaoDeClube[] = [];

  for (let indice = 0; indice < ligasPorNivel.length; indice++) {
    const liga = ligasPorNivel[indice];
    if (!liga) continue;
    const { competicao, classificacao } = liga;
    exigirCotaValida(liga.promovidosDiretos, "promoção", competicao);
    exigirCotaValida(liga.rebaixadosDiretos, "rebaixamento", competicao);
    const anterior = ligasPorNivel[indice - 1];
    const proxima = ligasPorNivel[indice + 1];
    const desce = liga.rebaixadosDiretos ?? sobemEDescem;
    const sobe = liga.promovidosDiretos ?? sobemEDescem;

    // Cota 0 = a liga não movimenta nessa direção (guarda essencial: slice(-0) devolveria todos).
    if (proxima && desce > 0 && classificacao.length >= desce) {
      const ultimos = classificacao.slice(-desce);
      for (const linha of ultimos) {
        movimentacoes.push({
          clubeId: linha.clubeId,
          origemId: competicao.id,
          destinoId: proxima.competicao.id,
        });
      }
    }

    if (anterior && sobe > 0 && classificacao.length >= sobe) {
      const primeiros = classificacao.slice(0, sobe);
      for (const linha of primeiros) {
        movimentacoes.push({
          clubeId: linha.clubeId,
          origemId: competicao.id,
          destinoId: anterior.competicao.id,
        });
      }
    }
  }

  return movimentacoes;
}

/**
 * Vagas do estadual (9.27): os primeiros colocados **sem divisão** (fora de
 * qualquer liga na temporada que vira) ganham vaga na liga de destino.
 * Clube com divisão não consome vaga nem sai do estadual — o estadual não é
 * uma divisão inferior, é um campeonato paralelo. Sem elegíveis, sem vagas.
 */
export function calcularVagasDoEstadual(
  classificacao: readonly LinhaClassificacao[],
  clubesComDivisao: ReadonlySet<number>,
  vagas: number,
  origemId: number,
  destinoId: number,
): MovimentacaoDeClube[] {
  if (!Number.isInteger(vagas) || vagas < 0) {
    throw new Error("A quantidade de vagas do estadual precisa ser um inteiro ≥ 0.");
  }
  const movimentacoes: MovimentacaoDeClube[] = [];
  for (const linha of classificacao) {
    if (movimentacoes.length >= vagas) break;
    if (clubesComDivisao.has(linha.clubeId)) continue;
    movimentacoes.push({ clubeId: linha.clubeId, origemId, destinoId });
  }
  return movimentacoes;
}

/**
 * Acesso/rebaixamento da temporada lendo as regras congeladas de
 * `regras_acesso_rebaixamento` (8.3). Temporada sem regra materializada
 * (packs formato 1, legado) cai no fallback com a cota fixa do código.
 */
export async function movimentacoesDasTemporadas(
  obterBanco: () => Promise<Banco>,
  temporadasAtuais: readonly { competicao: Competicao; temporada: { id: number } }[],
  classificacoes: readonly {
    competicao: Competicao;
    classificacao: readonly LinhaClassificacao[];
  }[],
): Promise<MovimentacaoDeClube[]> {
  const regras = criarRegraAcessoRepositorio(obterBanco);
  const entradas: EntradaDeLiga[] = [];
  for (const { competicao, classificacao } of classificacoes) {
    // A escada é só entre ligas: estadual é campeonato à parte, com a vaga
    // própria de `calcularVagasDoEstadual` (9.27) — nunca sobe/desce pela escada.
    if (competicao.tipo !== "LIGA") continue;
    const temporada = temporadasAtuais.find((t) => t.competicao.id === competicao.id);
    const regra = temporada ? await regras.buscar(temporada.temporada.id) : null;
    entradas.push({
      competicao,
      classificacao,
      promovidosDiretos: regra?.promovidosDiretos,
      rebaixadosDiretos: regra?.rebaixadosDiretos,
    });
  }
  return calcularMovimentacoes(entradas);
}
