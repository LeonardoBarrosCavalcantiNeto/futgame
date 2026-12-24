import type { Pack } from "../core/pack/schema-pack";
import {
  ErroDeImportacao,
  validarPackOrquestrado,
  type DetalheDoErroDeImportacao,
  type EstagioDeImportacao,
} from "./orquestrador-de-pack";

/**
 * Análise prévia de um pack vindo do disco (arquivo .json escolhido no novo
 * jogo): roda os estágios puros do orquestrador (manifesto → estrutura →
 * checksum) sem escrever no banco, e devolve o preview (nome/versão/
 * competições/contagens) ou o relatório de recusa por estágio — o jogador só
 * cria a carreira com pack válido.
 */
export type ResultadoAnaliseDePack =
  | {
      ok: true;
      pack: Pack;
      checksum: string;
      nome: string;
      versao: string | null;
      competicoes: string[];
      clubes: number;
      jogadores: number;
    }
  | { ok: false; estagio: EstagioDeImportacao; detalhes: DetalheDoErroDeImportacao[] };

export async function analisarPack(conteudo: string): Promise<ResultadoAnaliseDePack> {
  let bruto: unknown;
  try {
    bruto = JSON.parse(conteudo);
  } catch {
    return {
      ok: false,
      estagio: "estrutura",
      detalhes: [{ arquivo: "pack.json", mensagem: "o arquivo não é um JSON válido." }],
    };
  }

  try {
    const { pack, checksum } = await validarPackOrquestrado(bruto);
    return {
      ok: true,
      pack,
      checksum,
      nome: pack.manifesto?.nome ?? "Pack sem manifesto",
      versao: pack.manifesto?.versao ?? null,
      competicoes: pack.competicoes.map((c) => c.nome),
      clubes: pack.clubes.length,
      jogadores: pack.clubes.reduce((soma, c) => soma + c.jogadores.length, 0),
    };
  } catch (e) {
    if (e instanceof ErroDeImportacao) {
      return { ok: false, estagio: e.estagio, detalhes: e.detalhes };
    }
    throw e;
  }
}
