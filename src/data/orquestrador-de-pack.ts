import { normalizarSlug } from "../core/pack/codigo-externo";
import { manifestoPackSchema } from "../core/pack/manifesto-pack";
import { packSchema, type Pack } from "../core/pack/schema-pack";
import type { Banco } from "./banco";
import { importarPackNoBanco, type ResumoImportacao } from "./importador-pack";

/**
 * Orquestrador único de importação de packs (8.5): manifesto → estrutura →
 * checksum → aplicação → relatório. Cada recusa sai como `ErroDeImportacao`
 * com arquivo/campo/motivo, e nenhuma validação escreve no banco — pack
 * inválido não deixa dado parcial (a fronteira transacional continua sendo
 * o slot limpo na criação de carreira, como o restante do fluxo).
 */

export type EstagioDeImportacao = "manifesto" | "estrutura" | "aplicacao";

export interface DetalheDoErroDeImportacao {
  arquivo: string;
  campo?: string;
  mensagem: string;
}

export class ErroDeImportacao extends Error {
  readonly estagio: EstagioDeImportacao;
  readonly detalhes: DetalheDoErroDeImportacao[];

  constructor(estagio: EstagioDeImportacao, detalhes: DetalheDoErroDeImportacao[]) {
    super(
      `Importação recusada no estágio ${estagio}: ${detalhes.map((d) => d.mensagem).join("; ")}`,
    );
    this.name = "ErroDeImportacao";
    this.estagio = estagio;
    this.detalhes = detalhes;
  }
}

export interface RelatorioDeImportacao extends ResumoImportacao {
  manifesto: { id: string; versao: string } | null;
  /** sha256 do pack (sem o campo checksum do manifesto), hex minúsculo. */
  checksum: string;
  estadios: number;
  paises: number;
  confederacoes: number;
}

function detalhesDe(
  arquivo: string,
  erros: readonly { path: PropertyKey[]; message: string }[],
): DetalheDoErroDeImportacao[] {
  return erros.map((erro) => ({
    arquivo,
    campo: erro.path.length > 0 ? erro.path.join(".") : undefined,
    mensagem: erro.message,
  }));
}

/** JSON com chaves ordenadas: o checksum não depende da ordem dos campos. */
function jsonEstavel(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(jsonEstavel).join(",")}]`;
  if (valor !== null && typeof valor === "object") {
    const entradas = Object.entries(valor as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entradas.map(([chave, v]) => `${JSON.stringify(chave)}:${jsonEstavel(v)}`).join(",")}}`;
  }
  return JSON.stringify(valor) ?? "null";
}

async function sha256Hex(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Estágios puros (sem banco): manifesto, estrutura do pack (o `packSchema`
 * já inclui os relacionamentos internos — clube×competição, clube×país,
 * estádio×país, códigos duplicados no pack) e checksum do manifesto quando
 * declarado. Devolve o pack validado e o checksum calculado.
 */
export async function validarPackOrquestrado(
  packBruto: unknown,
): Promise<{ pack: Pack; checksum: string }> {
  if (packBruto === null || typeof packBruto !== "object") {
    throw new ErroDeImportacao("estrutura", [
      { arquivo: "pack.json", mensagem: "o pack precisa ser um objeto JSON" },
    ]);
  }

  const bruto = packBruto as Record<string, unknown>;
  if (bruto.manifesto !== undefined) {
    const manifesto = manifestoPackSchema.safeParse(bruto.manifesto);
    if (!manifesto.success) {
      throw new ErroDeImportacao("manifesto", detalhesDe("manifesto", manifesto.error.issues));
    }
  }

  const estrutura = packSchema.safeParse(packBruto);
  if (!estrutura.success) {
    throw new ErroDeImportacao("estrutura", detalhesDe("pack.json", estrutura.error.issues));
  }
  const pack = estrutura.data;

  const semChecksum = JSON.parse(JSON.stringify(pack)) as Pack;
  if (semChecksum.manifesto) delete semChecksum.manifesto.checksum;
  const checksum = await sha256Hex(jsonEstavel(semChecksum));
  if (pack.manifesto?.checksum && pack.manifesto.checksum !== checksum) {
    throw new ErroDeImportacao("manifesto", [
      {
        arquivo: "manifesto",
        campo: "manifesto.checksum",
        mensagem:
          "o checksum declarado não confere com o conteúdo do pack (arquivo alterado ou checksum de outra versão)",
      },
    ]);
  }
  return { pack, checksum };
}

/**
 * Pipeline completo: valida tudo antes de aplicar; a aplicação reaproveita
 * `importarPackNoBanco` (recusa prévia por nome/código e registro do
 * manifesto em `packs_aplicados`) embrulhada em `ErroDeImportacao`.
 */
export async function importarPackOrquestrado(
  banco: Banco,
  packBruto: unknown,
): Promise<RelatorioDeImportacao> {
  const { pack, checksum } = await validarPackOrquestrado(packBruto);

  let resumo: ResumoImportacao;
  try {
    resumo = await importarPackNoBanco(banco, pack);
  } catch (e) {
    throw new ErroDeImportacao("aplicacao", [
      { arquivo: "pack.json", mensagem: e instanceof Error ? e.message : String(e) },
    ]);
  }

  const estadios = new Set<string>();
  for (const clube of pack.clubes) {
    if (clube.estadio) {
      estadios.add(`stadium:${clube.paisId}:${normalizarSlug(clube.estadio.nome)}`);
    }
  }
  return {
    ...resumo,
    manifesto: pack.manifesto ? { id: pack.manifesto.id, versao: pack.manifesto.versao } : null,
    checksum,
    estadios: estadios.size,
    paises: pack.paises?.length ?? 0,
    confederacoes: pack.confederacoes?.length ?? 0,
  };
}
