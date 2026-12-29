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
 * OF-3 (piloto OpenFootball): gera o pack da Premier League a partir de
 * arquivos já baixados para um diretório de staging (nada de rede aqui — o
 * jogo nunca depende de conexão; baixar é passo manual do desenvolvedor):
 *   football.json 2025-26/en.1.json + clubs/europe/england/eng.clubs.txt
 * Uso: npx tsx scripts/gerar-pack-openfootball.ts [dir-staging] [seed]
 * Fontes (CC0 1.0, ver Documentação/INVENTARIO_OPENFOOTBALL.md):
 * football.json + clubs, ambos da organização openfootball no GitHub.
 */

const diretorioStaging = process.argv[2] ?? "C:/Users/leona/AppData/Local/Temp/opencode/of-staging";
const seed = Number(process.argv[3] ?? 1);

const jogosBruto = JSON.parse(readFileSync(join(diretorioStaging, "en.1.json"), "utf8")) as unknown;
const participantes = extrairParticipantesDoJson(jogosBruto);
const clubesDaFonte = extrairClubesDaFonte(
  readFileSync(join(diretorioStaging, "eng.clubs.txt"), "utf8"),
);
const relatorio = reconciliarParticipantes(participantes.clubes, clubesDaFonte, "inglaterra");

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
    id: "inglaterra",
    nomeDoPack: "Inglaterra (piloto OpenFootball)",
    pais: { id: "inglaterra", nome: "Inglaterra" },
    confederacao: { id: "uefa", nome: "UEFA" },
    divisoes: [
      {
        nome: "Premier League",
        clubes: relatorio.reconciliados.length,
        formato: "turno-returno",
        reputacaoTopo: 88,
        reputacaoBase: 72,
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
  id: montarCodigoPack("inglaterra", "piloto-openfootball"),
  versao: "0.1.0",
  nome: pack.nome,
  fontes: [
    {
      nome: "OpenFootball football.json",
      url: "https://github.com/openfootball/football.json",
      conjunto: "2025-26/en.1.json",
      licenca: "CC0-1.0",
      dataConsulta: "2026-12-29",
    },
    {
      nome: "OpenFootball clubs",
      url: "https://github.com/openfootball/clubs",
      conjunto: "europe/england/eng.clubs.txt",
      licenca: "CC0-1.0",
      dataConsulta: "2026-12-29",
    },
  ],
};
for (const clube of pack.clubes) {
  const rec = porNome.get(clube.nome);
  if (!rec) continue;
  clube.codigo = rec.codigoClube;
  clube.paisId = "inglaterra";
  // A fonte anota "Cidade (estádio) – Condado ceremonial"; fica só a cidade.
  if (rec.clube.cidade) clube.cidade = rec.clube.cidade.split(/\s+(?:[–—›(]|##)/)[0]!.trim();
  if (rec.clube.estadioNome) clube.estadio = { nome: rec.clube.estadioNome };
}

const validado = packSchema.parse(pack);
const destino = "src/packs/pack-inglaterra-piloto.json";
writeFileSync(destino, JSON.stringify(validado, null, 2) + "\n", "utf8");
console.log(
  `Pack gravado em ${destino}: ${validado.clubes.length} clubes, ` +
    `${validado.clubes.reduce((soma, c) => soma + c.jogadores.length, 0)} jogadores (seed ${seed}). Fontes: football.json 2025-26/en.1.json + clubs eng.clubs.txt (CC0), consultadas em 29/12/2026.`,
);
