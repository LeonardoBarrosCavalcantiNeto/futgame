import type { Banco } from "./banco";
import { getDb } from "./db";
import type { Pack } from "../core/pack/schema-pack";
import { normalizarSlug } from "../core/pack/codigo-externo";
import { contratoDoJogador } from "../core/pack/contrato-padrao";
import { orcamentoInicialDoClube } from "../core/mercado/orcamento-clube";
import { criarPackRepositorio } from "./repositorios/pack-repositorio";
import { criarEstadioRepositorio } from "./repositorios/estadio-repositorio";

export interface ResumoImportacao {
  competicoes: number;
  clubes: number;
  jogadores: number;
}

export async function importarPack(pack: Pack): Promise<ResumoImportacao> {
  return importarPackNoBanco(await getDb(), pack);
}

/**
 * Recusa códigos externos que já existem no banco: pack só entra na criação de
 * carreira, e um código repetido (mesmo pack duas vezes ou dois packs em
 * conflito) é erro explícito, nunca sobrescrita silenciosa (contrato 8.1 §4).
 * Consulta em lotes para ficar abaixo do limite de variáveis do SQLite.
 */
async function recusarCodigosExistentes(
  db: Banco,
  tabela: "clubes" | "jogadores",
  codigos: string[],
): Promise<void> {
  for (let inicio = 0; inicio < codigos.length; inicio += 400) {
    const lote = codigos.slice(inicio, inicio + 400);
    const marcadores = lote.map((_, i) => `$${i + 1}`).join(",");
    const existentes = await db.select<{ codigo: string }[]>(
      `SELECT codigo FROM ${tabela} WHERE codigo IN (${marcadores})`,
      lote,
    );
    if (existentes.length > 0) {
      const lista = existentes.map((e) => e.codigo).join(", ");
      throw new Error(
        `Códigos externos de ${tabela} já existentes no banco: ${lista}. ` +
          `Atualizar pack sobre carreira existente não é suportado.`,
      );
    }
  }
}

