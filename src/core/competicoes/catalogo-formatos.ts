/**
 * Catálogo de formatos de competição (Marco 7, task 7.2).
 *
 * Fonte: `Documentação/catalogo_formatos_ligas_copas_futebol.md` — 15 formatos
 * de liga (§2), 18 de copa (§3), 10 híbridos (§4), 9 de playoffs/repescagens
 * (§5) e 12 especiais (§6), convertidos sem eliminar nenhum: formatos que se
 * parecem ficam como entradas distintas com suas diferenças preservadas, e
 * cada entrada declara de quais **mecanismos** reutilizáveis ela se compõe
 * (ids da tabela §11.6 do documento, mais `ladder`/`challenge_system` do §6).
 * `status` é o estado real no jogo hoje: só o turno e returno roda de ponta
 * a ponta; o resto é molde/validação até os motores da task 7.3.
 */

export type MecanismoId =
  | "round_robin"
  | "group_stage"
  | "split_league"
  | "conference_league"
  | "league_phase"
  | "swiss_system"
  | "knockout"
  | "two_legged_knockout"
  | "double_elimination"
  | "playoff"
  | "play_in"
  | "promotion_playoff"
  | "relegation_playoff"
  | "final_four"
  | "multi_stage"
  | "series"
  | "ladder"
  | "challenge_system";

export type CategoriaFormato = "liga" | "copa" | "hibrido" | "playoff" | "especial";

export type StatusFormato = "implementado" | "parcial" | "pendente";

export interface FormatoCatalogado {
  /** Id estável único (seção do documento entre parênteses no nome). */
  id: string;
  nome: string;
  categoria: CategoriaFormato;
  /** Mecanismos que compõem o formato (combinações declaradas, não escondidas). */
  mecanismos: readonly MecanismoId[];
  /** Chaves de parâmetros obrigatórios numa configuração deste formato. */
  parametros: readonly string[];
  status: StatusFormato;
  /** Obrigatória quando o status não é "implementado". */
  justificativaStatus?: string;
}

const P = { participantes: "participantes" } as const;

function formato(
  id: string,
  nome: string,
  categoria: CategoriaFormato,
  mecanismos: readonly MecanismoId[],
  parametros: readonly string[],
  status: StatusFormato,
  justificativaStatus?: string,
): FormatoCatalogado {
  return { id, nome, categoria, mecanismos, parametros, status, justificativaStatus };
}

const MOTOR_73 = "Motor do mecanismo na task 7.3 (ainda não implementado).";
const MOTOR_GRUPOS =
  "Sorteio, rodadas e classificação por grupos prontos em core (grupos.ts); grupos de LIGA e grupos+mata-mata em jogo único abrem na abertura por formato (8.4), mas os formatos de copa com grupos e ida/volta na fase seguinte ainda não estão ligados.";
const MOTOR_PLAYOFFS =
  "Play-in, chave de playoffs e playoff de vagas prontos em core (playoffs.ts); a liga única + playoffs em jogo único ou ida e volta abre e gera a chave progressivamente, com play-in opcional em jogo único antes da chave (8.4-2/8.4-5/8.4-7), mas os demais formatos de playoff/híbridos ainda não estão ligados.";
const MOTOR_SUICO =
  "Pareamento suíço por rodada e classificação comum prontos em core (suico.ts); o suíço de LIGA abre com geração progressiva por resultados (8.4-4) e a copa suíça abre pelo serviço explícito jogando pelo avanço (8.4-6), mas a abertura por pack (inscrição de participantes) ainda não está ligada.";
const MOTOR_FASE_DE_LIGA =
  "Tabela comum com calendário parcial de adversários (league_phase): a fase de liga de copa abre pelo serviço explícito com as rodadas sorteadas na abertura e joga pelo avanço (8.4-6), mas a abertura por pack (inscrição de participantes) ainda não está ligada.";
const MOTOR_ESPECIAIS =
  "Mecanismo pronto em core (especiais.ts), fiel ao §6/§5.9 do catálogo; integração às etapas/serviços na 7.8.";
const MOTOR_76 = "Motor genérico de copas na task 7.6 (ainda não implementado).";

