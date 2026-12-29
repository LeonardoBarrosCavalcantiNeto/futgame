import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { packSchema } from "../src/core/pack/schema-pack";

/**
 * IA-1: matriz de cobertura mundial GERADA dos packs (nunca mantida à mão —
 * o pack é a fonte de verdade; esta tabela é só a leitura dele).
 * Uso: npm run gerar-matriz (ou npx tsx scripts/gerar-matriz-cobertura.ts)
 * Saída: Documentação/MATRIZ_COBERTURA.md
 * Estados (estratégico §4.4): validated = pack presente e válido no schema;
 * not_started = país do catálogo sem pack. draft/researching/stale são
 * estados de pesquisa e não se derivam do pack — não são inventados aqui.
 */

interface CoberturaPais {
  id: string;
  nome: string;
  confederacaoId: string | null;
  ligas: string[];
  copas: string[];
  clubes: number;
  estadios: number;
  jogadores: number;
  jogadoresReais: number;
  jogadoresGerados: number;
  pack: string;
  estado: "validated" | "draft";
}

const RAIZ = ".";
const catalogo = readFileSync(join(RAIZ, "data/competitions/countries.csv"), "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((linha) => {
    const [id, nome, confederacaoId] = linha.split(",");
    return { id: id!.trim(), nome: nome!.trim(), confederacaoId: confederacaoId!.trim() };
  });

const cobertura = new Map<string, CoberturaPais>();
const semPais: string[] = [];

for (const arquivo of readdirSync(join(RAIZ, "src/packs"))
  .filter((f) => f.endsWith(".json"))
  .sort()) {
  const bruto = JSON.parse(readFileSync(join(RAIZ, "src/packs", arquivo), "utf8")) as unknown;
  const parsed = packSchema.safeParse(bruto);
  const estado: "validated" | "draft" = parsed.success ? "validated" : "draft";
  if (!parsed.success) {
    console.log(
      `AVISO: ${arquivo} não passou no schema (${parsed.error.issues.length} problemas) — estado draft.`,
    );
  }
  // Mesmo inválido, contamos o que dá para ler do objeto bruto.
  const pack = bruto as {
    nome?: string;
    manifesto?: { id?: string };
    paises?: { id: string; nome: string; confederacaoId?: string | null }[];
    competicoes?: { nome: string; tipo: string; paisId?: string | null }[];
    clubes?: {
      paisId?: string;
      estadio?: unknown;
      jogadores?: { origem?: string }[];
    }[];
  };

  const paisesDoPack = new Map<string, { nome: string; confederacaoId: string | null }>();
  for (const pais of pack.paises ?? []) {
    paisesDoPack.set(pais.id, { nome: pais.nome, confederacaoId: pais.confederacaoId ?? null });
  }
  for (const competicao of pack.competicoes ?? []) {
    if (competicao.paisId && !paisesDoPack.has(competicao.paisId)) {
      paisesDoPack.set(competicao.paisId, { nome: competicao.paisId, confederacaoId: null });
    }
  }
  for (const clube of pack.clubes ?? []) {
    if (clube.paisId && !paisesDoPack.has(clube.paisId)) {
      paisesDoPack.set(clube.paisId, { nome: clube.paisId, confederacaoId: null });
    }
  }

  if (paisesDoPack.size === 0) {
    semPais.push(`${arquivo} (${pack.nome ?? "sem nome"})`);
    continue;
  }

  const fonte = pack.manifesto?.id ?? arquivo;
  for (const [paisId, info] of paisesDoPack) {
    const clubesDoPais = (pack.clubes ?? []).filter(
      (c) => c.paisId === paisId || paisesDoPack.size === 1,
    );
    const competicoesDoPais = (pack.competicoes ?? []).filter(
      (c) => c.paisId === paisId || paisesDoPack.size === 1,
    );
    let jogadores = 0;
    let reais = 0;
    let gerados = 0;
    for (const clube of clubesDoPais) {
      for (const jogador of clube.jogadores ?? []) {
        jogadores++;
        if (jogador.origem === "real") reais++;
        else if (jogador.origem === "gerado") gerados++;
      }
    }
    const atual = cobertura.get(paisId);
    const novo: CoberturaPais = {
      id: paisId,
      nome: info.nome,
      confederacaoId: info.confederacaoId ?? atual?.confederacaoId ?? null,
      ligas: competicoesDoPais.filter((c) => c.tipo === "LIGA").map((c) => c.nome),
      copas: competicoesDoPais.filter((c) => c.tipo !== "LIGA").map((c) => c.nome),
      clubes: clubesDoPais.length,
      estadios: clubesDoPais.filter((c) => c.estadio !== undefined).length,
      jogadores,
      jogadoresReais: reais,
      jogadoresGerados: gerados,
      pack: fonte,
      estado: atual?.estado === "validated" && estado === "validated" ? "validated" : estado,
    };
    cobertura.set(paisId, novo);
  }
}

