import type { CatalogoMontado } from "../core/competicoes/catalogo-dados";
import type { Banco } from "./banco";

/**
 * Importa o catálogo externo (tasks 7.7/7.8) para o banco do slot.
 * - Confederações e países: INSERT OR IGNORE por id.
 * - Competições: se o nome já existir (pack importado), atualiza os campos
 *   do sistema mundial (formato/país/confederação/organizador); senão insere.
 * - Etapas do catálogo: anexadas ao `etapas_json` da competição (a tabela
 *   `etapas` é por temporada e é materializada na abertura — ver
 *   `servico-temporada.ts`), sem duplicar etapas já presentes.
 * Idempotente: reimportar não duplica nem apaga nada.
 */
export async function importarCatalogoNoBanco(
  banco: Banco,
  catalogo: CatalogoMontado,
): Promise<{
  confederacoes: number;
  paises: number;
  competicoes: number;
  etapas: number;
  grupos: number;
}> {
  for (const confederacao of catalogo.confederacoes) {
    await banco.execute("INSERT OR IGNORE INTO confederacoes (id, nome) VALUES ($1, $2)", [
      confederacao.id,
      confederacao.nome,
    ]);
  }
  for (const pais of catalogo.paises) {
    await banco.execute(
      "INSERT OR IGNORE INTO paises (id, nome, confederacao_id) VALUES ($1, $2, $3)",
      [pais.id, pais.nome, pais.confederacaoId],
    );
  }

  const tipoNoBanco = (tipo: string): string => (tipo === "liga" ? "LIGA" : "COPA");

  for (const competicao of catalogo.competicoes) {
    const existentes = await banco.select<{ id: number; etapas_json: string | null }[]>(
      "SELECT id, etapas_json FROM competicoes WHERE nome = $1",
      [competicao.nome],
    );
    const existente = existentes[0];
    const etapasDoCatalogo = catalogo.etapas
      .filter((etapa) => etapa.temporadaId === competicao.id)
      .map((etapa) => ({
        id: etapa.id,
        nome: etapa.nome,
        tipo: etapa.tipo,
        sequencia: etapa.sequencia,
        partidasPorConfronto: etapa.partidasPorConfronto,
        mandoInvertido: etapa.mandoInvertido,
        quantidadeParticipantes: etapa.quantidadeParticipantes,
        pontosVitoria: etapa.pontosVitoria,
        pontosEmpate: etapa.pontosEmpate,
        pontosDerrota: etapa.pontosDerrota,
        grupos: catalogo.grupos
          .filter((grupo) => grupo.etapaId === etapa.id)
          .map((grupo) => ({ id: grupo.id, nome: grupo.nome })),
      }));

    if (existente) {
      let etapasAtuais: { id: string }[];
      try {
        etapasAtuais = existente.etapas_json
          ? (JSON.parse(existente.etapas_json) as { id: string }[])
          : [];
      } catch {
        etapasAtuais = [];
      }
      const idsAtuais = new Set(etapasAtuais.map((e) => e.id));
      const mescladas = [...etapasAtuais, ...etapasDoCatalogo.filter((e) => !idsAtuais.has(e.id))];
      await banco.execute(
        `UPDATE competicoes SET formato_id = $1, pais_id = $2, confederacao_id = $3,
           organizador_id = $4, genero = $5, profissional = $6, ativa = $7,
           verificacao = $8, etapas_json = $9
         WHERE id = $10`,
        [
          competicao.formatoId,
          competicao.paisId,
          competicao.confederacaoId,
          competicao.organizadorId,
          competicao.genero,
          competicao.profissional ? 1 : 0,
          competicao.ativa ? 1 : 0,
          competicao.verificacao,
          mescladas.length > 0 ? JSON.stringify(mescladas) : existente.etapas_json,
          existente.id,
        ],
      );
    } else {
      await banco.execute(
        `INSERT INTO competicoes
           (nome, tipo, nivel, formato_id, pais_id, confederacao_id, organizador_id,
            genero, profissional, ativa, verificacao, etapas_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          competicao.nome,
          tipoNoBanco(competicao.tipo),
          null,
          competicao.formatoId,
          competicao.paisId,
          competicao.confederacaoId,
          competicao.organizadorId,
          competicao.genero,
          competicao.profissional ? 1 : 0,
          competicao.ativa ? 1 : 0,
          competicao.verificacao,
          etapasDoCatalogo.length > 0 ? JSON.stringify(etapasDoCatalogo) : null,
        ],
      );
    }
  }

  // Regras e prêmios do catálogo entram nas tabelas por temporada quando as
  // temporadas existirem (abertura, 7.8); o catálogo validado em si já é a
  // fonte consumível via `montarCatalogoDeDados` independentemente disso.
  void catalogo.regrasDeDesempate;
  void catalogo.regrasDeAcesso;
  void catalogo.regrasDeClassificacao;
  void catalogo.regrasDePremiacao;

  return {
    confederacoes: catalogo.confederacoes.length,
    paises: catalogo.paises.length,
    competicoes: catalogo.competicoes.length,
    etapas: catalogo.etapas.length,
    grupos: catalogo.grupos.length,
  };
}
