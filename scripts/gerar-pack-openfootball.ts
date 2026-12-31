import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  extrairClubesDaFonte,
  extrairParticipantesDoJson,
  reconciliarParticipantes,
} from "../src/core/pack/adaptador-openfootball";
import { montarCodigoPack, normalizarSlug } from "../src/core/pack/codigo-externo";
import { gerarPackDePais } from "../src/core/pack/molde-competicao";
import { packSchema } from "../src/core/pack/schema-pack";
import type { DadosClube } from "../src/core/pack/gerar-pack";

/**
 * Pilotos OpenFootball (OF-3/IA-3): gera o pack de uma liga a partir de
 * arquivos já baixados para um diretório de staging (nada de rede aqui — o
 * jogo nunca depende de conexão; baixar é passo manual do desenvolvedor):
 * football.json da temporada + o .txt de clubes do país no repo `clubs`.
 * Uso: npx tsx scripts/gerar-pack-openfootball.ts [dir-staging] [seed] [piloto]
 * Fontes (CC0 1.0, ver Documentação/INVENTARIO_OPENFOOTBALL.md):
 * football.json + clubs, ambos da organização openfootball no GitHub.
 */

/** Divisão abaixo da principal (mesma fonte de clubes do país). */
interface DivisaoExtra {
  arquivoJogos: string;
  nome: string;
  sobem: number;
  descem: number;
  reputacaoTopo: number;
  reputacaoBase: number;
  /** Rodadas no meio de semana declaradas no pack (9.60). */
  rodadasMeioSemana?: number;
}

interface ConfigPiloto {
  arquivoJogos: string;
  arquivoClubes: string;
  /** Arquivos extras de clubes do staging concatenados ao principal (ex.: Mônaco fora do txt da França). */
  arquivosClubesExtras?: string[];
  conjuntoJogos: string;
  conjuntoClubes: string;
  paisId: string;
  paisNome: string;
  divisaoNome: string;
  nomeDoPack: string;
  arquivoSaida: string;
  reputacaoTopo: number;
  reputacaoBase: number;
  /** Cota de rebaixamento da divisão principal (0 = divisão única). */
  descem?: number;
  /** Divisões abaixo da principal, na ordem (a escada fecha entre vizinhas). */
  divisoesExtras?: DivisaoExtra[];
  /** Copa nacional do país declarada no pack (9.5): 1ª divisão entra só na chave. */
  copaNacional?: string;
  /** Modelo de temporada do país (9.48): ausente = ano-civil. */
  modelo?: "ano-civil" | "europeia";
}

