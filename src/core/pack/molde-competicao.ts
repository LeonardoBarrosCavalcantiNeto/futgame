import { Aleatorio } from "../aleatorio";
import { clubesNaSemifinal } from "../competicoes/eliminatorias";
import { criarClube, reputacaoDoClube, type DadosClube } from "./gerar-pack";
import type { Pack } from "./schema-pack";

/**
 * Molde de competição de liga por país (base de packs): formato, tamanho e
 * acesso/rebaixamento parametrizáveis. Os moldes são configurações do
 * gerador — o JSON do pack (formato 1) continua só com tipo/nível por ora;
 * o formato entra no schema quando o motor de calendário o suportar.
 */
export type FormatoLiga =
  | "turno-returno"
  | "turno-unico"
  | "grupos"
  | "grupos-duas-fases"
  | "grupos-mata-mata"
  | "playoffs"
  | "suico";

export interface MoldeDivisao {
  nome: string;
  /** Quantidade de clubes da divisão. */
  clubes: number;
  formato: FormatoLiga;
  reputacaoTopo: number;
  reputacaoBase: number;
  /** Clubes que sobem para a divisão acima (0 na primeira). */
  sobem: number;
  /** Clubes que descem para a divisão abaixo (0 na última). */
  descem: number;
  /** grupos-mata-mata: número de grupos da fase inicial. */
  grupos?: number;
  /** grupos-mata-mata/duas-fases: classificados por grupo para a fase seguinte. */
  classificadosPorGrupo?: number;
  /** grupos-mata-mata: mata-mata em ida e volta (padrão: jogo único). */
  mataMataIdaVolta?: boolean;
  /**
   * grupos-mata-mata: vagas de acesso decididas em playoff entre os
   * perdedores das quartas de final (Série D: 2 vagas). Exige chave com
   * semifinalistas definidos e sobem = semifinalistas + estas vagas.
   */
  playoffVagas?: number;
  /** playoffs: classificados para a fase eliminatória. */
  classificadosPlayoffs?: number;
  /** playoffs: eliminatória em ida e volta (padrão: jogo único). */
  playoffsIdaVolta?: boolean;
  /** playoffs: primeiros colocados que vão direto à chave; os demais disputam o play-in (padrão: todos diretos). */
  playoffsDiretos?: number;
  /** suico: rodadas pareadas progressivamente (clubes precisa ser par). */
  rodadasSuicas?: number;
}

export interface MoldePais {
  /** Identificador estável do país no gerador (ex.: "brasil"). */
  id: string;
  /** Nome do pack gerado. */
  nomeDoPack: string;
  /** País/confederação do catálogo externo, quando o molde os declara. */
  pais?: { id: string; nome: string };
  confederacao?: { id: string; nome: string };
  /** Divisões em ordem (1 = topo). Quantidade ilimitada. */
  divisoes: readonly MoldeDivisao[];
  /** Clubes reais por divisão, na mesma ordem das divisões. */
  clubesPorDivisao: readonly (readonly DadosClube[])[];
  /**
   * Copa nacional do país (9.5): competição COPA declarada no pack com todos
   * os clubes das divisões; a 1ª divisão entra só na chave (entrada tardia).
   */
  copaNacional?: { nome: string };
}

function erro(mensagem: string): never {
  throw new Error(`Molde inválido: ${mensagem}`);
}

