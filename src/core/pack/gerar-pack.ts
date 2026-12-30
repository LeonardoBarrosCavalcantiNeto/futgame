import { Aleatorio } from "../aleatorio";
import type { AtributosLinha, Pe, Posicao, PosicaoLinha } from "../modelos/jogador";
import type { Pack } from "./schema-pack";

type ClubeDoPack = Pack["clubes"][number];
type JogadorDoPack = ClubeDoPack["jogadores"][number];

interface AtributosGoleiroDoPack {
  elasticidade: number;
  manejo: number;
  chute: number;
  reflexos: number;
  velocidadeGol: number;
  posicionamento: number;
}

/** [nome, sigla, cor primária, cor secundária] */
export type DadosClube = readonly [string, string, string, string];

const CLUBES_POR_LIGA = 20;
/** Ano da data inicial do jogo (2027-01-01): as idades partem dele. */
const ANO_INICIAL = 2027;

/** Mesma distribuição do pack mínimo: cobre todas as formações com reservas. */
const ELENCO: readonly (readonly [Posicao, number])[] = [
  ["GOL", 2],
  ["ZAG", 4],
  ["LD", 2],
  ["LE", 2],
  ["VOL", 2],
  ["MC", 3],
  ["MEI", 1],
  ["PON", 2],
  ["ATA", 2],
];

const SERIE_A: readonly DadosClube[] = [
  ["Atlético Marajó", "AMJ", "#006b3c", "#ffffff"],
  ["Real Sertão", "RSE", "#b71c1c", "#ffd600"],
  ["Esporte Aurora", "EAU", "#0d47a1", "#ffffff"],
  ["Ferroviário Central", "FEC", "#212121", "#ff6f00"],
  ["Sport Tupã", "STU", "#6a1b9a", "#ffffff"],
  ["Cruzeiro do Planalto", "CPL", "#1565c0", "#e3f2fd"],
  ["Guarani do Sul", "GSU", "#2e7d32", "#ffeb3b"],
  ["Náutico Litoral", "NLI", "#c62828", "#ffffff"],
  ["Operário Vila Nova", "OVN", "#000000", "#ffffff"],
  ["União Mineira", "UMI", "#f9a825", "#212121"],
  ["Juventude Carioca", "JCA", "#00897b", "#ffffff"],
  ["Bandeirantes FC", "BAN", "#e65100", "#000000"],
  ["Independente Serrano", "ISE", "#4e342e", "#ffcc80"],
  ["Comercial do Recôncavo", "CRE", "#283593", "#ffffff"],
  ["Estrela do Norte", "ENO", "#ffd600", "#1a237e"],
  ["Portuguesa Nova", "PNO", "#b71c1c", "#006b3c"],
  ["Trabalhista Esporte Clube", "TEC", "#37474f", "#ffffff"],
  ["Vitória do Cerrado", "VCE", "#d84315", "#212121"],
  ["Marinheiros do Atlântico", "MDA", "#0277bd", "#ffffff"],
  ["Tricolor das Gerais", "TGE", "#1a237e", "#b71c1c"],
];

const SERIE_B: readonly DadosClube[] = [
  ["Atlético Pantanal", "APA", "#1b5e20", "#ffffff"],
  ["Real Agreste", "RAG", "#ad1457", "#ffffff"],
  ["Vitória-Régia", "VRE", "#2e7d32", "#f48fb1"],
  ["Grêmio Barragem", "GBA", "#0277bd", "#000000"],
  ["Racing Caeté", "RCA", "#fdd835", "#000000"],
  ["Boa Esperança", "BEP", "#00695c", "#ffffff"],
  ["São Benedito", "SBE", "#6d4c41", "#ffffff"],
  ["Juazeiro Esporte", "JUA", "#558b2f", "#ffffff"],
  ["Nacional da Serra", "NSE", "#c62828", "#212121"],
  ["Paraguaçu FC", "PAR", "#1e88e5", "#ffffff"],
  ["Tamoios AC", "TAM", "#455a64", "#ffeb3b"],
  ["Mandacaru EC", "MAN", "#ef6c00", "#1b5e20"],
  ["Farroupilha FC", "FAR", "#1b5e20", "#c62828"],
  ["Sertanejo AC", "SAC", "#8d6e63", "#ffffff"],
  ["Alvorada Esporte", "ALV", "#f57f17", "#ffffff"],
  ["Cidade Alta FC", "CAL", "#512da8", "#ffffff"],
  ["Aliança do Vale", "AVA", "#00838f", "#ffffff"],
  ["Industrial Paulista", "IPA", "#263238", "#ff5252"],
  ["Bom Retiro Atlético", "BRA", "#2e7d32", "#ffffff"],
  ["Litorânea SC", "LIT", "#0288d1", "#fff176"],
];