const PILOTOS: Record<string, ConfigPiloto> = {
  inglaterra: {
    arquivoJogos: "en.1.json",
    arquivoClubes: "eng.clubs.txt",
    conjuntoJogos: "2025-26/en.1.json + 2025-26/en.2.json",
    conjuntoClubes: "europe/england/eng.clubs.txt + europe/wales/wal.clubs.txt",
    arquivosClubesExtras: ["wal.clubs.txt"],
    paisId: "inglaterra",
    paisNome: "Inglaterra",
    divisaoNome: "Premier League",
    nomeDoPack: "Inglaterra (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-inglaterra-piloto.json",
    reputacaoTopo: 88,
    reputacaoBase: 72,
    // Modelo europeu (9.51): Premier League real é Ago–Mai.
    modelo: "europeia",
    // Championship (9.60): 24 clubes/46 rodadas com 4 quartas-feiras (o real
    // tem mais meio de semana; o resto cabe nos 42 sábados Ago–Mai).
    descem: 3,
    divisoesExtras: [
      {
        arquivoJogos: "en.2.json",
        nome: "Championship",
        sobem: 3,
        descem: 0,
        reputacaoTopo: 72,
        reputacaoBase: 58,
        rodadasMeioSemana: 4,
      },
    ],
  },
  austria: {
    arquivoJogos: "at.1.json",
    arquivoClubes: "at.clubs.txt",
    conjuntoJogos: "2025-26/at.1.json + 2025-26/at.2.json",
    conjuntoClubes: "europe/austria/at.clubs.txt + complemento local (Austria Wien II)",
    arquivosClubesExtras: ["at-extras.clubs.txt"],
    paisId: "austria",
    paisNome: "Áustria",
    divisaoNome: "Bundesliga",
    nomeDoPack: "Áustria (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-austria-piloto.json",
    reputacaoTopo: 78,
    reputacaoBase: 64,
    // Piloto do modelo europeu (9.48): temporada Ago–Mai declarada no país.
    modelo: "europeia",
    // Segunda divisão (9.59): a 2. Liga real sobe 1 direto (campeão); o
    // piloto modela 1↑/1↓ direto (a principal só rebaixa o último).
    descem: 1,
    divisoesExtras: [
      {
        arquivoJogos: "at.2.json",
        nome: "2. Liga",
        sobem: 1,
        descem: 0,
        reputacaoTopo: 64,
        reputacaoBase: 50,
      },
    ],
  },
  espanha: {
    arquivoJogos: "es.1.json",
    arquivoClubes: "es.clubs.txt",
    conjuntoJogos: "2025-26/es.1.json + 2025-26/es.2.json",
    conjuntoClubes: "europe/spain/es.clubs.txt + europe/andorra/ad.clubs.txt + complemento local",
    arquivosClubesExtras: ["ad.clubs.txt", "es-extras.clubs.txt"],
    paisId: "espanha",
    paisNome: "Espanha",
    divisaoNome: "La Liga",
    nomeDoPack: "Espanha (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-espanha-piloto.json",
    reputacaoTopo: 85,
    reputacaoBase: 68,
    // Modelo europeu (9.52): La Liga real é Ago–Mai.
    modelo: "europeia",
    // Segunda divisão (9.56): LaLiga2 real sobe 2 diretos + playoff; o piloto
    // modela 3↑/3↓ diretos (mesma divergência da Itália/Brasil).
    descem: 3,
    divisoesExtras: [
      {
        arquivoJogos: "es.2.json",
        nome: "LaLiga2",
        sobem: 3,
        descem: 0,
        reputacaoTopo: 68,
        reputacaoBase: 54,
      },
    ],
  },
  alemanha: {
    arquivoJogos: "de.1.json",
    arquivoClubes: "de.clubs.txt",
    conjuntoJogos: "2025-26/de.1.json + 2025-26/de.2.json",
    conjuntoClubes: "europe/germany/de.clubs.txt",
    paisId: "alemanha",
    paisNome: "Alemanha",
    divisaoNome: "Bundesliga",
    nomeDoPack: "Alemanha (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-alemanha-piloto.json",
    reputacaoTopo: 85,
    reputacaoBase: 66,
    // Modelo europeu (9.53): Bundesliga real é Ago–Mai.
    modelo: "europeia",
    // Segunda divisão (9.57): 2. Bundesliga real sobe 2 diretos + playoff;
    // o piloto modela 3↑/3↓ diretos (divergência como Itália/Espanha).
    descem: 3,
    divisoesExtras: [
      {
        arquivoJogos: "de.2.json",
        nome: "2. Bundesliga",
        sobem: 3,
        descem: 0,
        reputacaoTopo: 66,
        reputacaoBase: 52,
      },
    ],
  },
  franca: {
    arquivoJogos: "fr.1.json",
    arquivoClubes: "fr.clubs.txt",
    arquivosClubesExtras: ["mc.clubs.txt"],
    conjuntoJogos: "2025-26/fr.1.json + 2025-26/fr.2.json",
    conjuntoClubes: "europe/france/fr.clubs.txt + europe/monaco/mc.clubs.txt",
    paisId: "franca",
    paisNome: "França",
    divisaoNome: "Ligue 1",
    nomeDoPack: "França (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-franca-piloto.json",
    reputacaoTopo: 84,
    reputacaoBase: 65,
    // Modelo europeu (9.54): Ligue 1 real é Ago–Mai.
    modelo: "europeia",
    // Segunda divisão (9.58): Ligue 2 real sobe 2 diretos + playoff; o piloto
    // modela 3↑/3↓ diretos (divergência como Itália/Espanha/Alemanha).
    descem: 3,
    divisoesExtras: [
      {
        arquivoJogos: "fr.2.json",
        nome: "Ligue 2",
        sobem: 3,
        descem: 0,
        reputacaoTopo: 65,
        reputacaoBase: 51,
      },
    ],
  },
  italia: {
    arquivoJogos: "it.1.json",
    arquivoClubes: "it.clubs.txt",
    conjuntoJogos: "2025-26/it.1.json + 2025-26/it.2.json",
    conjuntoClubes: "europe/italy/it.clubs.txt",
    paisId: "italia",
    paisNome: "Itália",
    divisaoNome: "Serie A",
    nomeDoPack: "Itália (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-italia-piloto.json",
    reputacaoTopo: 84,
    reputacaoBase: 66,
    // Real: Serie A rebaixa 3; Serie B sobe 2 diretos + 1 por playoff.
    // O piloto modela 3/3 diretos (sem playoff) — divergência registrada.
    // 20 clubes por divisão: 38 rodadas cabem no calendário anual (limite 39;
    // divisões de 24 clubes, como o Championship, não cabem no modelo 1/jan–31/dez).
    descem: 3,
    divisoesExtras: [
      {
        arquivoJogos: "it.2.json",
        nome: "Serie B",
        sobem: 3,
        descem: 0,
        reputacaoTopo: 66,
        reputacaoBase: 52,
      },
    ],
    copaNacional: "Coppa Italia",
    // Modelo europeu (9.55): Serie A/B e Coppa Italia Ago–Mai.
    modelo: "europeia",
  },
};

