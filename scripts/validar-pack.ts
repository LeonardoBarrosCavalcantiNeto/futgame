import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ArquivosDoCatalogo } from "../src/core/competicoes/catalogo-dados";
import { normalizarSlug } from "../src/core/pack/codigo-externo";
import {
  ErroDeImportacao,
  validarArquivosDoCatalogo,
  validarPackOrquestrado,
  type DetalheDoErroDeImportacao,
} from "../src/data/orquestrador-de-pack.ts";

/**
 * Relatório de validação de pack + catálogo CSV (8.5-3): roda os estágios
 * puros do orquestrador sobre os arquivos reais, sem banco e sem escrita.
 * Uso: npm run validar-pack -- [caminhoDoPack] [--sem-catalogo] [--catalogo <dir>]
 */

const ARQUIVOS: readonly (readonly [keyof ArquivosDoCatalogo, string])[] = [
  ["confederacoes", "confederations.csv"],
  ["paises", "countries.csv"],
  ["formatos", "competition_formats.csv"],
  ["competicoes", "competitions.csv"],
  ["etapas", "competition_stages.csv"],
  ["grupos", "competition_groups.csv"],
  ["desempates", "tie_break_rules.csv"],
  ["acesso", "promotion_relegation_rules.csv"],
  ["classificacoes", "qualification_rules.csv"],
  ["premios", "prize_rules.csv"],
];

const args = process.argv.slice(2);
let caminhoPack = "src/packs/pack-desenvolvimento.json";
let dirCatalogo = "data/competitions";
let comCatalogo = true;
for (let i = 0; i < args.length; i++) {
  const arg = args[i]!;
  if (arg === "--sem-catalogo") comCatalogo = false;
  else if (arg === "--catalogo") dirCatalogo = args[++i] ?? "";
  else if (arg.startsWith("--catalogo=")) dirCatalogo = arg.slice("--catalogo=".length);
  else if (arg.startsWith("--")) {
    console.error(`Opção desconhecida: ${arg}`);
    console.error(
      "Uso: npm run validar-pack -- [caminhoDoPack] [--sem-catalogo] [--catalogo <dir>]",
    );
    process.exit(1);
  } else caminhoPack = arg;
}
if (!dirCatalogo) {
  console.error("Uso: npm run validar-pack -- [caminhoDoPack] [--sem-catalogo] [--catalogo <dir>]");
  process.exit(1);
}

function imprimirDetalhe(estagio: string, detalhe: DetalheDoErroDeImportacao): void {
  const onde =
    detalhe.arquivo +
    (detalhe.linha ? `:${detalhe.linha}` : "") +
    (detalhe.campo ? ` (${detalhe.campo})` : "");
  console.error(`ERRO [${estagio}] ${onde}: ${detalhe.mensagem}`);
}

let falhou = false;

// --- Pack (manifesto → estrutura → checksum) ---
let packBruto: unknown;
try {
  packBruto = JSON.parse(readFileSync(resolve(caminhoPack), "utf8")) as unknown;
} catch (e) {
  falhou = true;
  imprimirDetalhe("estrutura", {
    arquivo: caminhoPack,
    mensagem: e instanceof Error ? e.message : String(e),
  });
}

if (packBruto !== undefined) {
  try {
    const { pack, checksum } = await validarPackOrquestrado(packBruto);
    const jogadores = pack.clubes.reduce((total, clube) => total + clube.jogadores.length, 0);
    const estadios = new Set(
      pack.clubes
        .filter((clube) => clube.estadio)
        .map((clube) => `stadium:${clube.paisId}:${normalizarSlug(clube.estadio!.nome)}`),
    );
    const manifesto = pack.manifesto
      ? `${pack.manifesto.id}@${pack.manifesto.versao}`
      : "sem manifesto";
    console.log(
      `Pack válido (${manifesto}): ${pack.competicoes.length} competições, ` +
        `${pack.clubes.length} clubes, ${jogadores} jogadores, ${estadios.size} estádios.`,
    );
    console.log(`Checksum: ${checksum}`);
  } catch (e) {
    falhou = true;
    if (e instanceof ErroDeImportacao) {
      for (const detalhe of e.detalhes) imprimirDetalhe(e.estagio, detalhe);
    } else {
      imprimirDetalhe("estrutura", {
        arquivo: caminhoPack,
        mensagem: e instanceof Error ? e.message : String(e),
      });
    }
  }
}

// --- Catálogo CSV (estágio de arquivos) ---
if (comCatalogo) {
  const arquivos = {} as ArquivosDoCatalogo;
  let faltando = false;
  for (const [chave, nome] of ARQUIVOS) {
    const caminho = resolve(dirCatalogo, nome);
    if (!existsSync(caminho)) {
      falhou = true;
      faltando = true;
      imprimirDetalhe("arquivos", { arquivo: nome, mensagem: "arquivo não encontrado" });
    } else {
      arquivos[chave] = readFileSync(caminho, "utf8");
    }
  }
  if (!faltando) {
    try {
      const catalogo = validarArquivosDoCatalogo(arquivos);
      console.log(
        `Catálogo válido: ${catalogo.confederacoes.length} confederações, ` +
          `${catalogo.paises.length} países, ${catalogo.formatos.length} formatos, ` +
          `${catalogo.competicoes.length} competições, ${catalogo.etapas.length} etapas, ` +
          `${catalogo.grupos.length} grupos.`,
      );
    } catch (e) {
      falhou = true;
      if (e instanceof ErroDeImportacao) {
        for (const detalhe of e.detalhes) imprimirDetalhe(e.estagio, detalhe);
      } else {
        imprimirDetalhe("arquivos", {
          arquivo: "catalogo",
          mensagem: e instanceof Error ? e.message : String(e),
        });
      }
    }
  }
}

if (falhou) process.exit(1);
console.log("Validação concluída sem erros.");