const PRIMEIROS_NOMES = [
  "Lucas",
  "Gabriel",
  "Mateus",
  "Pedro",
  "Rafael",
  "Thiago",
  "Felipe",
  "Bruno",
  "Gustavo",
  "Diego",
  "Vinícius",
  "João",
  "Carlos",
  "Eduardo",
  "Rodrigo",
  "André",
  "Fábio",
  "Marcelo",
  "Renato",
  "Henrique",
  "Caio",
  "Igor",
  "Murilo",
  "Danilo",
  "Wellington",
  "Everton",
  "Anderson",
  "Alan",
  "Júlio",
  "Otávio",
  "Samuel",
  "Davi",
  "Nathan",
  "Wesley",
  "Jefferson",
  "Jonas",
  "Kleber",
  "Leandro",
  "Matheus",
  "Patrick",
] as const;

const SOBRENOMES = [
  "Silva",
  "Santos",
  "Oliveira",
  "Souza",
  "Pereira",
  "Costa",
  "Rodrigues",
  "Almeida",
  "Nascimento",
  "Lima",
  "Araújo",
  "Fernandes",
  "Carvalho",
  "Gomes",
  "Martins",
  "Rocha",
  "Ribeiro",
  "Alves",
  "Monteiro",
  "Mendes",
  "Barros",
  "Freitas",
  "Barbosa",
  "Pinto",
  "Moreira",
  "Cavalcante",
  "Teixeira",
  "Dias",
  "Castro",
  "Campos",
  "Cardoso",
  "Correia",
  "Ramos",
  "Machado",
  "Nunes",
  "Vieira",
  "Medeiros",
  "Duarte",
  "Lopes",
  "Batista",
] as const;

const ESTRANGEIROS = ["Argentina", "Uruguai", "Paraguai", "Colômbia", "Chile"] as const;

/** Quanto cada atributo fica acima ou abaixo da qualidade do jogador, por posição. */
const PERFIL_LINHA: Record<PosicaoLinha, AtributosLinha> = {
  ZAG: { ritmo: -8, finalizacao: -30, passe: -8, drible: -20, defesa: 6, fisico: 6 },
  LD: { ritmo: 4, finalizacao: -20, passe: -2, drible: -4, defesa: 0, fisico: -2 },
  LE: { ritmo: 4, finalizacao: -20, passe: -2, drible: -4, defesa: 0, fisico: -2 },
  VOL: { ritmo: -4, finalizacao: -16, passe: 0, drible: -8, defesa: 4, fisico: 4 },
  MC: { ritmo: -2, finalizacao: -8, passe: 4, drible: 0, defesa: -4, fisico: 0 },
  MEI: { ritmo: 0, finalizacao: 0, passe: 6, drible: 6, defesa: -16, fisico: -6 },
  PON: { ritmo: 6, finalizacao: 0, passe: -2, drible: 6, defesa: -24, fisico: -8 },
  ATA: { ritmo: 2, finalizacao: 8, passe: -6, drible: 0, defesa: -28, fisico: 2 },
};

const PERFIL_GOLEIRO: AtributosGoleiroDoPack = {
  elasticidade: 0,
  manejo: 0,
  chute: -8,
  reflexos: 2,
  velocidadeGol: -6,
  posicionamento: 0,
};

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, valor));
}