const diretorioStaging = process.argv[2] ?? "C:/Users/leona/AppData/Local/Temp/opencode/of-staging";
const seed = Number(process.argv[3] ?? 1);
const chavePiloto = process.argv[4] ?? "inglaterra";
const config = PILOTOS[chavePiloto];
if (!config) {
  throw new Error(
    `Piloto desconhecido: ${chavePiloto}. Disponíveis: ${Object.keys(PILOTOS).join(", ")}`,
  );
}

const textoClubes = [config.arquivoClubes, ...(config.arquivosClubesExtras ?? [])]
  .map((arquivo) => readFileSync(join(diretorioStaging, arquivo), "utf8"))
  .join("\n");
const clubesDaFonte = extrairClubesDaFonte(textoClubes);

/** Reconcilia os participantes de uma divisão contra a fonte de clubes do país. */
function reconciliarDivisao(arquivoJogos: string, rotulo: string) {
  const jogosBruto = JSON.parse(
    readFileSync(join(diretorioStaging, arquivoJogos), "utf8"),
  ) as unknown;
  const participantes = extrairParticipantesDoJson(jogosBruto);
  const relatorio = reconciliarParticipantes(participantes.clubes, clubesDaFonte, config.paisId);
  console.log(
    `[${rotulo}] Reconciliação: ${relatorio.reconciliados.length} encontrados, ` +
      `${relatorio.naoEncontrados.length} não encontrados, ` +
      `${relatorio.duplicadosNaFonte.length} slugs duplicados na fonte.`,
  );
  if (relatorio.naoEncontrados.length > 0) {
    console.log(`Não encontrados: ${relatorio.naoEncontrados.join(", ")}`);
  }
  if (relatorio.duplicadosNaFonte.length > 0) {
    console.log(`Duplicados na fonte: ${relatorio.duplicadosNaFonte.join(", ")}`);
  }
  if (relatorio.reconciliados.length === 0) {
    throw new Error(`Nenhum clube reconciliado em ${rotulo} — nada para gerar.`);
  }
  return relatorio;
}

interface DivisaoParaGerar {
  nome: string;
  arquivoJogos: string;
  sobem: number;
  descem: number;
  reputacaoTopo: number;
  reputacaoBase: number;
}

const configuracoesDeDivisao: DivisaoParaGerar[] = [
  {
    nome: config.divisaoNome,
    arquivoJogos: config.arquivoJogos,
    sobem: 0,
    descem: config.descem ?? 0,
    reputacaoTopo: config.reputacaoTopo,
    reputacaoBase: config.reputacaoBase,
  },
  ...(config.divisoesExtras ?? []),
];

const divisoes = configuracoesDeDivisao.map((divisao) => ({
  ...divisao,
  reconciliados: reconciliarDivisao(divisao.arquivoJogos, divisao.nome).reconciliados,
}));

// Sigla/cores são placeholders determinísticos do piloto (a fonte não os traz):
// sigla = iniciais do nome; cores ciclam uma paleta simples por posição.
const PALETA: readonly (readonly [string, string])[] = [
  ["#c8102e", "#ffffff"],
  ["#111111", "#ffffff"],
  ["#ffffff", "#111111"],
  ["#0057b8", "#ffffff"],
  ["#00693c", "#ffd200"],
  ["#7a1f2b", "#ffffff"],
  ["#f5a800", "#111111"],
  ["#3d195b", "#ffffff"],
];