/** Valida um molde de país: tamanhos, formatos e coerência acesso/rebaixamento. */
export function validarMoldePais(molde: MoldePais): void {
  if (molde.divisoes.length === 0) erro("o país precisa de ao menos uma divisão.");
  if (molde.clubesPorDivisao.length !== molde.divisoes.length) {
    erro("a lista de clubes precisa ter uma lista por divisão.");
  }

  const nomes = new Set<string>();
  const copaNacional = molde.copaNacional;
  if (copaNacional && molde.divisoes.some((d) => d.nome === copaNacional.nome)) {
    erro(`a copa nacional "${copaNacional.nome}" colide com o nome de uma divisão.`);
  }
  molde.divisoes.forEach((divisao, indice) => {
    const rotulo = `divisão "${divisao.nome}"`;
    if (nomes.has(divisao.nome)) erro(`divisão repetida: "${divisao.nome}".`);
    nomes.add(divisao.nome);

    if (!Number.isInteger(divisao.clubes) || divisao.clubes < 4) {
      erro(`${rotulo} precisa de ao menos 4 clubes.`);
    }
    if (molde.clubesPorDivisao[indice]?.length !== divisao.clubes) {
      erro(
        `${rotulo} declara ${divisao.clubes} clubes, mas a lista tem ${molde.clubesPorDivisao[indice]?.length ?? 0}.`,
      );
    }
    if (
      divisao.reputacaoBase < 0 ||
      divisao.reputacaoTopo > 100 ||
      divisao.reputacaoBase > divisao.reputacaoTopo
    ) {
      erro(`${rotulo} tem reputações fora da faixa (base ≤ topo, dentro de 0–100).`);
    }
    if (indice === 0 && divisao.sobem !== 0) erro(`a primeira divisão não tem para onde subir.`);
    if (indice === molde.divisoes.length - 1 && divisao.descem !== 0) {
      erro(`a última divisão não tem para onde descer.`);
    }
    if (divisao.sobem < 0 || divisao.sobem >= divisao.clubes) {
      erro(`${rotulo} tem quantidade de acessos inválida.`);
    }
    if (divisao.descem < 0 || divisao.descem >= divisao.clubes) {
      erro(`${rotulo} tem quantidade de rebaixamentos inválida.`);
    }
    // Acesso e rebaixamento precisam conversar entre divisões vizinhas.
    const acima = molde.divisoes[indice - 1];
    if (acima && acima.descem !== divisao.sobem) {
      erro(
        `acesso/rebaixamento não fecha entre "${acima.nome}" (descem ${acima.descem}) e "${divisao.nome}" (sobem ${divisao.sobem}).`,
      );
    }

    if (
      divisao.formato === "grupos-mata-mata" ||
      divisao.formato === "grupos" ||
      divisao.formato === "grupos-duas-fases"
    ) {
      const grupos = divisao.grupos ?? 0;
      const classificados = divisao.classificadosPorGrupo ?? 0;
      if (grupos < 2 || divisao.clubes % grupos !== 0) {
        erro(`${rotulo}: número de grupos precisa dividir os clubes (≥ 2 grupos).`);
      }
      if (
        divisao.formato !== "grupos" &&
        (classificados < 1 || classificados * grupos > divisao.clubes)
      ) {
        erro(`${rotulo}: classificados por grupo inválidos para a fase seguinte.`);
      }
      if (divisao.playoffVagas !== undefined) {
        const participantesMata = classificados * grupos;
        const semifinalistas = clubesNaSemifinal(participantesMata);
        if (
          divisao.formato !== "grupos-mata-mata" ||
          !Number.isInteger(semifinalistas) ||
          semifinalistas < 2 ||
          divisao.playoffVagas < 1 ||
          divisao.sobem !== semifinalistas + divisao.playoffVagas
        ) {
          erro(
            `${rotulo}: playoff de vagas exige mata-mata com semifinalistas definidos e sobem = semifinalistas + vagas do playoff.`,
          );
        }
      }
    }
    if (divisao.formato === "playoffs") {
      const classificados = divisao.classificadosPlayoffs ?? 0;
      if (classificados < 2 || classificados > divisao.clubes) {
        erro(
          `${rotulo}: classificados para os playoffs precisam estar entre 2 e o total de clubes.`,
        );
      }
      const diretos = divisao.playoffsDiretos;
      if (
        diretos !== undefined &&
        (diretos < 0 ||
          diretos > classificados ||
          diretos + 2 * (classificados - diretos) > divisao.clubes)
      ) {
        erro(`${rotulo}: diretos do play-in inválidos para os classificados e clubes declarados.`);
      }
    }
    if (divisao.formato === "suico") {
      if (divisao.clubes % 2 !== 0) {
        erro(`${rotulo}: o sistema suíço precisa de número par de clubes.`);
      }
      const rodadas = divisao.rodadasSuicas ?? 0;
      if (rodadas < 1 || rodadas > divisao.clubes - 1) {
        erro(
          `${rotulo}: rodadas do suíço precisam estar entre 1 e ${divisao.clubes - 1} (sem repetir adversário).`,
        );
      }
    }
  });
}

/**
 * Rodadas da fase regular de uma divisão, pelo formato:
 * turno/returno = 2×(n−1) (n par) ou 2×n (n ímpar); turno único = metade disso.
 * Grupos/playoffs contam só a fase de grupos/regular (ida e volta nos grupos).
 */
export function rodadasDaFaseRegular(divisao: MoldeDivisao): number {
  if (divisao.formato === "suico") return divisao.rodadasSuicas ?? 0;
  const n =
    divisao.formato === "grupos-mata-mata" ||
    divisao.formato === "grupos" ||
    divisao.formato === "grupos-duas-fases"
      ? divisao.clubes / (divisao.grupos ?? 1)
      : divisao.clubes;
  const turno = n % 2 === 0 ? n - 1 : n;
  return divisao.formato === "turno-unico" ? turno : turno * 2;
}

