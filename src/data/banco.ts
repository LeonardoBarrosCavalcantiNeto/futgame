export interface ResultadoExecucao {
  rowsAffected: number;
  lastInsertId?: number;
}

/** O que os repositórios precisam do banco. O Database do Tauri e o banco de teste cumprem isto. */
export interface Banco {
  execute(sql: string, parametros?: unknown[]): Promise<ResultadoExecucao>;
  select<T>(sql: string, parametros?: unknown[]): Promise<T>;
}
