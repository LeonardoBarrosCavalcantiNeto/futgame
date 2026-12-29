import type { Banco } from "../banco";
import { getDb } from "../db";
import type { Contrato, Jogador, OrigemJogador, Pe, Posicao } from "../../core/modelos/jogador";

interface LinhaJogador {
  id: number;
  nome: string;
  data_nascimento: string;
  nacionalidade: string;
  posicao: Posicao;
  pe: Pe;
  potencial: number;
  codigo: string | null;
  origem: OrigemJogador | null;
  sinalizado_venda: number;
  ritmo: number | null;
  finalizacao: number | null;
  passe: number | null;
  drible: number | null;
  defesa: number | null;
  fisico: number | null;
  elasticidade: number | null;
  manejo: number | null;
  chute: number | null;
  reflexos: number | null;
  velocidade_gol: number | null;
  posicionamento: number | null;
  contrato_id: number | null;
  clube_id: number | null;
  salario: number | null;
  data_inicio: string | null;
  data_fim: string | null;
}

function exigir(valor: number | null, campo: string, linha: LinhaJogador): number {
  if (valor === null) {
    throw new Error(`Jogador ${linha.id} (${linha.nome}) sem o atributo "${campo}".`);
  }
  return valor;
}

/** Contrato ativo da linha; nulo para jogadores livres (sem contrato ativo). */
function contratoDaLinha(linha: LinhaJogador): Contrato | null {
  if (
    linha.contrato_id === null ||
    linha.clube_id === null ||
    linha.salario === null ||
    linha.data_inicio === null ||
    linha.data_fim === null
  ) {
    return null;
  }
  return {
    id: linha.contrato_id,
    clubeId: linha.clube_id,
    salario: linha.salario,
    dataInicio: linha.data_inicio,
    dataFim: linha.data_fim,
  };
}

function paraJogador(linha: LinhaJogador): Jogador {
  const base = {
    id: linha.id,
    nome: linha.nome,
    dataNascimento: linha.data_nascimento,
    nacionalidade: linha.nacionalidade,
    pe: linha.pe,
    potencial: linha.potencial,
    codigo: linha.codigo,
    origem: linha.origem,
    sinalizadoVenda: linha.sinalizado_venda === 1,
    contrato: contratoDaLinha(linha),
  };

  if (linha.posicao === "GOL") {
    return {
      ...base,
      posicao: "GOL",
      atributos: {
        elasticidade: exigir(linha.elasticidade, "elasticidade", linha),
        manejo: exigir(linha.manejo, "manejo", linha),
        chute: exigir(linha.chute, "chute", linha),
        reflexos: exigir(linha.reflexos, "reflexos", linha),
        velocidade: exigir(linha.velocidade_gol, "velocidade_gol", linha),
        posicionamento: exigir(linha.posicionamento, "posicionamento", linha),
      },
    };
  }

  return {
    ...base,
    posicao: linha.posicao,
    atributos: {
      ritmo: exigir(linha.ritmo, "ritmo", linha),
      finalizacao: exigir(linha.finalizacao, "finalizacao", linha),
      passe: exigir(linha.passe, "passe", linha),
      drible: exigir(linha.drible, "drible", linha),
      defesa: exigir(linha.defesa, "defesa", linha),
      fisico: exigir(linha.fisico, "fisico", linha),
    },
  };
}

const COLUNAS_JOGADOR = `j.id, j.nome, j.data_nascimento, j.nacionalidade, j.posicao, j.pe, j.potencial, j.codigo, j.origem, j.sinalizado_venda,
      a.ritmo, a.finalizacao, a.passe, a.drible, a.defesa, a.fisico,
      a.elasticidade, a.manejo, a.chute, a.reflexos, a.velocidade_gol, a.posicionamento,
      c.id AS contrato_id, c.clube_id, c.salario, c.data_inicio, c.data_fim`;

const DE_CONTRATO_ATIVO = `FROM contratos c
     JOIN jogadores j ON j.id = c.jogador_id
     JOIN atributos_jogador a ON a.jogador_id = j.id`;

/** Jogador com contrato OPCIONAL (LEFT JOIN): cobre os livres (8.6). */
const DE_CONTRATO_OPCIONAL = `FROM jogadores j
     JOIN atributos_jogador a ON a.jogador_id = j.id
     LEFT JOIN contratos c ON c.jogador_id = j.id AND c.ativo = 1`;

export const jogadorRepositorio = {
  async listarPorClube(clubeId: number, banco?: Banco): Promise<Jogador[]> {
    const db = banco ?? (await getDb());
    const linhas = await db.select<LinhaJogador[]>(
      `SELECT ${COLUNAS_JOGADOR}
       ${DE_CONTRATO_ATIVO}
       WHERE c.clube_id = $1 AND c.ativo = 1
       ORDER BY j.nome`,
      [clubeId],
    );
    return linhas.map(paraJogador);
  },

  /** Busca pelo código externo do pack (8.1); null se não houver. */
  async buscarPorCodigo(codigo: string, banco?: Banco): Promise<Jogador | null> {
    const db = banco ?? (await getDb());
    const linhas = await db.select<LinhaJogador[]>(
      `SELECT ${COLUNAS_JOGADOR}
       ${DE_CONTRATO_ATIVO}
       WHERE j.codigo = $1 AND c.ativo = 1
       ORDER BY j.nome`,
      [codigo],
    );
    return linhas[0] ? paraJogador(linhas[0]) : null;
  },

  /** Busca por id com contrato opcional; jogador livre volta com contrato null. */
  async buscarPorId(jogadorId: number, banco?: Banco): Promise<Jogador | null> {
    const db = banco ?? (await getDb());
    const linhas = await db.select<LinhaJogador[]>(
      `SELECT ${COLUNAS_JOGADOR}
       ${DE_CONTRATO_OPCIONAL}
       WHERE j.id = $1`,
      [jogadorId],
    );
    return linhas[0] ? paraJogador(linhas[0]) : null;
  },

  /** Jogadores livres (8.6): sem contrato ativo - fora de elenco/escalação.
   * Jogadores da base (9.18) não aparecem no mercado — pertencem ao clube. */
  async listarLivres(banco?: Banco): Promise<Jogador[]> {
    const db = banco ?? (await getDb());
    const linhas = await db.select<LinhaJogador[]>(
      `SELECT ${COLUNAS_JOGADOR}
       ${DE_CONTRATO_OPCIONAL}
       WHERE c.id IS NULL
         AND j.id NOT IN (SELECT jogador_id FROM base)
       ORDER BY j.nome`,
    );
    return linhas.map(paraJogador);
  },
};
