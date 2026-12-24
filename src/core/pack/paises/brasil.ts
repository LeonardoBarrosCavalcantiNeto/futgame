import type { DadosClube } from "../gerar-pack";
import type { MoldePais } from "../molde-competicao";

/**
 * Molde Brasil (clubes reais; A/B/C conferidas em 15/12/2026, D da edição
 * 2026 divulgada pela CBF — ver Documentação/serie-d-piloto-8.8.md):
 * Série A e B em turno e returno (20 clubes, 4 sobem/4 descem; na B real,
 * 2 acessos diretos + 2 por playoff — o molde conta as 4 vagas).
 * Série C NO MODELO 2028 anunciado pela CBF: 28 clubes em 2 grupos de 14 em
 * ida e volta (26 rodadas), 4 sobem e 6 descem — a segunda fase (2 grupos
 * de 4, modelo atual) entra como fatia seguinte da 8.8; os 8 clubes além dos
 * 20 da C de 2026 são provisórios (participantes da D de 2025 fora da D de
 * 2026), pois a composição de 2028 depende dos acessos de 2026/27.
 * Série D no formato definitivo de 2026: 96 clubes em 16 grupos de 6 (turno
 * e returno), 4 por grupo ao mata-mata de 64 em ida e volta; 6 acessos
 * (semifinais + playoff de vagas dos perdedores das quartas — fatia
 * seguinte da 8.8; por ora a virada usa a classificação global dos grupos).
 * Cores/siglas dos clubes da D são aproximadas dos escudos tradicionais.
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
  // Extras provisórios da C de 28 (participantes da D de 2025 fora da D de
  // 2026): a composição real de 2028 depende dos acessos de 2026/27.
  ["Boavista-RJ", "BOV", "#007a3d", "#ffffff"],
  ["Barcelona de Ilhéus", "BCI", "#ffd200", "#111111"],
  ["Goianésia", "GOA", "#0057a8", "#ffffff"],
  ["Goiânia", "GYN", "#00693c", "#ffd200"],
  ["Itabirito", "ITA", "#d00000", "#ffffff"],
  ["Jequié", "JEQ", "#ffd200", "#0057a8"],
  ["Monte Azul", "MAZ", "#0057a8", "#ffffff"],
  ["Penedense", "PEN", "#d00000", "#ffffff"],
];

const SERIE_D: readonly DadosClube[] = [
  // Grupo A1
  ["Nacional-AM", "NAC", "#005aaa", "#ffffff"],
  ["Manaus-AM", "MAN", "#00693c", "#ffffff"],
  ["Manauara-AM", "MNR", "#111111", "#ffffff"],
  ["GAS-RR", "GAS", "#e30613", "#ffffff"],
  ["Monte Roraima-RR", "MOR", "#0057a8", "#ffd200"],
  ["São Raimundo-RR", "SRM", "#00693c", "#ffd200"],
  // Grupo A2
  ["Independência-AC", "IND", "#007a3d", "#ffffff"],
  ["Galvez-AC", "GAL", "#d00000", "#ffffff"],
  ["Humaitá-AC", "HUM", "#e30613", "#111111"],
  ["Porto Velho-RO", "POV", "#ffd200", "#0057a8"],
  ["Guaporé-RO", "GUA", "#007a3d", "#ffd200"],
  ["Araguaína-TO", "ARA", "#0057a8", "#ffffff"],
  // Grupo A3
  ["Gama-DF", "GAM", "#00693c", "#ffffff"],
  ["Brasiliense-DF", "BRA", "#ffd200", "#00693c"],
  ["Luverdense-MT", "LUV", "#00693c", "#ffffff"],
  ["Primavera-MT", "PRI", "#e30613", "#ffffff"],
  ["Inhumas-GO", "INH", "#0057a8", "#ffffff"],
  ["Aparecidense-GO", "APA", "#0057a8", "#ffffff"],
  // Grupo A4
  ["Capital-DF", "CDF", "#0057a8", "#e30613"],
  ["Ceilândia-DF", "CEI", "#111111", "#ffffff"],
  ["Mixto-MT", "MIX", "#e30613", "#111111"],
  ["Operário-MT", "OMT", "#00693c", "#ffffff"],
  ["União-MT", "UNI", "#0057a8", "#ffd200"],
  ["Goiatuba-GO", "GOB", "#005b96", "#ffffff"],
  // Grupo A5
  ["Trem-AP", "TRE", "#111111", "#e30613"],
  ["Oratório-AP", "ORA", "#00693c", "#ffd200"],
  ["Tuna Luso-PA", "TUN", "#00693c", "#e30613"],
  ["Águia de Marabá-PA", "AGM", "#0057a8", "#ffd200"],
  ["Tocantinópolis-TO", "TOC", "#0057a8", "#ffffff"],
  ["Imperatriz-MA", "IMP", "#00693c", "#e30613"],
  // Grupo A6
  ["Sampaio Corrêa-MA", "SAM", "#ffd200", "#00693c"],
  ["Moto Club-MA", "MOT", "#e30613", "#111111"],
  ["IAPE-MA", "IAP", "#111111", "#ffffff"],
  ["Maracanã-CE", "MCE", "#0057a8", "#ffffff"],
  ["Iguatu-CE", "IGU", "#0057a8", "#e30613"],
  ["Parnahyba-PI", "PAR", "#0057a8", "#ffffff"],
  // Grupo A7
  ["Ferroviário-CE", "FEC", "#e30613", "#111111"],
  ["Tirol-CE", "TIR", "#0057a8", "#ffffff"],
  ["Atlético-CE", "ATL", "#111111", "#ffffff"],
  ["Altos-PI", "ALT", "#00693c", "#ffd200"],
  ["Piauí-PI", "PIA", "#00693c", "#ffd200"],
  ["Fluminense-PI", "FLP", "#7a1f2b", "#00693c"],
  // Grupo A8
  ["ABC-RN", "ABC", "#111111", "#ffffff"],
  ["América-RN", "AMN", "#e30613", "#ffffff"],
  ["Laguna-RN", "LAG", "#0057a8", "#ffffff"],
  ["Sousa-PB", "SOU", "#00693c", "#ffd200"],
  ["Maguary-PE", "MAG", "#0057a8", "#ffd200"],
  ["Central-PE", "CEN", "#111111", "#ffffff"],
  // Grupo A9
  ["Retrô-PE", "RET", "#0057a8", "#ffffff"],
  ["Decisão-PE", "DEC", "#7a1f2b", "#ffffff"],
  ["Serra Branca-PB", "SEB", "#ffd200", "#00693c"],
  ["Treze-PB", "TRZ", "#111111", "#ffffff"],
  ["Lagarto-SE", "LGT", "#e30613", "#ffffff"],
  ["Sergipe-SE", "SER", "#7a1f2b", "#ffffff"],
  // Grupo A10
  ["ASA-AL", "ASA", "#111111", "#ffffff"],
  ["CSA", "CSA", "#0057a8", "#ffffff"],
  ["CSE-AL", "CSE", "#00693c", "#ffd200"],
  ["Jacuipense-BA", "JAC", "#0057a8", "#ffd200"],
  ["Atlético-BA", "ATB", "#e30613", "#111111"],
  ["Juazeirense-BA", "JUA", "#d00000", "#111111"],
  // Grupo A11
  ["Uberlândia-MG", "UBE", "#00693c", "#ffffff"],
  ["Betim-MG", "BET", "#00693c", "#111111"],
  ["CRAC-GO", "CRA", "#005b96", "#e30613"],
  ["ABECAT-GO", "ABE", "#111111", "#e30613"],
  ["Operário-MS", "OMS", "#111111", "#ffffff"],
  ["Ivinhema-MS", "IVI", "#0057a8", "#ffffff"],
  // Grupo A12
  ["Porto-BA", "PBA", "#d00000", "#ffffff"],
  ["Rio Branco-ES", "RBE", "#111111", "#e30613"],
  ["Vitória-ES", "VES", "#111111", "#ffffff"],
  ["Real Noroeste-ES", "RNO", "#e30613", "#111111"],
  ["Tombense-MG", "TOM", "#e30613", "#ffffff"],
  ["Democrata GV-MG", "DEM", "#e30613", "#ffffff"],
  // Grupo A13
  ["Madureira-RJ", "MAD", "#00693c", "#ffd200"],
  ["Portuguesa-RJ", "POR", "#00693c", "#e30613"],
  ["América-RJ", "AMR", "#e30613", "#ffffff"],
  ["Portuguesa-SP", "LUSA", "#e30613", "#00693c"],
  ["Água Santa-SP", "AGU", "#0057a8", "#ffffff"],
  ["Pouso Alegre-MG", "POA", "#d00000", "#111111"],
  // Grupo A14
  ["Nova Iguaçu-RJ", "NIG", "#ff7a00", "#111111"],
  ["Sampaio Corrêa-RJ", "SCR", "#00693c", "#ffd200"],
  ["Maricá-RJ", "MRC", "#0057a8", "#e30613"],
  ["XV de Piracicaba-SP", "XVP", "#111111", "#ffffff"],
  ["Noroeste-SP", "NOR", "#d00000", "#ffffff"],
  ["Velo Clube-SP", "VEL", "#00693c", "#e30613"],
  // Grupo A15
  ["Cianorte-PR", "CIA", "#0057a8", "#ffffff"],
  ["FC Cascavel-PR", "CAS", "#ffd200", "#0057b8"],
  ["Santa Catarina-SC", "STC", "#d00000", "#111111"],
  ["Joinville-SC", "JOI", "#d00000", "#111111"],
  ["Guarany de Bagé-RS", "GBA", "#ffd200", "#111111"],
  ["São Luiz-RS", "SLU", "#d00000", "#111111"],
  // Grupo A16
  ["Blumenau-SC", "BLU", "#d00000", "#111111"],
  ["Marcílio Dias-SC", "MDI", "#0057a8", "#e30613"],
  ["São Joseense-PR", "SJO", "#0057a8", "#ffd200"],
  ["Azuriz-PR", "AZU", "#0057a8", "#ffffff"],
  ["São José-RS", "SJE", "#0057a8", "#ffffff"],
  ["Brasil-RS", "BPE", "#d00000", "#111111"],
];

export const MOLDE_BRASIL: MoldePais = {
  id: "brasil",
  nomeDoPack: "Brasileirão Real (A/B/C/D)",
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
      clubes: 28,
      formato: "grupos-duas-fases",
      grupos: 2,
      classificadosPorGrupo: 4,
      reputacaoTopo: 74,
      reputacaoBase: 54,
      sobem: 4,
      descem: 6,
    },
    {
      nome: "Série D",
      clubes: 96,
      formato: "grupos-mata-mata",
      grupos: 16,
      classificadosPorGrupo: 4,
      mataMataIdaVolta: true,
      playoffVagas: 2,
      reputacaoTopo: 62,
      reputacaoBase: 44,
      sobem: 6,
      descem: 0,
    },
  ],
  clubesPorDivisao: [SERIE_A, SERIE_B, SERIE_C, SERIE_D],
  // Copa do Brasil declarada no pack (9.5): 164 clubes, divisões inferiores
  // nas preliminares e a Série A só na chave de 32 (entrada tardia).
  copaNacional: { nome: "Copa do Brasil" },
};
