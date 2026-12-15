import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gerarPackDesenvolvimento } from "../src/core/pack/gerar-pack.ts";
import { gerarPackDePais } from "../src/core/pack/molde-competicao.ts";
import { moldeDoPais } from "../src/core/pack/paises/index.ts";
import { packSchema, type Pack } from "../src/core/pack/schema-pack.ts";

const args = process.argv.slice(2);
const pais = args[0] === "--pais" ? args[1] : undefined;
const seed = Number(pais ? (args[2] ?? 1) : (args[0] ?? 1));
if (!pais && !Number.isFinite(seed)) {
  console.error("Uso: npm run gerar-pack -- [seed]  |  npm run gerar-pack -- --pais <id> [seed]");
  process.exit(1);
}
if (pais && !Number.isFinite(seed)) {
  console.error("Uso: npm run gerar-pack -- --pais <id> [seed]");
  process.exit(1);
}

let pack: Pack;
let nomeDoArquivo: string;
if (pais) {
  pack = packSchema.parse(gerarPackDePais(moldeDoPais(pais), seed));
  nomeDoArquivo = `pack-${pais}.json`;
} else {
  pack = packSchema.parse(gerarPackDesenvolvimento(seed));
  nomeDoArquivo = "pack-desenvolvimento.json";
}

const destino = resolve(dirname(fileURLToPath(import.meta.url)), "../src/packs", nomeDoArquivo);
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, `${JSON.stringify(pack, null, 2)}\n`, "utf8");

const jogadores = pack.clubes.reduce((total, clube) => total + clube.jogadores.length, 0);
console.log(
  `Pack gravado em ${destino}: ${pack.clubes.length} clubes, ${jogadores} jogadores (seed ${seed}).`,
);