/** Sorteia um nome único contra `usados` (colisões acrescentam sobrenome). */
export function sortearNome(aleatorio: Aleatorio, usados: Set<string>): string {
  let nome = `${aleatorio.escolher(PRIMEIROS_NOMES)} ${aleatorio.escolher(SOBRENOMES)}`;
  // Sem teto, elencos grandes esgotam as combinações (40×40) e o laço de
  // unicidade trava para sempre (piloto com 164 clubes). Após 50 colisões,
  // acrescenta sobrenomes do meio — combinações crescem sem mudar os nomes
  // sorteados antes do esgotamento.
  for (let tentativa = 0; usados.has(nome) && tentativa < 50; tentativa++) {
    nome = `${aleatorio.escolher(PRIMEIROS_NOMES)} ${aleatorio.escolher(SOBRENOMES)}`;
  }
  while (usados.has(nome)) {
    nome = `${nome} ${aleatorio.escolher(SOBRENOMES)}`;
  }
  usados.add(nome);
  return nome;
}

function sortearIdade(aleatorio: Aleatorio): number {
  const faixa = aleatorio.proximo();
  if (faixa < 0.25) return aleatorio.inteiro(17, 22);
  if (faixa < 0.75) return aleatorio.inteiro(23, 29);
  return aleatorio.inteiro(30, 36);
}

function sortearNascimento(idade: number, aleatorio: Aleatorio): string {
  const mes = String(aleatorio.inteiro(1, 12)).padStart(2, "0");
  const dia = String(aleatorio.inteiro(1, 28)).padStart(2, "0");
  return `${ANO_INICIAL - idade}-${mes}-${dia}`;
}

/** Pé dominante pela posição (80% destro; LE canhoto). */
export function sortearPe(posicao: Posicao, aleatorio: Aleatorio): Pe {
  const sorteio = aleatorio.proximo();
  if (posicao === "LE") return sorteio < 0.8 ? "E" : sorteio < 0.9 ? "A" : "D";
  return sorteio < 0.72 ? "D" : sorteio < 0.94 ? "E" : "A";
}

/** Jovens têm mais folga entre a qualidade atual e o teto. */
function sortearPotencial(qualidade: number, idade: number, aleatorio: Aleatorio): number {
  let folga = 0;
  if (idade <= 21) folga = aleatorio.inteiro(8, 18);
  else if (idade <= 25) folga = aleatorio.inteiro(3, 10);
  else if (idade <= 30) folga = aleatorio.inteiro(0, 3);
  return limitar(qualidade + folga, 0, 99);
}

/** Atributos de linha pelo perfil da posição, ao redor da qualidade. */
export function gerarAtributosLinha(
  posicao: PosicaoLinha,
  qualidade: number,
  aleatorio: Aleatorio,
): AtributosLinha {
  const perfil = PERFIL_LINHA[posicao];
  const valor = (deslocamento: number): number =>
    limitar(qualidade + deslocamento + aleatorio.inteiro(-4, 4), 20, 95);
  return {
    ritmo: valor(perfil.ritmo),
    finalizacao: valor(perfil.finalizacao),
    passe: valor(perfil.passe),
    drible: valor(perfil.drible),
    defesa: valor(perfil.defesa),
    fisico: valor(perfil.fisico),
  };
}

/** Atributos de goleiro ao redor da qualidade. */
export function gerarAtributosGoleiro(
  qualidade: number,
  aleatorio: Aleatorio,
): AtributosGoleiroDoPack {
  const valor = (deslocamento: number): number =>
    limitar(qualidade + deslocamento + aleatorio.inteiro(-4, 4), 20, 95);
  return {
    elasticidade: valor(PERFIL_GOLEIRO.elasticidade),
    manejo: valor(PERFIL_GOLEIRO.manejo),
    chute: valor(PERFIL_GOLEIRO.chute),
    reflexos: valor(PERFIL_GOLEIRO.reflexos),
    velocidadeGol: valor(PERFIL_GOLEIRO.velocidadeGol),
    posicionamento: valor(PERFIL_GOLEIRO.posicionamento),
  };
}

function criarJogador(
  posicao: Posicao,
  reserva: boolean,
  qualidadeDoClube: number,
  aleatorio: Aleatorio,
  nomesUsados: Set<string>,
): JogadorDoPack {
  const idade = sortearIdade(aleatorio);
  const desconto = reserva ? aleatorio.inteiro(3, 8) : 0;
  const qualidade = limitar(qualidadeDoClube + aleatorio.inteiro(-6, 6) - desconto, 25, 90);

  const base = {
    nome: sortearNome(aleatorio, nomesUsados),
    dataNascimento: sortearNascimento(idade, aleatorio),
    nacionalidade: aleatorio.chance(0.08) ? aleatorio.escolher(ESTRANGEIROS) : "Brasil",
    pe: sortearPe(posicao, aleatorio),
    potencial: sortearPotencial(qualidade, idade, aleatorio),
    origem: "gerado" as const,
  };

  if (posicao === "GOL") {
    return { ...base, posicao, atributos: gerarAtributosGoleiro(qualidade, aleatorio) };
  }
  return { ...base, posicao, atributos: gerarAtributosLinha(posicao, qualidade, aleatorio) };
}

