import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CATALOGO_DE_FORMATOS } from "../src/core/competicoes/catalogo-formatos.ts";

function citar(valor: string): string {
  return /[",\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;
}

const linhas = [
  "id,nome,categoria,mecanismos,parametros,status,justificativa_status",
  ...CATALOGO_DE_FORMATOS.map((formato) =>
    [
      formato.id,
      formato.nome,
      formato.categoria,
      formato.mecanismos.join(";"),
      formato.parametros.join(";"),
      formato.status,
      formato.justificativaStatus ?? "",
    ]
      .map(citar)
      .join(","),
  ),
];

const destino = resolve("data/competitions/competition_formats.csv");
writeFileSync(destino, `${linhas.join("\n")}\n`, "utf8");
console.log(`Catálogo gravado em ${destino}: ${CATALOGO_DE_FORMATOS.length} formatos.`);
