import type { Banco } from "../banco";

export interface Participacao {
  clubeId: number;
  temporadaId: number;
  etapaId: string;
  grupoId: string | null;
}

/** Um grupo da temporada com os clubes sorteados nele (8.4: leitura do banco). */
export interface GrupoDaTemporada {
  grupoId: string;
  nome: string;
  clubes: number[];
}

/** Uma divisão do clube numa temporada (participação em liga), para o histórico (8.2B). */
export interface DivisaoHistorica {
  temporadaId: number;
  ano: number;
  competicaoId: number;
  competicaoNome: string;
  etapaId: string;
  etapaNome: string;
  grupoId: string | null;
}

/**
 * Participações reais por competição/temporada/etapa (tabela da migração 009,
 * sem consumidor fora dos testes até a 8.3). É o vínculo multi-competição do
 * clube (liga + copa + continental no mesmo ano) que passa a ser escrito na
 * abertura — `clubes.competicao_id` segue como atalho de leitura até a 8.2B.
 */
export function criarParticipacaoRepositorio(obterBanco: () => Promise<Banco>) {
  function agruparGrupos(
    linhas: readonly { grupoId: string; nome: string; clubeId: number }[],
  ): GrupoDaTemporada[] {
    const grupos = new Map<string, GrupoDaTemporada>();
    for (const linha of linhas) {
      const grupo = grupos.get(linha.grupoId) ?? {
        grupoId: linha.grupoId,
        nome: linha.nome,
        clubes: [],
      };
      grupo.clubes.push(linha.clubeId);
      grupos.set(linha.grupoId, grupo);
    }
    return [...grupos.values()];
  }

  return {
    /**
     * Registra a participação do clube. Idempotente por PK (clube, temporada,
     * etapa): reabrir a temporada ou re-registrar não duplica.
     */
    async registrar(
      clubeId: number,
      temporadaId: number,
      etapaId: string,
      grupoId?: string | null,
      banco?: Banco,
    ): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute(
        `INSERT OR IGNORE INTO participacoes (clube_id, temporada_id, etapa_id, grupo_id)
         VALUES ($1, $2, $3, $4)`,
        [clubeId, temporadaId, etapaId, grupoId ?? null],
      );
    },

    async listarDaTemporada(temporadaId: number, banco?: Banco): Promise<Participacao[]> {
      const db = banco ?? (await obterBanco());
      return db.select<Participacao[]>(
        `SELECT clube_id AS clubeId, temporada_id AS temporadaId, etapa_id AS etapaId, grupo_id AS grupoId
         FROM participacoes WHERE temporada_id = $1 ORDER BY etapa_id, clube_id`,
        [temporadaId],
      );
    },

    /** Participações do clube na temporada (liga + copa + continental...). */
    async listarDoClube(
      clubeId: number,
      temporadaId: number,
      banco?: Banco,
    ): Promise<Participacao[]> {
      const db = banco ?? (await obterBanco());
      return db.select<Participacao[]>(
        `SELECT clube_id AS clubeId, temporada_id AS temporadaId, etapa_id AS etapaId, grupo_id AS grupoId
         FROM participacoes WHERE clube_id = $1 AND temporada_id = $2 ORDER BY etapa_id`,
        [clubeId, temporadaId],
      );
    },

    /**
     * Ids dos clubes participantes da temporada (8.3). Vazio quando a
     * temporada não tem participações (packs formato 1, legado) — quem chama
     * cai no atalho `clubes.competicao_id`. Com participações, devolve os
     * clubes da etapa de LIGA (a fase regular); quando não há etapa de liga
     * na temporada (só copa, ex.: reabertura de copa isolada), devolve os da
     * única etapa que houver para não perder os participantes.
     */
    async listarIdsDosClubes(temporadaId: number, banco?: Banco): Promise<number[]> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ id: number; tipoEtapa: string }[]>(
        `SELECT p.clube_id AS id, e.tipo AS tipoEtapa
         FROM participacoes p
         JOIN etapas e ON e.id = p.etapa_id
         WHERE p.temporada_id = $1
         ORDER BY CASE e.tipo WHEN 'liga' THEN 0 ELSE 1 END, p.clube_id`,
        [temporadaId],
      );
      if (linhas.length === 0) return [];
      const temLiga = linhas.some((linha) => linha.tipoEtapa === "liga");
      const selecionadas = temLiga ? linhas.filter((linha) => linha.tipoEtapa === "liga") : linhas;
      const ids = new Set(selecionadas.map((linha) => linha.id));
      return [...ids].sort((a, b) => a - b);
    },

    /**
     * Grupos persistidos da temporada (8.4): lidos de `grupos` × `participacoes`,
     * nunca reconstituídos por seed. Vazio quando a temporada não é de grupos
     * (ou em saves anteriores à abertura por formato).
     */
    async listarGrupos(temporadaId: number, banco?: Banco): Promise<GrupoDaTemporada[]> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ grupoId: string; nome: string; clubeId: number }[]>(
        `SELECT g.id AS grupoId, g.nome, p.clube_id AS clubeId
         FROM participacoes p
         JOIN grupos g ON g.id = p.grupo_id
         WHERE p.temporada_id = $1 AND p.grupo_id IS NOT NULL
         ORDER BY g.nome, p.clube_id`,
        [temporadaId],
      );
      return agruparGrupos(linhas);
    },

    /** Grupos persistidos de UMA etapa (segunda fase de grupos, 8.8-2). */
    async listarGruposDaEtapa(
      temporadaId: number,
      etapaId: string,
      banco?: Banco,
    ): Promise<GrupoDaTemporada[]> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ grupoId: string; nome: string; clubeId: number }[]>(
        `SELECT g.id AS grupoId, g.nome, p.clube_id AS clubeId
         FROM participacoes p
         JOIN grupos g ON g.id = p.grupo_id
         WHERE p.temporada_id = $1 AND p.etapa_id = $2 AND p.grupo_id IS NOT NULL
         ORDER BY g.nome, p.clube_id`,
        [temporadaId, etapaId],
      );
      return agruparGrupos(linhas);
    },

    /**
     * Divisões históricas do clube em LIGAS (8.2B): derivada das participações,
     * temporada a temporada — nunca de `clubes.competicao_id` (que a virada
     * sobrescreve). Da mais recente para a mais antiga; a divisão anterior
     * continua consultável depois da virada.
     */
    async listarLigasDoClube(clubeId: number, banco?: Banco): Promise<DivisaoHistorica[]> {
      const db = banco ?? (await obterBanco());
      return db.select<DivisaoHistorica[]>(
        `SELECT p.temporada_id AS temporadaId, t.ano, c.id AS competicaoId, c.nome AS competicaoNome,
                p.etapa_id AS etapaId, e.nome AS etapaNome, p.grupo_id AS grupoId
         FROM participacoes p
         JOIN etapas e ON e.id = p.etapa_id
         JOIN temporadas t ON t.id = e.temporada_id
         JOIN competicoes c ON c.id = t.competicao_id
         WHERE p.clube_id = $1 AND c.tipo = 'LIGA'
         ORDER BY t.ano DESC, e.sequencia ASC`,
        [clubeId],
      );
    },

    /**
     * Divisão vigente do clube na temporada (8.2B): a participação de liga
     * daquela temporada. null = clube sem divisão (não some da base).
     */
    async divisaoDoClube(
      clubeId: number,
      temporadaId: number,
      banco?: Banco,
    ): Promise<DivisaoHistorica | null> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<DivisaoHistorica[]>(
        `SELECT p.temporada_id AS temporadaId, t.ano, c.id AS competicaoId, c.nome AS competicaoNome,
                p.etapa_id AS etapaId, e.nome AS etapaNome, p.grupo_id AS grupoId
         FROM participacoes p
         JOIN etapas e ON e.id = p.etapa_id
         JOIN temporadas t ON t.id = e.temporada_id
         JOIN competicoes c ON c.id = t.competicao_id
         WHERE p.clube_id = $1 AND p.temporada_id = $2 AND c.tipo = 'LIGA'
         ORDER BY e.sequencia ASC
         LIMIT 1`,
        [clubeId, temporadaId],
      );
      return linhas[0] ?? null;
    },
  };
}