const data = new Date().toISOString().slice(0, 10);
const linhas: string[] = [
  "# Matriz de cobertura mundial (gerada — IA-1)",
  "",
  `Gerada por \`scripts/gerar-matriz-cobertura.ts\` em ${data} a partir de \`src/packs/\` e do catálogo em \`data/competitions/countries.csv\`. Não editar à mão: regenerar (a fonte de verdade é o pack).`,
  "",
  `Países no catálogo: ${catalogo.length} · Países com pack: ${cobertura.size} · Sem pack: ${catalogo.length - [...cobertura.keys()].filter((id) => catalogo.some((c) => c.id === id)).length}`,
  "",
  "| País | Confederação | Ligas | Copas | Clubes | Estádios | Jogadores (reais/gerados) | Pack/fonte | Estado |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
];

for (const pais of catalogo) {
  const coberturaDoPais = cobertura.get(pais.id);
  if (!coberturaDoPais) {
    linhas.push(
      `| ${pais.nome} | ${pais.confederacaoId} | — | — | 0 | 0 | 0 (0/0) | — | not_started |`,
    );
    continue;
  }
  linhas.push(
    `| ${coberturaDoPais.nome} | ${pais.confederacaoId} | ${coberturaDoPais.ligas.join(", ") || "—"} | ${coberturaDoPais.copas.join(", ") || "—"} | ${coberturaDoPais.clubes} | ${coberturaDoPais.estadios} | ${coberturaDoPais.jogadores} (${coberturaDoPais.jogadoresReais}/${coberturaDoPais.jogadoresGerados}) | ${coberturaDoPais.pack} | ${coberturaDoPais.estado} |`,
  );
}

// Países em packs que não estão no catálogo (não deveriam existir).
const foraDoCatalogo = [...cobertura.values()].filter((c) => !catalogo.some((p) => p.id === c.id));
for (const extra of foraDoCatalogo) {
  linhas.push(
    `| ${extra.nome} | ${extra.confederacaoId ?? "—"} | ${extra.ligas.join(", ") || "—"} | ${extra.copas.join(", ") || "—"} | ${extra.clubes} | ${extra.estadios} | ${extra.jogadores} (${extra.jogadoresReais}/${extra.jogadoresGerados}) | ${extra.pack} | ${extra.estado} |`,
  );
}

linhas.push(
  "",
  "## Packs sem país (fixtures de teste/legado, fora da matriz)",
  "",
  ...(semPais.length > 0 ? semPais.map((s) => `- \`${s}\``) : ["- (nenhum)"]),
  "",
  "Estados `researching`/`draft`/`stale` (estratégico §4.4) são de pesquisa e não se derivam do pack; quando existirem, entram pelo fluxo IA-3, não por edição desta tabela.",
  "",
);

const destino = join(RAIZ, "Documentação/MATRIZ_COBERTURA.md");
writeFileSync(destino, linhas.join("\n"), "utf8");
console.log(
  `Matriz gravada em ${destino}: ${cobertura.size} países com pack, ${catalogo.length} no catálogo, ${semPais.length} pack(s) sem país.`,
);