/** Quantidade de clubes que avançam à fase eliminatória (0 nos pontos corridos). */
export function vagasEliminatorias(divisao: MoldeDivisao): number {
  if (divisao.formato === "grupos-mata-mata" || divisao.formato === "grupos-duas-fases") {
    return (divisao.classificadosPorGrupo ?? 0) * (divisao.grupos ?? 0);
  }
  if (divisao.formato === "playoffs") return divisao.classificadosPlayoffs ?? 0;
  return 0;
}

/**
 * Gera o pack de um país a partir do molde: uma competição LIGA por divisão
 * (nível = posição), clubes reais na ordem dada e elencos gerados com a
 * reputação interpolada na faixa da divisão. Determinístico pela seed.
 */
export function gerarPackDePais(molde: MoldePais, seed = 1): Pack {
  validarMoldePais(molde);
  const aleatorio = new Aleatorio(seed);
  const nomesUsados = new Set<string>();

  const clubes = molde.divisoes.flatMap((divisao, indiceDivisao) =>
    (molde.clubesPorDivisao[indiceDivisao] ?? []).map((dados, indice) => {
      const clube = criarClube(
        dados,
        divisao.nome,
        reputacaoDoClube(
          indice,
          divisao.clubes,
          divisao.reputacaoTopo,
          divisao.reputacaoBase,
          aleatorio,
        ),
        aleatorio,
        nomesUsados,
      );
      // Grupos fixos (9.6): nas divisões de grupos, o clube declara o grupo da
      // etapa regular pela posição na lista (listas vêm em ordem de grupo).
      const porGrupo = divisao.grupos ? Math.floor(divisao.clubes / divisao.grupos) : 0;
      if (porGrupo > 0) {
        const i = Math.floor(indice / porGrupo);
        return { ...clube, grupo: i < 26 ? String.fromCharCode(97 + i) : `grupo-${i + 1}` };
      }
      return clube;
    }),
  );

  const nomeFormatoDaDivisao = (divisao: MoldeDivisao): string =>
    divisao.formato === "turno-unico"
      ? "liga-turno-unico"
      : divisao.formato === "grupos-mata-mata"
        ? "hibrido-grupos-mata-mata"
        : divisao.formato === "grupos" || divisao.formato === "grupos-duas-fases"
          ? "liga-grupos-turno-returno"
          : divisao.formato === "playoffs"
            ? "hibrido-liga-playoffs"
            : divisao.formato === "suico"
              ? "sistema-suico"
              : "liga-turno-returno";

  return {
    formato: 2,
    nome: molde.nomeDoPack,
    autor: `Gerado do molde "${molde.id}"`,
    ...(molde.confederacao
      ? { confederacoes: [{ id: molde.confederacao.id, nome: molde.confederacao.nome }] }
      : {}),
    ...(molde.pais
      ? {
          paises: [
            {
              id: molde.pais.id,
              nome: molde.pais.nome,
              confederacaoId: molde.confederacao?.id ?? null,
            },
          ],
        }
      : {}),
    competicoes: [
      ...molde.divisoes.map((divisao, indice) => ({
        nome: divisao.nome,
        tipo: "LIGA" as const,
        nivel: indice + 1,
        id: `${molde.id}-div${indice + 1}`,
        formatoId: nomeFormatoDaDivisao(divisao),
        paisId: molde.pais?.id ?? null,
        confederacaoId: molde.confederacao?.id ?? null,
        sobem: divisao.sobem,
        descem: divisao.descem,
        etapas: [
          {
            id: "regular",
            nome: "Fase regular",
            tipo:
              divisao.formato === "grupos-mata-mata" ||
              divisao.formato === "grupos" ||
              divisao.formato === "grupos-duas-fases"
                ? ("grupo" as const)
                : divisao.formato === "suico"
                  ? ("suico" as const)
                  : ("liga" as const),
            sequencia: 1,
            partidasPorConfronto: (divisao.formato === "turno-unico" || divisao.formato === "suico"
              ? 1
              : 2) as 1 | 2,
            mandoInvertido: divisao.formato !== "turno-unico" && divisao.formato !== "suico",
            ...(divisao.formato === "suico" ? { rodadas: divisao.rodadasSuicas ?? 0 } : {}),
            quantidadeParticipantes: divisao.clubes,
            pontosVitoria: 3,
            pontosEmpate: 1,
            pontosDerrota: 0,
            // Grupos declarados (8.4): a abertura sorteia os clubes nestes grupos
            // e persiste a atribuição nas participações — nunca round-robin global.
            ...(divisao.formato === "grupos-mata-mata" ||
            divisao.formato === "grupos" ||
            divisao.formato === "grupos-duas-fases"
              ? {
                  grupos: Array.from({ length: divisao.grupos ?? 0 }, (_, i) => ({
                    id: i < 26 ? String.fromCharCode(97 + i) : `grupo-${i + 1}`,
                    nome: i < 26 ? `Grupo ${String.fromCharCode(65 + i)}` : `Grupo ${i + 1}`,
                  })),
                }
              : {}),
          },
          // Segunda fase de grupos (8.8-2): os classificados de cada grupo da
          // primeira fase formam um grupo novo (ids seguintes aos da primeira)
          // — quadrangulares da Série C. Gerada progressivamente no avanço.
          ...(divisao.formato === "grupos-duas-fases"
            ? [
                {
                  id: "segunda-fase",
                  nome: "Segunda fase",
                  tipo: "grupo" as const,
                  sequencia: 2,
                  partidasPorConfronto: 2 as const,
                  mandoInvertido: true,
                  quantidadeParticipantes:
                    (divisao.classificadosPorGrupo ?? 0) * (divisao.grupos ?? 0),
                  pontosVitoria: 3,
                  pontosEmpate: 1,
                  pontosDerrota: 0,
                  grupos: Array.from({ length: divisao.grupos ?? 0 }, (_, i) => {
                    const letra = String.fromCharCode(97 + (divisao.grupos ?? 0) + i);
                    return { id: letra, nome: `Grupo ${letra.toUpperCase()}` };
                  }),
                },
              ]
            : []),
          // Mata-mata pós-grupos (8.4-3): classificadosPorGrupo × grupos;
          // uniforme pela etapa — jogo único ou ida e volta conforme o molde.
          ...(divisao.formato === "grupos-mata-mata"
            ? [
                {
                  id: "mata-mata",
                  nome: "Mata-mata",
                  tipo: "mata-mata" as const,
                  sequencia: 2,
                  partidasPorConfronto: (divisao.mataMataIdaVolta ? 2 : 1) as 1 | 2,
                  mandoInvertido: false,
                  quantidadeParticipantes:
                    (divisao.classificadosPorGrupo ?? 0) * (divisao.grupos ?? 0),
                  pontosVitoria: 3,
                  pontosEmpate: 1,
                  pontosDerrota: 0,
                },
              ]
            : []),
          // Playoff de vagas pós-mata-mata (8.8-3, Série D): os perdedores das
          // quartas decidem vagas de acesso em ida e volta (1º×4º, 2º×3º na
          // ordem interna) — `montarPlayoffDeVagas` do core, pareamento
          // melhor×pior sobre a ordem dos perdedores das quartas.
          ...(divisao.formato === "grupos-mata-mata" && divisao.playoffVagas
            ? [
                {
                  id: "playoff-vagas",
                  nome: "Playoffs de acesso",
                  tipo: "playoff" as const,
                  sequencia: 3,
                  partidasPorConfronto: 2 as const,
                  mandoInvertido: false,
                  quantidadeParticipantes: divisao.playoffVagas * 2,
                  pontosVitoria: 3,
                  pontosEmpate: 1,
                  pontosDerrota: 0,
                },
              ]
            : []),
          // Playoffs (8.4-2): etapa eliminatória declarada após a fase regular.
          // Uniforme pela etapa (8.4-5): jogo único ou ida e volta em TODAS as
          // fases, conforme o molde.
          ...(divisao.formato === "playoffs"
            ? [
                {
                  id: "playoffs",
                  nome: "Playoffs",
                  tipo: "playoff" as const,
                  sequencia: 2,
                  partidasPorConfronto: (divisao.playoffsIdaVolta ? 2 : 1) as 1 | 2,
                  mandoInvertido: false,
                  quantidadeParticipantes: divisao.classificadosPlayoffs ?? 0,
                  ...(divisao.playoffsDiretos !== undefined
                    ? { diretos: divisao.playoffsDiretos }
                    : {}),
                  pontosVitoria: 3,
                  pontosEmpate: 1,
                  pontosDerrota: 0,
                },
              ]
            : []),
        ],
      })),
      // Copa nacional declarada (9.5): entra depois das ligas, com todos os
      // clubes do país; o motor aplica a entrada tardia da 1ª divisão.
      ...(molde.copaNacional
        ? [
            {
              nome: molde.copaNacional.nome,
              tipo: "COPA" as const,
              nivel: null,
              id: `${molde.id}-copa`,
              formatoId: "copa-nacional",
              paisId: molde.pais?.id ?? null,
              confederacaoId: molde.confederacao?.id ?? null,
              etapas: [
                {
                  id: "mata-mata",
                  nome: "Mata-mata",
                  tipo: "mata-mata" as const,
                  sequencia: 1,
                  partidasPorConfronto: 1 as const,
                  mandoInvertido: false,
                  quantidadeParticipantes: molde.divisoes.reduce(
                    (soma, divisao) => soma + divisao.clubes,
                    0,
                  ),
                  pontosVitoria: 3,
                  pontosEmpate: 1,
                  pontosDerrota: 0,
                },
              ],
            },
          ]
        : []),
    ],
    clubes,
  };
}
