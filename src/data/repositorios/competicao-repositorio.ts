import type { ModeloDeCalendario } from "../../core/calendario/calendario-temporada";
import type { Competicao, TipoCompeticao } from "../../core/modelos/competicao";
import type { Banco } from "../banco";

interface LinhaCompeticao {
  id: number;
  nome: string;
  tipo: TipoCompeticao;
  nivel: number | null;
  formato_id?: string | null;
  pais_id?: string | null;
  confederacao_id?: string | null;
  organizador_id?: string | null;
  etapas_json?: string | null;
  sobem?: number | null;
  descem?: number | null;
  classifica_para?: string | null;
  modelo_calendario?: string | null;
  rodadas_meio_semana?: number | null;
}

function paraCompeticao(linha: LinhaCompeticao): Competicao {
  return {
    id: linha.id,
    nome: linha.nome,
    tipo: linha.tipo,
    nivel: linha.nivel,
    formatoId: linha.formato_id ?? null,
    paisId: linha.pais_id ?? null,
    confederacaoId: linha.confederacao_id ?? null,
    organizadorId: linha.organizador_id ?? null,
    etapasJson: linha.etapas_json ?? null,
    sobem: linha.sobem ?? null,
    descem: linha.descem ?? null,
    classificaPara: linha.classifica_para ?? null,
    modelo: (linha.modelo_calendario as ModeloDeCalendario | null) ?? "ano-civil",
    rodadasMeioSemana: linha.rodadas_meio_semana ?? 0,
  };
}

export function criarCompeticaoRepositorio(obterBanco: () => Promise<Banco>) {
  /** Ligas por nível (Série A antes da Série B); competições sem nível vão para o fim. */
  async function listar(): Promise<Competicao[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaCompeticao[]>(
      "SELECT * FROM competicoes ORDER BY nivel IS NULL, nivel, id",
    );
    return linhas.map(paraCompeticao);
  }

  async function buscarPorNome(nome: string): Promise<Competicao | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaCompeticao[]>(
      "SELECT * FROM competicoes WHERE nome = $1",
      [nome],
    );
    return linhas[0] ? paraCompeticao(linhas[0]) : null;
  }

  async function criar(nome: string, tipo: TipoCompeticao, nivel: number | null): Promise<number> {
    const banco = await obterBanco();
    const resultado = await banco.execute(
      "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
      [nome, tipo, nivel],
    );
    return resultado.lastInsertId as number;
  }

  /**
   * Clubes da competição pelo atalho `competicao_id` — e, para ESTADUAL (9.40),
   * pela inscrição `clubes.estadual` (o atalho é a divisão, vínculo único do
   * formato 1; o estadual é campeonato paralelo com vínculo próprio).
   */
  async function listarIdsDosClubes(competicaoId: number): Promise<number[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<{ id: number }[]>(
      `SELECT cl.id FROM clubes cl
       JOIN competicoes c ON c.id = $1
        AND (cl.competicao_id = c.id OR (c.tipo = 'ESTADUAL' AND cl.estadual = c.nome))
       ORDER BY cl.id`,
      [competicaoId],
    );
    return linhas.map((linha) => linha.id);
  }

  return { listar, buscarPorNome, listarIdsDosClubes, criar };
}

export type CompeticaoRepositorio = ReturnType<typeof criarCompeticaoRepositorio>;
