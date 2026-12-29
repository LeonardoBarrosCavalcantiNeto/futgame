import { Aleatorio } from "../core/aleatorio";
import { gerarJovens, IDADE_MAXIMA_BASE, IDADE_MINIMA_BASE, seedDaBase } from "../core/base/jovens";
import { salarioSugerido, valorDeMercado } from "../core/mercado/valor-jogador";
import type { Jogador } from "../core/modelos/jogador";
import type { Banco } from "./banco";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { criarBaseRepositorio } from "./repositorios/base-repositorio";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { garantirEspacoNoElenco } from "./servico-mercado";

/**
 * Base do clube (9.18): piscina de jovens separada do elenco. Geração na
 * virada (determinística, guardada por faixa de nascimento), promoção ao
 * elenco (contrato novo + teto 30) e dispensa.
 */

export async function listarBaseDoClube(banco: Banco, clubeId: number): Promise<Jogador[]> {
  const ids = await criarBaseRepositorio(async () => banco).listarIdsDoClube(clubeId, banco);
  const jogadores: Jogador[] = [];
  for (const id of ids) {
    const jogador = await jogadorRepositorio.buscarPorId(id, banco);
    if (jogador) jogadores.push(jogador);
  }
  return jogadores;
}

/** Promove o jovem ao elenco: contrato novo (salário sugerido pelo valor) e sai da base. */
export async function promoverDaBase(
  banco: Banco,
  clubeId: number,
  jogadorId: number,
  dataJogo: string,
): Promise<void> {
  const base = criarBaseRepositorio(async () => banco);
  if (!(await base.pertenceAoClube(jogadorId, clubeId, banco))) {
    throw new Error("Este jogador não está na base do seu clube.");
  }
  const clube = await clubeRepositorio.buscarPorId(clubeId, banco);
  if (!clube) throw new Error("Clube não encontrado.");
  const jogador = await jogadorRepositorio.buscarPorId(jogadorId, banco);
  if (!jogador) throw new Error("Jogador da base não encontrado.");

  await garantirEspacoNoElenco(banco, clubeId, clube.nome);

  const salario = salarioSugerido(valorDeMercado(jogador, clube.reputacao, dataJogo));
  await criarContratoRepositorio(async () => banco).criarContrato(
    jogadorId,
    clubeId,
    salario,
    dataJogo,
    `${Number(dataJogo.slice(0, 4)) + 2}-12-31`,
  );
  await base.remover(jogadorId, banco);
}

/** Dispensa o jovem: sai da base e deixa de existir (sem custo). */
export async function dispensarDaBase(banco: Banco, jogadorId: number): Promise<void> {
  const base = criarBaseRepositorio(async () => banco);
  const pertence =
    (
      await banco.select<{ jogador_id: number }[]>(
        "SELECT jogador_id FROM base WHERE jogador_id = $1",
        [jogadorId],
      )
    ).length > 0;
  if (!pertence) throw new Error("Este jogador não está na base.");
  await base.remover(jogadorId, banco);
  await banco.execute("DELETE FROM jogadores WHERE id = $1", [jogadorId]);
}

/**
 * Gera os jovens da temporada nova para cada clube (chamada na virada).
 * Guarda por faixa de nascimento: virada retomada no meio não duplica.
 */
export async function gerarBaseDoAno(
  banco: Banco,
  clubes: readonly { id: number; reputacao: number }[],
  anoNovo: number,
): Promise<number> {
  const base = criarBaseRepositorio(async () => banco);
  const nascimentoDe = `${anoNovo - IDADE_MAXIMA_BASE}-01-01`;
  const nascimentoAte = `${anoNovo - IDADE_MINIMA_BASE}-12-31`;
  const nomesUsados = new Set<string>();
  let criados = 0;

  for (const clube of clubes) {
    const jaTem = await base.contarNascidosEntre(clube.id, nascimentoDe, nascimentoAte, banco);
    const faltam = Math.max(0, 2 - jaTem);
    for (let i = 0; i < faltam; i++) {
      const aleatorio = new Aleatorio(seedDaBase(anoNovo, clube.id) + i);
      const [jovem] = gerarJovens(anoNovo, clube.id, clube.reputacao, aleatorio, nomesUsados);
      if (!jovem) continue;
      const inserido = await banco.execute(
        `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial, origem)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          jovem.nome,
          jovem.dataNascimento,
          jovem.nacionalidade,
          jovem.posicao,
          jovem.pe,
          jovem.potencial,
          jovem.origem,
        ],
      );
      const jogadorId = inserido.lastInsertId as number;
      const a = jovem.atributos;
      if ("reflexos" in a) {
        await banco.execute(
          `INSERT INTO atributos_jogador
             (jogador_id, elasticidade, manejo, chute, reflexos, velocidade_gol, posicionamento)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            jogadorId,
            a.elasticidade,
            a.manejo,
            a.chute,
            a.reflexos,
            a.velocidade,
            a.posicionamento,
          ],
        );
      } else {
        await banco.execute(
          `INSERT INTO atributos_jogador
             (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [jogadorId, a.ritmo, a.finalizacao, a.passe, a.drible, a.defesa, a.fisico],
        );
      }
      await base.inserir(jogadorId, clube.id, banco);
      criados++;
    }
  }
  return criados;
}
