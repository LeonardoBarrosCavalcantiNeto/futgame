import {
  montarCatalogoDeDados,
  type ArquivosDoCatalogo,
  type CatalogoMontado,
} from "../core/competicoes/catalogo-dados";
import { normalizarSlug } from "../core/pack/codigo-externo";
import { manifestoPackSchema, type FonteDoManifesto } from "../core/pack/manifesto-pack";
import { packSchema, type Pack } from "../core/pack/schema-pack";
import type { Banco } from "./banco";
import { importarCatalogoNoBanco } from "./importador-catalogo";
import { importarPackNoBanco, type ResumoImportacao } from "./importador-pack";

/**
 * Orquestrador único de importação de packs (8.5): manifesto → estrutura →
 * checksum → arquivos (catálogo CSV, 8.5-2) → aplicação → relatório. Cada recusa sai como `ErroDeImportacao`
 * com arquivo/campo/motivo, e nenhuma validação escreve no banco — pack
 * inválido não deixa dado parcial (a fronteira transacional continua sendo
 * o slot limpo na criação de carreira, como o restante do fluxo).
 */

export type EstagioDeImportacao = "manifesto" | "estrutura" | "arquivos" | "aplicacao";

export interface DetalheDoErroDeImportacao {
  arquivo: string;
  linha?: number;
  campo?: string;
  mensagem: string;
}

export interface ResumoDoCatalogo {
  confederacoes: number;
  paises: number;
  competicoes: number;
  etapas: number;
  grupos: number;
}

export class ErroDeImportacao extends Error {
  readonly estagio: EstagioDeImportacao;
  readonly detalhes: DetalheDoErroDeImportacao[];

  constructor(estagio: EstagioDeImportacao, detalhes: DetalheDoErroDeImportacao[]) {
    // A mensagem carrega o contexto completo (arquivo:linha (campo)) para quem
    // só vê `error.message` — logs e o canal de erro da UI (9.29).
    super(
      `Importação recusada no estágio ${estagio}: ${detalhes
        .map(
          (d) =>
            `${d.arquivo}${d.linha ? `:${d.linha}` : ""}${d.campo ? ` (${d.campo})` : ""}: ${d.mensagem}`,
        )
        .join("; ")}`,
    );
    this.name = "ErroDeImportacao";
    this.estagio = estagio;
    this.detalhes = detalhes;
  }
}

export interface RelatorioDeImportacao extends ResumoImportacao {
  manifesto: { id: string; versao: string } | null;
  /** Proveniência declarada no manifesto (IA-2), ou null sem fontes/manifesto. */
  fontes: FonteDoManifesto[] | null;
  /** sha256 do pack (sem o campo checksum do manifesto), hex minúsculo. */
  checksum: string;
  estadios: number;
  paises: number;
  confederacoes: number;
  /** Resumo do estágio de arquivos (catálogo CSV), ou null sem catálogo. */
  catalogo: ResumoDoCatalogo | null;
}

const ARQUIVO_PARA_CHAVE: Record<string, keyof ArquivosDoCatalogo> = {
  "confederations.csv": "confederacoes",
  "countries.csv": "paises",
  "competition_formats.csv": "formatos",
  "competitions.csv": "competicoes",
  "competition_stages.csv": "etapas",
  "competition_groups.csv": "grupos",
  "tie_break_rules.csv": "desempates",
  "promotion_relegation_rules.csv": "acesso",
  "qualification_rules.csv": "classificacoes",
  "prize_rules.csv": "premios",
};

/**
 * Linha física (1-based, com cabeçalho) onde o id citado aparece no CSV, se
 * houver: varredura com as mesmas regras do `analisarCsv` (aspas, `""` como
 * escape, vírgula/quebra dentro de aspas são conteúdo) registrando a linha em
 * que cada registro começa — campo citado multilinha não desloca as linhas
 * seguintes. `ocorrencia` mira a N-ésima linha com o id (erro de id repetido
 * aponta a duplicata, não a primeira).
 */
function linhaDoId(texto: string, id: string, ocorrencia = 1): number | undefined {
  const registros: { inicio: number; campos: string[] }[] = [];
  let campos: string[] = [];
  let campo = "";
  let dentroDeAspas = false;
  let linhaFisica = 1;
  let inicio = 1;
  const fimDoCampo = () => {
    campos.push(campo.trim());
    campo = "";
  };
  const fimDoRegistro = () => {
    fimDoCampo();
    registros.push({ inicio, campos });
    campos = [];
    inicio = linhaFisica;
  };
  for (let i = 0; i < texto.length; i++) {
    const caractere = texto[i]!;
    if (dentroDeAspas) {
      if (caractere === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else dentroDeAspas = false;
      } else {
        if (caractere === "\n") linhaFisica++;
        campo += caractere;
      }
      continue;
    }
    if (caractere === '"') dentroDeAspas = true;
    else if (caractere === ",") fimDoCampo();
    else if (caractere === "\n") {
      linhaFisica++;
      fimDoRegistro();
    } else if (caractere !== "\r") campo += caractere;
  }
  if (campo.length > 0 || campos.length > 0) fimDoRegistro();

  let achados = 0;
  for (const registro of registros.slice(1)) {
    if (registro.campos.includes(id) && ++achados === ocorrencia) return registro.inicio;
  }
  return undefined;
}

