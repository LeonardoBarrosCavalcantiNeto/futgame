import { diasEntre } from "../../core/calendario/datas";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";

export type GrupoPosicao = "Goleiros" | "Defensores" | "Meio-campo" | "Ataque";

const GRUPO_POR_POSICAO: Record<Jogador["posicao"], GrupoPosicao> = {
  GOL: "Goleiros",
  ZAG: "Defensores",
  LD: "Defensores",
  LE: "Defensores",
  VOL: "Meio-campo",
  MC: "Meio-campo",
  MEI: "Meio-campo",
  PON: "Ataque",
  ATA: "Ataque",
};

export const ORDEM_DOS_GRUPOS: readonly GrupoPosicao[] = [
  "Goleiros",
  "Defensores",
  "Meio-campo",
  "Ataque",
];

export interface JogadorDoElenco {
  jogador: Jogador;
  ovr: number;
  idade: number;
  /** "Sem contrato", "Até <data>", "Expirado" ou "Vence em <data>" (menos de 6 meses). */
  statusContrato: string;
  /** Verdadeiro para quem está na escalação automática (titulares ou reservas). */
  naEscalacao: boolean;
  /** Suspenso agora (cartões acumulados/vermelho): jogos que ainda cumpre, ou null. */
  suspensao: { jogosRestantes: number; motivo: string } | null;
  /** Lesionado agora: gravidade + volta (dias restantes), ou null. */
  lesao: { gravidade: string; voltaEm: string; diasRestantes: number } | null;
  /** Fadiga atual (0 descansado – 100 exausto). */
  fadiga: number;
}

export interface GrupoDoElenco {
  titulo: GrupoPosicao;
  jogadores: JogadorDoElenco[];
}

/** Idade em anos completos na data de referência (se nasceu depois, idade negativa). */
export function calcularIdade(dataNascimento: string, dataReferencia: string): number {
  const anos = Number(dataReferencia.slice(0, 4)) - Number(dataNascimento.slice(0, 4));
  const antesDoAniversario = dataReferencia.slice(5) < dataNascimento.slice(5) ? 1 : 0;
  return anos - antesDoAniversario;
}

/** Situação do contrato na data de referência. */
export function statusDoContrato(jogador: Jogador, dataReferencia: string): string {
  const contrato = jogador.contrato;
  if (!contrato) return "Sem contrato";
  if (contrato.dataFim < dataReferencia) return "Expirado";
  if (diasEntre(dataReferencia, contrato.dataFim) < 183) {
    return `Vence em ${contrato.dataFim}`;
  }
  return `Até ${contrato.dataFim}`;
}

/**
 * Monta o elenco agrupado por posição: dentro de cada grupo, do maior OVR ao menor
 * (desempate por nome e id). `escalacao` marca quem está nela; se não vier, ninguém vem marcado.
 */
export function montarElenco(
  jogadores: readonly Jogador[],
  dataReferencia: string,
  idsNaEscalacao: ReadonlySet<number> = new Set(),
  suspensoes: ReadonlyMap<number, { jogosRestantes: number; motivo: string }> = new Map(),
  lesoes: ReadonlyMap<
    number,
    { gravidade: string; voltaEm: string; diasRestantes: number }
  > = new Map(),
  fadigas: ReadonlyMap<number, number> = new Map(),
): GrupoDoElenco[] {
  const grupos = new Map<GrupoPosicao, JogadorDoElenco[]>(
    ORDEM_DOS_GRUPOS.map((titulo) => [titulo, []] as const),
  );
  for (const jogador of jogadores) {
    grupos.get(GRUPO_POR_POSICAO[jogador.posicao])?.push({
      jogador,
      ovr: calcularOvr(jogador),
      idade: calcularIdade(jogador.dataNascimento, dataReferencia),
      statusContrato: statusDoContrato(jogador, dataReferencia),
      naEscalacao: idsNaEscalacao.has(jogador.id),
      suspensao: suspensoes.get(jogador.id) ?? null,
      lesao: lesoes.get(jogador.id) ?? null,
      fadiga: fadigas.get(jogador.id) ?? 0,
    });
  }
  for (const lista of grupos.values()) {
    lista.sort(
      (a, b) =>
        b.ovr - a.ovr ||
        a.jogador.nome.localeCompare(b.jogador.nome, "pt-BR") ||
        a.jogador.id - b.jogador.id,
    );
  }
  return ORDEM_DOS_GRUPOS.map((titulo) => ({ titulo, jogadores: grupos.get(titulo) ?? [] }));
}