export async function importarPackNoBanco(db: Banco, pack: Pack): Promise<ResumoImportacao> {
  const nomes = pack.competicoes.map((c) => c.nome);
  const marcadores = nomes.map((_, i) => `$${i + 1}`).join(",");
  const existentes = await db.select<{ nome: string }[]>(
    `SELECT nome FROM competicoes WHERE nome IN (${marcadores})`,
    nomes,
  );
  if (existentes.length > 0) {
    const lista = existentes.map((e) => e.nome).join(", ");
    throw new Error(`Já existem competições com estes nomes: ${lista}`);
  }

  // Mesmo pack duas vezes (ou dois packs em conflito) recusa por código também.
  const codigosClube = pack.clubes
    .map((c) => c.codigo)
    .filter((codigo): codigo is string => Boolean(codigo));
  if (codigosClube.length > 0) await recusarCodigosExistentes(db, "clubes", codigosClube);
  const codigosJogador = pack.clubes
    .flatMap((c) => c.jogadores.map((j) => j.codigo))
    .filter((codigo): codigo is string => Boolean(codigo));
  if (codigosJogador.length > 0) await recusarCodigosExistentes(db, "jogadores", codigosJogador);

  // Sistema mundial (formato 2): confederações e países entram antes das
  // competições que os referenciam; packs formato 1 não têm esses blocos.
  for (const confederacao of pack.confederacoes ?? []) {
    await db.execute("INSERT OR IGNORE INTO confederacoes (id, nome) VALUES ($1, $2)", [
      confederacao.id,
      confederacao.nome,
    ]);
  }
  for (const pais of pack.paises ?? []) {
    await db.execute(
      "INSERT OR IGNORE INTO paises (id, nome, confederacao_id) VALUES ($1, $2, $3)",
      [pais.id, pais.nome, pais.confederacaoId ?? null],
    );
  }

  // Modelo de calendário (9.48): declarado por país no pack, gravado por
  // competição — sem país (formato 1) ou sem declaração, `ano-civil`.
  const modeloPorPais = new Map((pack.paises ?? []).map((pais) => [pais.id, pais.modelo]));
  const idCompeticao = new Map<string, number>();
  for (const competicao of pack.competicoes) {
    const r = await db.execute(
      `INSERT INTO competicoes
         (nome, tipo, nivel, formato_id, pais_id, confederacao_id, organizador_id, etapas_json, sobem, descem, classifica_para, modelo_calendario, rodadas_meio_semana)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        competicao.nome,
        competicao.tipo,
        competicao.nivel ?? null,
        competicao.formatoId ?? null,
        competicao.paisId ?? null,
        competicao.confederacaoId ?? null,
        competicao.organizadorId ?? null,
        competicao.etapas ? JSON.stringify(competicao.etapas) : null,
        competicao.sobem ?? null,
        competicao.descem ?? null,
        competicao.classificaPara ?? null,
        (competicao.paisId ? modeloPorPais.get(competicao.paisId) : undefined) ?? "ano-civil",
        competicao.rodadasMeioSemana ?? 0,
      ],
    );
    idCompeticao.set(competicao.nome, r.lastInsertId as number);
  }

  let totalJogadores = 0;
  const estadios = criarEstadioRepositorio(async () => db);
  for (const clube of pack.clubes) {
    // Identidade permanente (8.2A): o estádio entra como entidade própria,
    // com código `stadium:<pais>:<slug>` — arenas de mesmo nome/país no pack
    // (clássicos compartilhados) caem no mesmo registro. Dentro do pack vale
    // "primeira declaração vence": o segundo clube não sobrescreve a arena.
    let estadioId: string | null = null;
    if (clube.estadio) {
      estadioId = `stadium:${clube.paisId}:${normalizarSlug(clube.estadio.nome)}`;
      if (!(await estadios.buscarPorId(estadioId))) {
        await estadios.inserir({
          id: estadioId,
          nome: clube.estadio.nome,
          cidade: clube.estadio.cidade ?? clube.cidade ?? null,
          capacidade: clube.estadio.capacidade ?? null,
        });
      }
    }

    const rc = await db.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id, orcamento_transferencias, codigo, pais_id, cidade, estadio_id, grupo_fixo, estadual)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        clube.nome,
        clube.sigla,
        clube.corPrimaria,
        clube.corSecundaria,
        clube.reputacao,
        clube.competicao ? (idCompeticao.get(clube.competicao) ?? null) : null,
        orcamentoInicialDoClube(clube.reputacao),
        clube.codigo ?? null,
        clube.paisId ?? null,
        clube.cidade ?? null,
        estadioId,
        clube.grupo ?? null,
        clube.estadual ?? null,
      ],
    );
    const clubeId = rc.lastInsertId as number;

    for (const jogador of clube.jogadores) {
      const rj = await db.execute(
        `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial, codigo, origem)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          jogador.nome,
          jogador.dataNascimento,
          jogador.nacionalidade,
          jogador.posicao,
          jogador.pe,
          jogador.potencial,
          jogador.codigo ?? null,
          jogador.origem ?? null,
        ],
      );
      const jogadorId = rj.lastInsertId as number;

      const a = jogador.atributos;
      if ("reflexos" in a) {
        await db.execute(
          `INSERT INTO atributos_jogador
             (jogador_id, elasticidade, manejo, chute, reflexos, velocidade_gol, posicionamento)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            jogadorId,
            a.elasticidade,
            a.manejo,
            a.chute,
            a.reflexos,
            a.velocidadeGol,
            a.posicionamento,
          ],
        );
      } else {
        await db.execute(
          `INSERT INTO atributos_jogador
             (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [jogadorId, a.ritmo, a.finalizacao, a.passe, a.drible, a.defesa, a.fisico],
        );
      }

      const contrato = contratoDoJogador(jogador);
      await db.execute(
        `INSERT INTO contratos (jogador_id, clube_id, salario, data_inicio, data_fim)
         VALUES ($1, $2, $3, $4, $5)`,
        [jogadorId, clubeId, contrato.salario, contrato.dataInicio, contrato.dataFim],
      );
      totalJogadores++;
    }
  }

  // O pack que gerou o slot fica registrado (manifesto+versão); packs formato
  // 1/2 antigos, sem manifesto, não registram nada (repositorio ignora).
  await criarPackRepositorio(async () => db).registrar(pack, new Date().toISOString());

  return {
    competicoes: pack.competicoes.length,
    clubes: pack.clubes.length,
    jogadores: totalJogadores,
  };
}
