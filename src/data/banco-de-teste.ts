import initSqlJs, { type SqlValue } from "sql.js";
import schemaInicial from "../../src-tauri/migrations/001_schema_inicial.sql?raw";
import clubeCompeticao from "../../src-tauri/migrations/002_clube_competicao.sql?raw";
import atributosOpcionais from "../../src-tauri/migrations/003_atributos_opcionais.sql?raw";
import escalacao from "../../src-tauri/migrations/004_escalacao.sql?raw";
import lesaoGravidade from "../../src-tauri/migrations/005_lesao_gravidade.sql?raw";
import taticas from "../../src-tauri/migrations/006_taticas.sql?raw";
import emprestimos from "../../src-tauri/migrations/007_emprestimos.sql?raw";
import financasOperacional from "../../src-tauri/migrations/008_financas_operacional.sql?raw";
import sistemaMundial from "../../src-tauri/migrations/009_sistema_mundial.sql?raw";
import competicaoEtapasJson from "../../src-tauri/migrations/010_competicao_etapas_json.sql?raw";
import identidadeExterna from "../../src-tauri/migrations/011_identidade_externa.sql?raw";
import identidadeBasicaClube from "../../src-tauri/migrations/012_identidade_basica_clube.sql?raw";
import acessoCompeticao from "../../src-tauri/migrations/013_acesso_competicao.sql?raw";
import etapaSuico from "../../src-tauri/migrations/014_etapa_suico.sql?raw";
import titulos from "../../src-tauri/migrations/015_titulos.sql?raw";
import gruposFixos from "../../src-tauri/migrations/016_grupos_fixos.sql?raw";
import origemJogador from "../../src-tauri/migrations/017_origem_jogador.sql?raw";
import propostasCpu from "../../src-tauri/migrations/018_propostas_cpu.sql?raw";
import instrucoesJogador from "../../src-tauri/migrations/019_instrucoes_jogador.sql?raw";
import base from "../../src-tauri/migrations/020_base.sql?raw";
import patrocinios from "../../src-tauri/migrations/021_patrocinios.sql?raw";
import estadioCategoria from "../../src-tauri/migrations/022_estadio_categoria.sql?raw";
import eventoAssistencia from "../../src-tauri/migrations/023_evento_assistencia.sql?raw";
import competicaoEstadual from "../../src-tauri/migrations/024_competicao_estadual.sql?raw";
import clubeEstadual from "../../src-tauri/migrations/025_clube_estadual.sql?raw";
import negociacoes from "../../src-tauri/migrations/026_negociacoes.sql?raw";
import modeloCalendario from "../../src-tauri/migrations/027_competicao_modelo_calendario.sql?raw";
import rodadasMeioSemana from "../../src-tauri/migrations/028_competicao_rodadas_meio_semana.sql?raw";
import type { Banco } from "./banco";

/** Mesmas migrações do app (src-tauri/migrations), na mesma ordem. */
export const MIGRACOES = [
  schemaInicial,
  clubeCompeticao,
  atributosOpcionais,
  escalacao,
  lesaoGravidade,
  taticas,
  emprestimos,
  financasOperacional,
  sistemaMundial,
  competicaoEtapasJson,
  identidadeExterna,
  identidadeBasicaClube,
  acessoCompeticao,
  etapaSuico,
  titulos,
  gruposFixos,
  origemJogador,
  propostasCpu,
  instrucoesJogador,
  base,
  patrocinios,
  estadioCategoria,
  eventoAssistencia,
  competicaoEstadual,
  clubeEstadual,
  negociacoes,
  modeloCalendario,
  rodadasMeioSemana,
];

/** O plugin do Tauri usa $1, $2...; o SQLite aceita os mesmos números como ?1, ?2. */
function paraNumerados(sql: string): string {
  return sql.replace(/\$(\d+)/g, "?$1");
}

/** SQLite em memória, com as migrações reais e chaves estrangeiras ligadas, só para testes. */
export async function criarBancoDeTeste(): Promise<Banco> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys = ON");
  for (const migracao of MIGRACOES) {
    db.exec(migracao);
  }

  return {
    async execute(sql, parametros = []) {
      db.run(paraNumerados(sql), parametros as SqlValue[]);
      const idInserido = db.exec("SELECT last_insert_rowid()")[0]?.values[0]?.[0];
      return {
        rowsAffected: db.getRowsModified(),
        lastInsertId: typeof idInserido === "number" ? idInserido : undefined,
      };
    },

    async select<T>(sql: string, parametros: unknown[] = []): Promise<T> {
      const consulta = db.prepare(paraNumerados(sql));
      try {
        consulta.bind(parametros as SqlValue[]);
        const linhas: Record<string, SqlValue>[] = [];
        while (consulta.step()) {
          linhas.push(consulta.getAsObject());
        }
        return linhas as T;
      } finally {
        consulta.free();
      }
    },
  };
}