function siglaDe(nome: string): string {
  const letras = nome
    .split(/\s+/)
    .filter((palavra) => !/^(fc|sc|afc|cf)$/i.test(palavra))
    .map((palavra) => normalizarSlug(palavra).charAt(0))
    .filter(Boolean)
    .join("")
    .toUpperCase();
  if (letras.length >= 2) return letras.slice(0, 3);
  // Nome de uma palavra só (Arsenal, Chelsea…): primeiras letras do slug.
  return normalizarSlug(nome).replaceAll("-", "").toUpperCase().slice(0, 3);
}

const dadosClubesPorDivisao: DadosClube[][] = divisoes.map((divisao) =>
  divisao.reconciliados.map((rec, indice) => {
    const [corPrimaria, corSecundaria] = PALETA[indice % PALETA.length]!;
    return [rec.clube.nome, siglaDe(rec.clube.nome), corPrimaria, corSecundaria];
  }),
);

const pack = gerarPackDePais(
  {
    id: config.paisId,
    nomeDoPack: config.nomeDoPack,
    pais: { id: config.paisId, nome: config.paisNome },
    confederacao: { id: "uefa", nome: "UEFA" },
    divisoes: divisoes.map((divisao) => ({
      nome: divisao.nome,
      clubes: divisao.reconciliados.length,
      formato: "turno-returno" as const,
      reputacaoTopo: divisao.reputacaoTopo,
      reputacaoBase: divisao.reputacaoBase,
      sobem: divisao.sobem,
      descem: divisao.descem,
    })),
    clubesPorDivisao: dadosClubesPorDivisao,
    ...(config.copaNacional ? { copaNacional: { nome: config.copaNacional } } : {}),
  },
  seed,
);

// Modelo de temporada (9.48) por cima do molde, como manifesto/identidade abaixo.
if (config.modelo && pack.paises?.[0]) pack.paises[0].modelo = config.modelo;

// Rodadas no meio de semana (9.60) por cima do molde, por nome de divisão.
for (const divisao of config.divisoesExtras ?? []) {
  if (!divisao.rodadasMeioSemana) continue;
  const comp = pack.competicoes.find((c) => c.nome === divisao.nome);
  if (comp) comp.rodadasMeioSemana = divisao.rodadasMeioSemana;
}

// Identidade/estádio da fonte por cima do molde (o molde não emite esses campos).
const porNome = new Map(
  divisoes.flatMap((divisao) => divisao.reconciliados).map((rec) => [rec.clube.nome, rec]),
);
pack.manifesto = {
  id: montarCodigoPack(config.paisId, "piloto-openfootball"),
  versao: "0.1.0",
  nome: pack.nome,
  fontes: [
    {
      nome: "OpenFootball football.json",
      url: "https://github.com/openfootball/football.json",
      conjunto: config.conjuntoJogos,
      licenca: "CC0-1.0",
      dataConsulta: "2026-12-29",
    },
    {
      nome: "OpenFootball clubs",
      url: "https://github.com/openfootball/clubs",
      conjunto: config.conjuntoClubes,
      licenca: "CC0-1.0",
      dataConsulta: "2026-12-29",
    },
  ],
};
for (const clube of pack.clubes) {
  const rec = porNome.get(clube.nome);
  if (!rec) continue;
  clube.codigo = rec.codigoClube;
  clube.paisId = config.paisId;
  // A fonte anota "Cidade (estádio) – Condado ceremonial"; fica só a cidade.
  if (rec.clube.cidade) clube.cidade = rec.clube.cidade.split(/\s+(?:[–—›(]|##)/)[0]!.trim();
  if (rec.clube.estadioNome) clube.estadio = { nome: rec.clube.estadioNome };
}

const validado = packSchema.parse(pack);
const destino = config.arquivoSaida;
writeFileSync(destino, JSON.stringify(validado, null, 2) + "\n", "utf8");
console.log(
  `Pack gravado em ${destino}: ${validado.clubes.length} clubes, ` +
    `${validado.clubes.reduce((soma, c) => soma + c.jogadores.length, 0)} jogadores (seed ${seed}). Fontes: football.json ${config.conjuntoJogos} + clubs ${config.conjuntoClubes} (CC0), consultadas em 29/12/2026.`,
);