export function criarClube(
  dados: DadosClube,
  competicao: string,
  reputacao: number,
  aleatorio: Aleatorio,
  nomesUsados: Set<string>,
): ClubeDoPack {
  const [nome, sigla, corPrimaria, corSecundaria] = dados;
  const jogadores: JogadorDoPack[] = [];
  for (const [posicao, quantidade] of ELENCO) {
    for (let k = 0; k < quantidade; k++) {
      jogadores.push(criarJogador(posicao, k > 0, reputacao - 3, aleatorio, nomesUsados));
    }
  }
  return { nome, sigla, corPrimaria, corSecundaria, reputacao, competicao, jogadores };
}

export function reputacaoDoClube(
  indice: number,
  total: number,
  topo: number,
  base: number,
  aleatorio: Aleatorio,
): number {
  if (total <= 1) return limitar(Math.round(topo), 0, 100);
  const linha = topo - (indice * (topo - base)) / (total - 1);
  return limitar(Math.round(linha) + aleatorio.inteiro(-1, 1), 0, 100);
}

/**
 * Pack de desenvolvimento: Série A e Série B com 20 clubes fictícios cada,
 * todos com elenco completo, e 4 estaduais com os mesmos clubes (9.40b —
 * exercita o motor de estaduais no fixture; sem clubes sem divisão, as vagas
 * de acesso não têm elegíveis). Determinístico pela seed.
 */
export function gerarPackDesenvolvimento(seed = 1): Pack {
  const aleatorio = new Aleatorio(seed);
  const nomesUsados = new Set<string>();

  const serieA = SERIE_A.map((dados, i) =>
    criarClube(
      dados,
      "Série A",
      reputacaoDoClube(i, CLUBES_POR_LIGA, 85, 62, aleatorio),
      aleatorio,
      nomesUsados,
    ),
  );
  const serieB = SERIE_B.map((dados, i) =>
    criarClube(
      dados,
      "Série B",
      reputacaoDoClube(i, CLUBES_POR_LIGA, 72, 54, aleatorio),
      aleatorio,
      nomesUsados,
    ),
  );

  // Estaduais (9.40b): os 40 clubes divididos em 4 campeonatos de 10
  // (18 rodadas cada, dentro do calendário anual) pelo índice — metade da
  // Série A + metade da Série B por estadual, como rivais regionais.
  const ESTADUAIS = ["Estadual Leste", "Estadual Oeste", "Estadual Norte", "Estadual Sul"];
  const comEstadual = (clube: ClubeDoPack, indiceGlobal: number): ClubeDoPack => ({
    ...clube,
    estadual: ESTADUAIS[Math.floor(indiceGlobal / 10)]!,
  });
  const clubes = [...serieA, ...serieB].map(comEstadual);

  return {
    formato: 1,
    nome: "Pack de Desenvolvimento (clubes fictícios)",
    autor: "Gerado automaticamente",
    competicoes: [
      { nome: "Série A", tipo: "LIGA", nivel: 1 },
      { nome: "Série B", tipo: "LIGA", nivel: 2 },
      ...ESTADUAIS.map((nome) => ({ nome, tipo: "ESTADUAL" as const, nivel: null })),
      // Copa nacional declarada (9.7): 40 clubes, a Série A só na chave de 32.
      {
        nome: "Copa do Brasil",
        tipo: "COPA",
        nivel: null,
        formatoId: "copa-nacional",
        etapas: [
          {
            id: "mata-mata",
            nome: "Mata-mata",
            tipo: "mata-mata",
            sequencia: 1,
            partidasPorConfronto: 1,
            mandoInvertido: false,
            quantidadeParticipantes: 40,
            pontosVitoria: 3,
            pontosEmpate: 1,
            pontosDerrota: 0,
          },
        ],
      },
    ],
    clubes,
  };
}