export const CATALOGO_DE_FORMATOS: readonly FormatoCatalogado[] = [
  // §2 — Formatos de liga (15)
  formato(
    "liga-turno-unico",
    "Pontos corridos — turno único (§2.1)",
    "liga",
    ["round_robin"],
    [P.participantes, "turnos"],
    "parcial",
    "O gerador de rodadas já suporta turno único e ímpares (gerarRodadas); falta ligar o formato da competição ao calendário na integração (7.8) — hoje a temporada carrega como turno e returno.",
  ),
  formato(
    "liga-turno-returno",
    "Pontos corridos — turno e returno (§2.2)",
    "liga",
    ["round_robin"],
    [P.participantes, "turnos"],
    "implementado",
  ),
  formato(
    "liga-multi-turnos",
    "Pontos corridos — múltiplos turnos (§2.3)",
    "liga",
    ["round_robin"],
    [P.participantes, "turnos"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-turno-unico-grupos",
    "Turno único com divisão por grupos (§2.4)",
    "liga",
    ["group_stage"],
    [P.participantes, "grupos", "turnos"],
    "implementado",
  ),
  formato(
    "liga-grupos-turno-returno",
    "Liga de grupos com turno e returno (§2.5)",
    "liga",
    ["group_stage"],
    [P.participantes, "grupos", "turnos"],
    "implementado",
  ),
  formato(
    "liga-fase-regular-final",
    "Fase regular seguida de fase final (§2.6)",
    "liga",
    ["round_robin", "knockout"],
    [P.participantes, "classificados"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-fases-pontuacao-acumulada",
    "Fases com pontuação acumulada (§2.7)",
    "liga",
    ["multi_stage", "round_robin"],
    [P.participantes, "etapas", "pontuacaoCarregada"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-fases-pontuacao-zerada",
    "Fases com pontuação zerada (§2.8)",
    "liga",
    ["multi_stage", "round_robin"],
    [P.participantes, "etapas"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-split",
    "Liga dividida em grupos após fase regular — split (§2.9)",
    "liga",
    ["split_league", "round_robin"],
    [P.participantes, "gruposFinais"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-conferencias",
    "Liga com conferências (§2.10)",
    "liga",
    ["conference_league"],
    [P.participantes, "conferencias"],
    "parcial",
    MOTOR_GRUPOS,
  ),
  formato(
    "liga-divisoes-hierarquicas",
    "Liga com divisões/grupos hierárquicos (§2.11)",
    "liga",
    ["multi_stage"],
    [P.participantes, "divisoes"],
    "pendente",
    "Hierarquia de divisões com acesso/rebaixamento é a cadeia de ligas (7.1/7.5); grupos hierárquicos internos dependem do motor da 7.3.",
  ),
  formato(
    "liga-grupos-regionais",
    "Liga com grupos regionais (§2.12)",
    "liga",
    ["group_stage"],
    [P.participantes, "grupos"],
    "parcial",
    MOTOR_GRUPOS,
  ),
  formato(
    "liga-calendario-assimetrico",
    "Liga com calendário assimétrico (§2.13)",
    "liga",
    ["round_robin"],
    [P.participantes, "turnos", "emparelhamento"],
    "pendente",
    "Exige gerador de confrontos não espelhado entre turnos (7.3).",
  ),
  formato(
    "liga-jogos-adicionais",
    "Liga com jogos/rodadas adicionais (§2.14)",
    "liga",
    ["round_robin"],
    [P.participantes, "rodadasAdicionais"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-final-decisoria",
    "Liga com título decidido por final (§2.15)",
    "liga",
    ["round_robin", "knockout"],
    [P.participantes, "classificados"],
    "pendente",
    MOTOR_73,
  ),

  // §3 — Formatos de copa (18)
  formato(
    "copa-mata-mata-simples",
    "Mata-mata — eliminação simples (§3.1)",
    "copa",
    ["knockout"],
    [P.participantes],
    "parcial",
    "Chaveamento genérico pronto em core (eliminatorias.ts: semeadura, byes, jogo único/ida-volta); a Copa atual segue no modelo simplificado até a 7.6.",
  ),
  formato(
    "copa-jogo-unico",
    "Mata-mata em partida única (§3.2)",
    "copa",
    ["knockout"],
    [P.participantes, "partidasPorConfronto"],
    "parcial",
    "Chaveamento genérico pronto em core (eliminatorias.ts); falta a integração da 7.6/7.8 (a Copa atual já usa jogo único na 1ª fase/final).",
  ),
  formato(
    "copa-ida-volta",
    "Mata-mata em ida e volta (§3.3)",
    "copa",
    ["two_legged_knockout"],
    [P.participantes, "partidasPorConfronto"],
    "parcial",
    "Chaveamento genérico pronto em core (eliminatorias.ts reaproveitando agregado/pênaltis de mata-mata.ts); integração na 7.6/7.8.",
  ),
  formato(
    "copa-jogo-desempate",
    "Mata-mata com jogo de desempate (§3.4)",
    "copa",
    ["knockout"],
    [P.participantes, "desempate"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-final-neutro",
    "Copa com final em campo neutro (§3.5)",
    "copa",
    ["knockout"],
    [P.participantes, "campoNeutro"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-chave-fixa",
    "Copa com chaveamento fixo (§3.6)",
    "copa",
    ["knockout"],
    [P.participantes, "chaveamento"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-sorteio-por-fase",
    "Copa com sorteio a cada fase (§3.7)",
    "copa",
    ["knockout"],
    [P.participantes, "sorteioPorFase"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-entrada-escalonada",
    "Copa com entrada escalonada (§3.8)",
    "copa",
    ["multi_stage", "knockout"],
    [P.participantes, "fasesEntrada"],
    "parcial",
    "A Copa atual escalona a Série A nas oitavas (30 clubes — matemática errada registrada, corrigida na 7.6).",
  ),
  formato(
    "copa-preliminares",
    "Copa com preliminares e chave principal (§3.9)",
    "copa",
    ["multi_stage", "knockout"],
    [P.participantes, "fasesPreliminares"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-grupos-mata-mata",
    "Copa com grupos e mata-mata (§3.10)",
    "copa",
    ["group_stage", "knockout"],
    [P.participantes, "grupos", "classificadosPorGrupo"],
    "parcial",
    MOTOR_GRUPOS,
  ),
  formato(
    "copa-somente-grupos",
    "Copa em grupos sem fase eliminatória (§3.11)",
    "copa",
    ["group_stage"],
    [P.participantes, "grupos"],
    "parcial",
    MOTOR_GRUPOS,
  ),
  formato(
    "copa-fase-de-liga",
    "Copa com fase de liga única (§3.12)",
    "copa",
    ["league_phase"],
    [P.participantes, "rodadasFaseLiga"],
    "parcial",
    MOTOR_FASE_DE_LIGA,
  ),
  formato(
    "copa-suico",
    "Copa em sistema suíço (§3.13)",
    "copa",
    ["swiss_system"],
    [P.participantes, "rodadas"],
    "parcial",
    MOTOR_SUICO,
  ),
  formato(
    "copa-grupos-classificacao-geral",
    "Grupos com classificação geral (§3.14)",
    "copa",
    ["group_stage", "league_phase"],
    [P.participantes, "grupos", "melhoresTerceiros"],
    "parcial",
    MOTOR_GRUPOS,
  ),
  formato(
    "copa-repescagem",
    "Copa com repescagem (§3.15)",
    "copa",
    ["knockout", "play_in"],
    [P.participantes, "repescagem"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-dupla-eliminacao",
    "Chave de vencedores e perdedores (§3.16)",
    "copa",
    ["double_elimination"],
    [P.participantes],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-disputa-colocacao",
    "Copa com disputa de colocação (§3.17)",
    "copa",
    ["knockout"],
    [P.participantes, "posicoesDisputadas"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "copa-final-unica-apos-fases",
    "Final em jogo único após fases anteriores (§3.18)",
    "copa",
    ["multi_stage", "knockout"],
    [P.participantes, "finalUnica"],
    "parcial",
    "A Copa atual termina em final única, dentro do modelo simplificado adiado.",
  ),

  // §4 — Formatos mistos e híbridos (10)
  formato(
    "hibrido-grupos-mata-mata",
    "Grupos + mata-mata (§4.1)",
    "hibrido",
    ["group_stage", "knockout"],
    [P.participantes, "grupos", "classificadosPorGrupo"],
    "implementado",
  ),
  formato(
    "hibrido-liga-playoffs",
    "Liga única + playoffs (§4.2)",
    "hibrido",
    ["round_robin", "playoff"],
    [P.participantes, "classificadosPlayoffs"],
    "implementado",
  ),
  formato(
    "hibrido-conferencias-playoffs-final",
    "Conferências + playoffs + final (§4.3)",
    "hibrido",
    ["conference_league", "playoff"],
    [P.participantes, "conferencias", "classificadosPlayoffs"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "hibrido-liga-grupos-finais",
    "Liga + grupos finais (§4.4)",
    "hibrido",
    ["round_robin", "group_stage"],
    [P.participantes, "gruposFinais"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "hibrido-grupos-liga-final",
    "Grupos + liga final (§4.5)",
    "hibrido",
    ["group_stage", "round_robin"],
    [P.participantes, "grupos", "classificados"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "hibrido-fase-liga-playoffs",
    "Fase de liga + playoffs eliminatórios (§4.6)",
    "hibrido",
    ["league_phase", "playoff"],
    [P.participantes, "rodadasFaseLiga", "classificadosPlayoffs"],
    "parcial",
    MOTOR_PLAYOFFS,
  ),
  formato(
    "hibrido-apertura-clausura",
    "Apertura + Clausura + final (§4.7)",
    "hibrido",
    ["multi_stage", "knockout"],
    [P.participantes, "etapas"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "hibrido-liga-copa-interna",
    "Liga + copa interna classificatória (§4.8)",
    "hibrido",
    ["round_robin", "knockout"],
    [P.participantes],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "hibrido-regional-nacional",
    "Fases regionais + fase nacional (§4.9)",
    "hibrido",
    ["group_stage", "knockout"],
    [P.participantes, "regioes"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "hibrido-classificatoria-grupos-mata",
    "Classificatória + grupos + mata-mata (§4.10)",
    "hibrido",
    ["multi_stage", "group_stage", "knockout"],
    [P.participantes, "grupos"],
    "pendente",
    MOTOR_76,
  ),

  // §5 — Playoffs, repescagens e fases complementares (9)
  formato(
    "playoff-promocao",
    "Playoff de promoção (§5.1)",
    "playoff",
    ["promotion_playoff"],
    [P.participantes, "vagasConcedidas"],
    "parcial",
    MOTOR_PLAYOFFS,
  ),
  formato(
    "playoff-rebaixamento",
    "Playoff de rebaixamento/permanência (§5.2)",
    "playoff",
    ["relegation_playoff"],
    [P.participantes, "vagasConcedidas"],
    "parcial",
    MOTOR_PLAYOFFS,
  ),
  formato(
    "playoff-acesso-continental",
    "Playoff de acesso continental (§5.3)",
    "playoff",
    ["playoff"],
    [P.participantes, "vagasConcedidas"],
    "parcial",
    MOTOR_PLAYOFFS,
  ),
  formato(
    "play-in",
    "Play-in (§5.4)",
    "playoff",
    ["play_in"],
    [P.participantes, "classificadosPlayoffs"],
    "parcial",
    MOTOR_PLAYOFFS,
  ),
  formato(
    "repescagem-entre-grupos",
    "Repescagem entre grupos (§5.5)",
    "playoff",
    ["play_in", "knockout"],
    [P.participantes, "grupos", "melhoresTerceiros"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "final-entre-campeoes",
    "Final entre campeões de fase (§5.6)",
    "playoff",
    ["multi_stage", "knockout"],
    [P.participantes, "etapas"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "supercopa",
    "Supercopa (§5.7)",
    "playoff",
    ["knockout"],
    [P.participantes, "partidasPorConfronto"],
    "pendente",
    MOTOR_76,
  ),
  formato(
    "final-four",
    "Final Four (§5.8)",
    "playoff",
    ["final_four"],
    [P.participantes],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "final-em-serie",
    "Final em série de partidas (§5.9)",
    "playoff",
    ["series"],
    [P.participantes, "partidasPorConfronto"],
    "parcial",
    MOTOR_ESPECIAIS,
  ),

  // §6 — Formatos especiais e menos comuns (12)
  formato(
    "sistema-suico",
    "Sistema suíço (§6.1)",
    "especial",
    ["swiss_system"],
    [P.participantes, "rodadas"],
    "implementado",
  ),
  formato(
    "sistema-escada",
    "Sistema de escada — ladder (§6.2)",
    "especial",
    ["ladder"],
    [P.participantes],
    "parcial",
    MOTOR_ESPECIAIS,
  ),
  formato(
    "sistema-desafio",
    "Sistema de desafio — challenge (§6.3)",
    "especial",
    ["challenge_system"],
    [P.participantes],
    "parcial",
    MOTOR_ESPECIAIS,
  ),
  formato(
    "liga-final-melhores",
    "Pontos corridos com final entre os melhores (§6.4)",
    "especial",
    ["round_robin", "knockout"],
    [P.participantes, "classificados"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-bonus-pontuacao",
    "Liga com bônus de pontuação (§6.5)",
    "especial",
    ["round_robin"],
    [P.participantes, "bonus"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-pontos-parciais",
    "Pontos carregados parcialmente entre fases (§6.6)",
    "especial",
    ["multi_stage", "round_robin"],
    [P.participantes, "etapas", "percentualCarregado"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "liga-tabela-agregada",
    "Tabela agregada de fases/temporadas (§6.7)",
    "especial",
    ["multi_stage", "round_robin"],
    [P.participantes, "etapas"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "grupos-tamanhos-diferentes",
    "Grupos de tamanhos diferentes (§6.8)",
    "especial",
    ["group_stage"],
    [P.participantes, "grupos"],
    "parcial",
    MOTOR_GRUPOS,
  ),
  formato(
    "classificacao-ranking",
    "Classificação por ranking (§6.9)",
    "especial",
    ["league_phase"],
    [P.participantes, "rodadasFaseLiga"],
    "parcial",
    MOTOR_SUICO,
  ),
  formato(
    "classificacao-desempenho-combinado",
    "Desempenho combinado entre fases (§6.10)",
    "especial",
    ["multi_stage"],
    [P.participantes, "etapas", "pesos"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "pontos-por-confronto",
    "Ida e volta com pontos por confronto (§6.11)",
    "especial",
    ["round_robin"],
    [P.participantes, "turnos"],
    "pendente",
    MOTOR_73,
  ),
  formato(
    "vantagem-esportiva",
    "Vantagem esportiva em mata-mata/playoffs (§6.12)",
    "especial",
    ["knockout", "playoff"],
    [P.participantes, "vantagem"],
    "parcial",
    MOTOR_ESPECIAIS,
  ),
];

const MECANISMOS_CONHECIDOS = new Set<string>([
  "round_robin",
  "group_stage",
  "split_league",
  "conference_league",
  "league_phase",
  "swiss_system",
  "knockout",
  "two_legged_knockout",
  "double_elimination",
  "playoff",
  "play_in",
  "promotion_playoff",
  "relegation_playoff",
  "final_four",
  "multi_stage",
  "series",
  "ladder",
  "challenge_system",
]);

/** Valida o catálogo inteiro: nenhum formato some, repete ou compõe mecanismo desconhecido. */
export function validarCatalogoDeFormatos(
  catalogo: readonly FormatoCatalogado[] = CATALOGO_DE_FORMATOS,
): void {
  const ids = new Set<string>();
  for (const formato of catalogo) {
    if (ids.has(formato.id)) throw new Error(`Formato repetido no catálogo: "${formato.id}".`);
    ids.add(formato.id);
    if (formato.mecanismos.length === 0) {
      throw new Error(`O formato "${formato.id}" não declara mecanismos.`);
    }
    for (const mecanismo of formato.mecanismos) {
      if (!MECANISMOS_CONHECIDOS.has(mecanismo)) {
        throw new Error(`O formato "${formato.id}" usa o mecanismo desconhecido "${mecanismo}".`);
      }
    }
    if (formato.status !== "implementado" && !formato.justificativaStatus?.trim()) {
      throw new Error(
        `O formato "${formato.id}" está "${formato.status}" sem justificativa (pendência precisa estar registrada).`,
      );
    }
  }
}

export function formatoPorId(
  catalogo: readonly FormatoCatalogado[],
  id: string,
): FormatoCatalogado {
  const encontrado = catalogo.find((formato) => formato.id === id);
  if (!encontrado) throw new Error(`Formato "${id}" não está no catálogo.`);
  return encontrado;
}

export function formatosPorCategoria(
  catalogo: readonly FormatoCatalogado[],
  categoria: CategoriaFormato,
): FormatoCatalogado[] {
  return catalogo.filter((formato) => formato.categoria === categoria);
}

/**
 * Configuração concreta de um formato: exige todos os parâmetros declarados
 * no catálogo (valores numéricos/booleanos/texto simples por ora).
 */
export function validarParametrosDeFormato(
  formato: FormatoCatalogado,
  parametros: Readonly<Record<string, number | string | boolean>>,
): void {
  for (const chave of formato.parametros) {
    if (!(chave in parametros)) {
      throw new Error(`O formato "${formato.id}" exige o parâmetro "${chave}".`);
    }
  }
}
