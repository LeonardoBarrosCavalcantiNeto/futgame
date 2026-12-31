import { abrirBancoDoSlot, getDb, QUANTIDADE_SLOTS } from "../db";
import type { InfoSlot, NovoSave, Save } from "../../core/modelos/save";

/** Versão da última migração aplicada (hoje: 011). */
export const VERSAO_SCHEMA = 11;

interface LinhaSave {
  id: number;
  slot: number;
  nome_treinador: string;
  clube_id: number | null;
  data_jogo: string;
  criado_em: string;
  atualizado_em: string;
  versao_schema: number;
}

function paraSave(linha: LinhaSave): Save {
  return {
    id: linha.id,
    slot: linha.slot,
    nomeTreinador: linha.nome_treinador,
    clubeId: linha.clube_id,
    dataJogo: linha.data_jogo,
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
    versaoSchema: linha.versao_schema,
  };
}

// Ordem respeita as chaves estrangeiras (filhas antes das mães).
// `emprestimos` e as tabelas do sistema mundial (Marco 7) referenciam
// jogadores/clubes/temporadas SEM cascade: fora daqui, apagar o slot com
// qualquer um deles gravado estoura FK (787) — e ids de etapa (`regular@1`)
// colidiriam com a carreira nova.
export const TABELAS_PARA_LIMPAR = [
  "saves",
  "packs_aplicados",
  "eventos_partida",
  "regras_premiacao",
  "regras_desempate",
  "regras_acesso_rebaixamento",
  "regras_classificacao",
  "titulos",
  "participacoes",
  "grupos",
  "etapas",
  "partidas",
  "temporadas",
  "financas",
  "patrocinios",
  "contratos",
  "emprestimos",
  "negociacoes",
  "propostas",
  "escalacoes",
  "taticas",
  "instrucoes_jogador",
  "atributos_jogador",
  "base",
  "jogadores",
  "clubes",
  "estadios",
  "competicoes",
  "paises",
  "confederacoes",
];

export const saveRepositorio = {
  async listarSlots(): Promise<InfoSlot[]> {
    const slots: InfoSlot[] = [];
    for (let slot = 1; slot <= QUANTIDADE_SLOTS; slot++) {
      // Um slot corrompido não derruba os outros: o erro fica isolado nele.
      try {
        const db = await abrirBancoDoSlot(slot);
        const linhas = await db.select<LinhaSave[]>("SELECT * FROM saves LIMIT 1");
        slots.push({ slot, save: linhas[0] ? paraSave(linhas[0]) : null });
      } catch {
        slots.push({
          slot,
          save: null,
          erro: "Não foi possível abrir este save (pode estar corrompido).",
        });
      }
    }
    return slots;
  },

  /** Registra o save no slot ativo. */
  async criar(save: NovoSave): Promise<void> {
    const db = await getDb();
    const agora = new Date().toISOString();
    await db.execute(
      `INSERT INTO saves (slot, nome_treinador, clube_id, data_jogo, criado_em, atualizado_em, versao_schema)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [save.slot, save.nomeTreinador, save.clubeId, save.dataJogo, agora, agora, save.versaoSchema],
    );
  },
  /** Save do slot ativo, ou null se o slot estiver vazio. */
  async buscarDoSlotAtivo(): Promise<Save | null> {
    const db = await getDb();
    const linhas = await db.select<LinhaSave[]>("SELECT * FROM saves LIMIT 1");
    return linhas[0] ? paraSave(linhas[0]) : null;
  },

  async atualizarDataJogo(dataJogo: string): Promise<void> {
    const db = await getDb();
    await db.execute("UPDATE saves SET data_jogo = $1, atualizado_em = $2", [
      dataJogo,
      new Date().toISOString(),
    ]);
  },

  /** Apaga todo o conteúdo do slot, deixando-o vazio. */
  async apagarSlot(slot: number): Promise<void> {
    const db = await abrirBancoDoSlot(slot);
    for (const tabela of TABELAS_PARA_LIMPAR) {
      await db.execute(`DELETE FROM ${tabela}`);
    }
    await db.execute("DELETE FROM sqlite_sequence");
  },
};
