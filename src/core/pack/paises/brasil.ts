import type { DadosClube } from "../gerar-pack";
import type { MoldePais } from "../molde-competicao";

/**
 * Molde Brasil (clubes reais, composições das séries de 2026 conferidas em
 * 15/12/2026): Série A e B em turno e returno (20 clubes, 4 sobem/4 descem;
 * na B real, 2 acessos diretos + 2 por playoff — o molde conta as 4 vagas).
 * A Série C real é turno único (19 rodadas) com segunda fase em 2 grupos —
 * o molde registra o turno único; o motor de calendário específico vem no
 * passo de formatos especiais. A Série D (96 clubes em 16 grupos) entra no
 * subpasso 3b2 com a relação completa da CBF.
 */

const SERIE_A: readonly DadosClube[] = [
  ["Athletico Paranaense", "CAP", "#c8102e", "#111111"],
  ["Atlético Mineiro", "CAM", "#111111", "#ffffff"],
  ["Bahia", "BAH", "#005aaa", "#e30613"],
  ["Botafogo", "BOT", "#111111", "#ffffff"],
  ["Chapecoense", "CHA", "#00693c", "#ffffff"],
  ["Corinthians", "COR", "#ffffff", "#111111"],
  ["Coritiba", "CFC", "#007a3d", "#ffffff"],
  ["Cruzeiro", "CRU", "#0057b8", "#ffffff"],
  ["Flamengo", "FLA", "#e30613", "#111111"],
  ["Fluminense", "FLU", "#7a1f2b", "#007a3d"],
  ["Grêmio", "GRE", "#0090d4", "#111111"],
  ["Internacional", "INT", "#d00000", "#ffffff"],
  ["Mirassol", "MIR", "#ffd200", "#00693c"],
  ["Palmeiras", "PAL", "#006631", "#ffffff"],
  ["Red Bull Bragantino", "RBB", "#da291c", "#ffffff"],
  ["Remo", "REM", "#0057a8", "#ffffff"],
  ["Santos", "SAN", "#ffffff", "#111111"],
  ["São Paulo", "SAO", "#ffffff", "#111111"],
  ["Vasco da Gama", "VAS", "#111111", "#ffffff"],
  ["Vitória", "VIT", "#e30613", "#111111"],
];

const SERIE_B: readonly DadosClube[] = [
  ["América Mineiro", "AME", "#00693c", "#ffffff"],
  ["Athletic", "ATH", "#111111", "#ffffff"],
  ["Atlético Goianiense", "ACG", "#d00000", "#111111"],
  ["Avaí", "AVA", "#0057a8", "#ffffff"],
  ["Botafogo-SP", "BSP", "#111111", "#ffffff"],
  ["Ceará", "CEA", "#111111", "#ffffff"],
  ["CRB", "CRB", "#d00000", "#ffffff"],
  ["Criciúma", "CRI", "#ffd200", "#111111"],
  ["Cuiabá", "CUI", "#00693c", "#ffd200"],
  ["Fortaleza", "FOR", "#005b96", "#e30613"],
  ["Goiás", "GOI", "#007a3d", "#ffffff"],
  ["Juventude", "JUV", "#007a3d", "#ffffff"],
  ["Londrina", "LEC", "#0057a8", "#ffffff"],
  ["Náutico", "NAU", "#d00000", "#ffffff"],
  ["Novorizontino", "NOV", "#ffd200", "#111111"],
  ["Operário-PR", "OPE", "#111111", "#ffffff"],
  ["Ponte Preta", "PON", "#111111", "#ffffff"],
  ["São Bernardo", "SBE", "#ffd200", "#111111"],
  ["Sport", "SPT", "#e30613", "#111111"],
  ["Vila Nova", "VIL", "#d00000", "#ffffff"],
];

const SERIE_C: readonly DadosClube[] = [
  ["Amazonas", "AMA", "#ffd200", "#00693c"],
  ["Anápolis", "ANA", "#d00000", "#ffffff"],
  ["Barra-SC", "BAR", "#0057a8", "#ffd200"],
  ["Botafogo-PB", "BTP", "#111111", "#ffffff"],
  ["Brusque", "BRU", "#ffd200", "#111111"],
  ["Caxias", "CAX", "#7a1f2b", "#ffffff"],
  ["Confiança", "CON", "#0057a8", "#ffffff"],
  ["Ferroviária", "FER", "#7a1f2b", "#ffffff"],
  ["Figueirense", "FIG", "#111111", "#ffffff"],
  ["Floresta", "FLO", "#00693c", "#ffd200"],
  ["Guarani", "GUA", "#007a3d", "#ffffff"],
  ["Inter de Limeira", "ILM", "#111111", "#ffd200"],
  ["Itabaiana", "ITA", "#0057a8", "#ffd200"],
  ["Ituano", "ITU", "#d00000", "#ffffff"],
  ["Maranhão", "MAC", "#c8102e", "#ffffff"],
  ["Maringá", "MGA", "#00693c", "#ffd200"],
  ["Paysandu", "PAY", "#0057a8", "#ffffff"],
  ["Santa Cruz", "STA", "#e30613", "#111111"],
  ["Volta Redonda", "VOL", "#ffd200", "#111111"],
  ["Ypiranga de Erechim", "YPI", "#ffd200", "#00693c"],
];

export const MOLDE_BRASIL: MoldePais = {
  id: "brasil",
  nomeDoPack: "Brasileirão Real (A/B/C)",
  pais: { id: "brasil", nome: "Brasil" },
  confederacao: { id: "conmebol", nome: "CONMEBOL" },
  divisoes: [
    {
      nome: "Série A",
      clubes: 20,
      formato: "turno-returno",
      reputacaoTopo: 93,
      reputacaoBase: 78,
      sobem: 0,
      descem: 4,
    },
    {
      nome: "Série B",
      clubes: 20,
      formato: "turno-returno",
      reputacaoTopo: 84,
      reputacaoBase: 68,
      sobem: 4,
      descem: 4,
    },
    {
      nome: "Série C",
      clubes: 20,
      formato: "turno-unico",
      reputacaoTopo: 74,
      reputacaoBase: 58,
      sobem: 4,
      descem: 0,
    },
  ],
  clubesPorDivisao: [SERIE_A, SERIE_B, SERIE_C],
};
