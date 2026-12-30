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
}

const PILOTOS: Record<string, ConfigPiloto> = {
  inglaterra: {
    arquivoJogos: "en.1.json",
    arquivoClubes: "eng.clubs.txt",
    conjuntoJogos: "2025-26/en.1.json",
    conjuntoClubes: "europe/england/eng.clubs.txt",
    paisId: "inglaterra",
    paisNome: "Inglaterra",
    divisaoNome: "Premier League",
    nomeDoPack: "Inglaterra (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-inglaterra-piloto.json",
    reputacaoTopo: 88,
    reputacaoBase: 72,
  },
  austria: {
    arquivoJogos: "at.1.json",
    arquivoClubes: "at.clubs.txt",
    conjuntoJogos: "2025-26/at.1.json",
    conjuntoClubes: "europe/austria/at.clubs.txt",
    paisId: "austria",
    paisNome: "Áustria",
    divisaoNome: "Bundesliga",
    nomeDoPack: "Áustria (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-austria-piloto.json",
    reputacaoTopo: 78,
    reputacaoBase: 64,
  },
  espanha: {
    arquivoJogos: "es.1.json",
    arquivoClubes: "es.clubs.txt",
    conjuntoJogos: "2025-26/es.1.json",
    conjuntoClubes: "europe/spain/es.clubs.txt",
    paisId: "espanha",
    paisNome: "Espanha",
    divisaoNome: "La Liga",
    nomeDoPack: "Espanha (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-espanha-piloto.json",
    reputacaoTopo: 85,
    reputacaoBase: 68,
  },
  alemanha: {
    arquivoJogos: "de.1.json",
    arquivoClubes: "de.clubs.txt",
    conjuntoJogos: "2025-26/de.1.json",
    conjuntoClubes: "europe/germany/de.clubs.txt",
    paisId: "alemanha",
    paisNome: "Alemanha",
    divisaoNome: "Bundesliga",
    nomeDoPack: "Alemanha (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-alemanha-piloto.json",
    reputacaoTopo: 85,
    reputacaoBase: 66,
  },
  franca: {
    arquivoJogos: "fr.1.json",
    arquivoClubes: "fr.clubs.txt",
    arquivosClubesExtras: ["mc.clubs.txt"],
    conjuntoJogos: "2025-26/fr.1.json",
    conjuntoClubes: "europe/france/fr.clubs.txt + europe/monaco/mc.clubs.txt",
    paisId: "franca",
    paisNome: "França",
    divisaoNome: "Ligue 1",
    nomeDoPack: "França (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-franca-piloto.json",
    reputacaoTopo: 84,
    reputacaoBase: 65,
  },
  italia: {
    arquivoJogos: "it.1.json",
    arquivoClubes: "it.clubs.txt",
    conjuntoJogos: "2025-26/it.1.json",
    conjuntoClubes: "europe/italy/it.clubs.txt",
    paisId: "italia",
    paisNome: "Itália",
    divisaoNome: "Serie A",
    nomeDoPack: "Itália (piloto OpenFootball)",
    arquivoSaida: "src/packs/pack-italia-piloto.json",
    reputacaoTopo: 84,
    reputacaoBase: 66,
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

const jogosBruto = JSON.parse(
  readFileSync(join(diretorioStaging, config.arquivoJogos), "utf8"),
) as unknown;
const participantes = extrairParticipantesDoJson(jogosBruto);
const textoClubes = [config.arquivoClubes, ...(config.arquivosClubesExtras ?? [])]
  .map((arquivo) => readFileSync(join(diretorioStaging, arquivo), "utf8"))
  .join("\n");
const clubesDaFonte = extrairClubesDaFonte(textoClubes);
const relatorio = reconciliarParticipantes(participantes.clubes, clubesDaFonte, config.paisId);

console.log(
  `Reconciliação: ${relatorio.reconciliados.length} encontrados, ` +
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
  throw new Error("Nenhum clube reconciliado — nada para gerar.");
}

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

const dadosClubes: DadosClube[] = relatorio.reconciliados.map((rec, indice) => {
  const [corPrimaria, corSecundaria] = PALETA[indice % PALETA.length]!;
  return [rec.clube.nome, siglaDe(rec.clube.nome), corPrimaria, corSecundaria];
});

const pack = gerarPackDePais(
  {
    id: config.paisId,
    nomeDoPack: config.nomeDoPack,
    pais: { id: config.paisId, nome: config.paisNome },
    confederacao: { id: "uefa", nome: "UEFA" },
    divisoes: [
      {
        nome: config.divisaoNome,
        clubes: relatorio.reconciliados.length,
        formato: "turno-returno",
        reputacaoTopo: config.reputacaoTopo,
        reputacaoBase: config.reputacaoBase,
        sobem: 0,
        descem: 0,
      },
    ],
    clubesPorDivisao: [dadosClubes],
  },
  seed,
);

// Identidade/estádio da fonte por cima do molde (o molde não emite esses campos).
const porNome = new Map(relatorio.reconciliados.map((rec) => [rec.clube.nome, rec]));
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
