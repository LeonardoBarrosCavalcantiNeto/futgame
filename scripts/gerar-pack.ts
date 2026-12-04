import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gerarPackDesenvolvimento } from "../src/core/pack/gerar-pack.ts";
import { packSchema } from "../src/core/pack/schema-pack.ts";

const seed = Number(process.argv[2] ?? 1);
if (!Number.isFinite(seed)) {
  console.error("Uso: npm run gerar-pack -- <seed numérica opcional>");
  process.exit(1);
}

const pack = packSchema.parse(gerarPackDesenvolvimento(seed));

const destino = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/packs/pack-desenvolvimento.json",
);
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, `${JSON.stringify(pack, null, 2)}\n`, "utf8");

const jogadores = pack.clubes.reduce((total, clube) => total + clube.jogadores.length, 0);
console.log(
  `Pack gravado em ${destino}: ${pack.clubes.length} clubes, ${jogadores} jogadores (seed ${seed}).`,
);
