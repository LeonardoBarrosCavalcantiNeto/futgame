import type { Pack } from "../../core/pack/schema-pack";

export type ClubeDoPack = Pack["clubes"][number];

export interface DivisaoAgrupada {
  divisao: string;
  nivel: number;
  clubes: ClubeDoPack[];
}

export interface PaisAgrupado {
  pais: string;
  divisoes: DivisaoAgrupada[];
}

export interface ContinenteAgrupado {
  continente: string;
  paises: PaisAgrupado[];
}

const SEM_CONTINENTE = "Sem continente";
const SEM_PAIS = "Sem país";
const SEM_COMPETICAO = "Sem competição";

/** Fallbacks ("Sem …") vão para o fim, o resto em ordem alfabética pt-BR. */
function compararGrupos(a: string, b: string): number {
  const aSem = a.startsWith("Sem ");
  const bSem = b.startsWith("Sem ");
  if (aSem !== bSem) return aSem ? 1 : -1;
  return a.localeCompare(b, "pt-BR");
}

/**
 * Árvore continente → país → divisão → clubes para a seleção de clube:
 * o clube herda país/confederação da sua competição no pack (clubes do pack
 * gerado não declaram `paisId`); pack sem hierarquia cai nos grupos "Sem …".
 * Divisões por nível, clubes por reputação descrescente (como a lista reta).
 */
export function agruparClubesPorHierarquia(pack: Pack): ContinenteAgrupado[] {
  const competicaoPorNome = new Map(pack.competicoes.map((c) => [c.nome, c]));
  const paisPorId = new Map((pack.paises ?? []).map((p) => [p.id, p]));
  const confederacaoPorId = new Map((pack.confederacoes ?? []).map((c) => [c.id, c]));

  const arvore = new Map<string, Map<string, Map<string, DivisaoAgrupada>>>();
  for (const clube of pack.clubes) {
    const competicao = clube.competicao ? competicaoPorNome.get(clube.competicao) : undefined;
    const pais = paisPorId.get(clube.paisId ?? competicao?.paisId ?? "");
    const confederacao = confederacaoPorId.get(
      competicao?.confederacaoId ?? pais?.confederacaoId ?? "",
    );
    const continente = confederacao?.nome ?? SEM_CONTINENTE;
    const nomePais = pais?.nome ?? SEM_PAIS;
    const nomeDivisao = clube.competicao ?? SEM_COMPETICAO;

    if (!arvore.has(continente)) arvore.set(continente, new Map());
    const paises = arvore.get(continente)!;
    if (!paises.has(nomePais)) paises.set(nomePais, new Map());
    const divisoes = paises.get(nomePais)!;
    if (!divisoes.has(nomeDivisao)) {
      divisoes.set(nomeDivisao, {
        divisao: nomeDivisao,
        nivel: competicao?.nivel ?? 99,
        clubes: [],
      });
    }
    divisoes.get(nomeDivisao)!.clubes.push(clube);
  }

  return [...arvore.entries()]
    .sort(([a], [b]) => compararGrupos(a, b))
    .map(([continente, paises]) => ({
      continente,
      paises: [...paises.entries()]
        .sort(([a], [b]) => compararGrupos(a, b))
        .map(([pais, divisoes]) => ({
          pais,
          divisoes: [...divisoes.values()]
            .sort((a, b) => a.nivel - b.nivel || a.divisao.localeCompare(b.divisao, "pt-BR"))
            .map((divisao) => ({
              ...divisao,
              clubes: [...divisao.clubes].sort(
                (a, b) => b.reputacao - a.reputacao || a.nome.localeCompare(b.nome, "pt-BR"),
              ),
            })),
        })),
    }));
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Busca da seleção: casa nome do clube sem acento/caixa e poda o que esvazia. */
export function filtrarGruposDeClubes(
  grupos: readonly ContinenteAgrupado[],
  busca: string,
): ContinenteAgrupado[] {
  const termo = normalizar(busca.trim());
  if (!termo) return [...grupos];
  return grupos
    .map((grupo) => ({
      continente: grupo.continente,
      paises: grupo.paises
        .map((pais) => ({
          pais: pais.pais,
          divisoes: pais.divisoes
            .map((divisao) => ({
              ...divisao,
              clubes: divisao.clubes.filter((c) => normalizar(c.nome).includes(termo)),
            }))
            .filter((divisao) => divisao.clubes.length > 0),
        }))
        .filter((pais) => pais.divisoes.length > 0),
    }))
    .filter((grupo) => grupo.paises.length > 0);
}