/**
 * Campo do CSV por trás do motivo, quando a mensagem do catálogo o nomeia
 * (9.29): inteiro cita o campo entre aspas; FK cita o tipo da referência —
 * a ordem importa (`etapa de destino` antes de `etapa`).
 */
function campoDoCatalogo(motivo: string): string | undefined {
  const inteiro = /"([^"]+)" precisa ser inteiro/.exec(motivo);
  if (inteiro) return inteiro[1];
  if (motivo.includes("cita a etapa de destino inexistente")) return "destino_etapa_id";
  if (motivo.includes("cita competição de origem/destino inexistente")) {
    return "origem_competicao_id/destino_competicao_id";
  }
  if (motivo.includes("cita a confederação inexistente")) return "confederacao_id";
  if (motivo.includes("cita o formato inexistente")) return "formato_id";
  if (motivo.includes("cita o país inexistente")) return "pais_id";
  if (motivo.includes("cita a competição inexistente")) return "competicao_id";
  if (motivo.includes("cita a etapa inexistente")) return "etapa_id";
  if (motivo.startsWith("id repetido:")) return "id";
  return undefined;
}

/** Erro do catálogo (`Catálogo (arquivo): motivo`) virando detalhe do relatório. */
function detalheDoCatalogo(erro: unknown, arquivos: ArquivosDoCatalogo): DetalheDoErroDeImportacao {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  const casamento = /^Catálogo \(([^)]+)\): (.*)$/s.exec(mensagem);
  if (!casamento) return { arquivo: "catalogo", mensagem };
  const arquivo = casamento[1]!;
  const motivo = casamento[2]!;
  const chave = ARQUIVO_PARA_CHAVE[arquivo];
  const idCitada = /"([^"]+)"/.exec(motivo)?.[1];
  // Id repetido é detectado na segunda ocorrência: a linha é a da duplicata.
  const ocorrencia = motivo.startsWith("id repetido:") ? 2 : 1;
  return {
    arquivo,
    linha: chave && idCitada ? linhaDoId(arquivos[chave], idCitada, ocorrencia) : undefined,
    campo: campoDoCatalogo(motivo),
    mensagem: motivo,
  };
}

/**
 * Estágio de arquivos (8.5-2): monta e valida referencialmente o catálogo
 * CSV completo antes de qualquer escrita; erro aponta arquivo (e linha do
 * id citado, quando localizável).
 */
export function validarArquivosDoCatalogo(arquivos: ArquivosDoCatalogo): CatalogoMontado {
  try {
    return montarCatalogoDeDados(arquivos);
  } catch (e) {
    throw new ErroDeImportacao("arquivos", [detalheDoCatalogo(e, arquivos)]);
  }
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
 * Pipeline completo: valida pack e catálogo antes de aplicar qualquer um;
 * a aplicação reaproveita `importarPackNoBanco` (recusa prévia por
 * nome/código e registro do manifesto em `packs_aplicados`) e, havendo
 * catálogo CSV, `importarCatalogoNoBanco` (mescla por nome de competição),
 * embrulhadas em `ErroDeImportacao`.
 */
export async function importarPackOrquestrado(
  banco: Banco,
  packBruto: unknown,
  opcoes?: { arquivosDoCatalogo?: ArquivosDoCatalogo },
): Promise<RelatorioDeImportacao> {
  const { pack, checksum } = await validarPackOrquestrado(packBruto);
  const catalogo = opcoes?.arquivosDoCatalogo
    ? validarArquivosDoCatalogo(opcoes.arquivosDoCatalogo)
    : null;

  let resumo: ResumoImportacao;
  try {
    resumo = await importarPackNoBanco(banco, pack);
  } catch (e) {
    throw new ErroDeImportacao("aplicacao", [
      { arquivo: "pack.json", mensagem: e instanceof Error ? e.message : String(e) },
    ]);
  }

  let resumoCatalogo: ResumoDoCatalogo | null = null;
  if (catalogo) {
    try {
      resumoCatalogo = await importarCatalogoNoBanco(banco, catalogo);
    } catch (e) {
      throw new ErroDeImportacao("arquivos", [
        { arquivo: "catalogo", mensagem: e instanceof Error ? e.message : String(e) },
      ]);
    }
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
    fontes: pack.manifesto?.fontes ?? null,
    checksum,
    estadios: estadios.size,
    paises: pack.paises?.length ?? 0,
    confederacoes: pack.confederacoes?.length ?? 0,
    catalogo: resumoCatalogo,
  };
}
