import { Aleatorio } from "../core/aleatorio";
import { datasDaCopa, partidasDaFase, type FaseDaCopa } from "../core/copa/chaveamento";
import {
  confrontosDaProximaFase,
  proximaFase,
  vencedorDoConfronto,
  type ResultadoDeJogo,
} from "../core/copa/mata-mata";
import { forcaMediaDoElenco } from "../engine/ia-tatica";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { simularPartidaRapida } from "../engine/simulacao-rapida";
import type { Banco } from "./banco";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { criarPartidaRepositorio } from "./repositorios/partida-repositorio";
import { atualizarStatusDaTemporada } from "./servico-rodada";
import type { RepositoriosDaTemporada } from "./servico-temporada";
import { resultadoParaGravar } from "../engine/eventos-para-gravar";
import { premiacaoDaCopa } from "../core/financas/receitas";
import { lancarFinancasDaPartida, lancarPremiacao } from "./servico-financas";
import { criarTituloRepositorio } from "./repositorios/titulo-repositorio";
import { escalacaoDaCPU } from "../engine/ia-tatica";

/**
 * Joga uma fase inteira da Copa em modo rápido (exceto a partida do treinador,
 * que fica agendada para a 2D) e agenda a próxima fase com os vencedores.
 * Num jogo único empatado, os pênaltis decidem pela força relativa.
 * Devolve os vencedores da fase (e o campeão, se foi a final).
 */
export async function jogarFaseDaCopa(
  repositorios: RepositoriosDaTemporada,
  obterBanco: () => Promise<Banco>,
  temporadaId: number,
  fase: FaseDaCopa,
  clubeDoTreinador: number,
  seedBase: number,
): Promise<{ vencedores: number[]; campeao: number | null }> {
  const partidas = criarPartidaRepositorio(obterBanco);

  const daTemporada = await partidas.listarDaTemporada(temporadaId);
  const daFase = daTemporada.filter((p) => rodadaDaFase(p.rodada) === fase);
  if (daFase.length === 0) throw new Error(`Nenhuma partida agendada na fase ${fase} da Copa.`);

  // Agrupa por confronto (mesmos dois clubes, 1 ou 2 jogos).
  const grupos = new Map<string, typeof daFase>();
  for (const partida of daFase) {
    const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
    const lista = grupos.get(chave) ?? [];
    lista.push(partida);
    grupos.set(chave, lista);
  }

  const vencedores: number[] = [];
  const perdedores: number[] = [];
  let dataDaFinal: string | null = null;
  for (const jogos of grupos.values()) {
    const resultados: ResultadoDeJogo[] = [];
    let pendenteDoTreinador = false;

    for (const partida of jogos) {
      if (partida.mandanteId === clubeDoTreinador || partida.visitanteId === clubeDoTreinador) {
        pendenteDoTreinador = true;
        continue;
      }
      if (partida.status === "FINALIZADA") {
        resultados.push({
          mandanteId: partida.mandanteId,
          visitanteId: partida.visitanteId,
          golsMandante: partida.golsMandante ?? 0,
          golsVisitante: partida.golsVisitante ?? 0,
        });
        continue;
      }
      const resultado = await simularJogoRapido(
        partida.mandanteId,
        partida.visitanteId,
        partida.id,
        obterBanco,
      );
      const seed = sementeDaPartida(partida.id);
      await partidas.registrarResultado(
        partida.id,
        resultadoParaGravar(resultado, partida.mandanteId, partida.visitanteId, seed),
      );
      await lancarFinancasDaPartida(await obterBanco(), {
        ...partida,
        golsMandante: resultado.placar.casa,
        golsVisitante: resultado.placar.fora,
        seed,
        status: "FINALIZADA",
      });
      resultados.push({
        mandanteId: partida.mandanteId,
        visitanteId: partida.visitanteId,
        golsMandante: resultado.placar.casa,
        golsVisitante: resultado.placar.fora,
      });
    }

    if (pendenteDoTreinador) continue; // fase não fecha sem a partida do treinador

    const [primeiro] = resultados;
    if (!primeiro) throw new Error("Confronto da Copa sem resultados.");
    const elencoA = await jogadorRepositorio.listarPorClube(
      primeiro.mandanteId,
      await obterBanco(),
    );
    const elencoB = await jogadorRepositorio.listarPorClube(
      primeiro.visitanteId,
      await obterBanco(),
    );
    const vencedor = vencedorDoConfronto(
      resultados,
      forcaMediaDoElenco(elencoA) * 10,
      forcaMediaDoElenco(elencoB) * 10,
      new Aleatorio(seedBase + primeiro.mandanteId * 31 + primeiro.visitanteId),
    );
    vencedores.push(vencedor);
    perdedores.push(vencedor === primeiro.mandanteId ? primeiro.visitanteId : primeiro.mandanteId);
    if (fase === "final") dataDaFinal = jogos[0]?.data ?? dataDaFinal;
  }

  await atualizarStatusDaTemporada(repositorios, temporadaId);

  const proxima = proximaFase(fase);
  if (proxima === "campeao") {
    const campeao = vencedores[0] ?? null;
    const vice = perdedores[0];
    if (campeao !== null && dataDaFinal) {
      const banco = await obterBanco();
      const ano = Number(dataDaFinal.slice(0, 4));
      await lancarPremiacao(
        banco,
        campeao,
        dataDaFinal,
        premiacaoDaCopa(true),
        `Premiação de campeão da Copa ${ano}`,
      );
      if (vice !== undefined) {
        await lancarPremiacao(
          banco,
          vice,
          dataDaFinal,
          premiacaoDaCopa(false),
          `Premiação de vice-campeão da Copa ${ano}`,
        );
      }
      // Título da copa registrado na final (8.2B-4), também no caminho legado
      // (saves da chave antiga) — idempotente por PK.
      const temporada = await banco.select<{ competicao_id: number }[]>(
        "SELECT competicao_id FROM temporadas WHERE id = $1",
        [temporadaId],
      );
      const competicaoId = temporada[0]?.competicao_id;
      if (competicaoId !== undefined) {
        await criarTituloRepositorio(obterBanco).registrar(campeao, competicaoId, temporadaId);
      }
    }
    return { vencedores, campeao };
  }

  if (vencedores.length > 0 && vencedores.length === grupos.size) {
    // Nas oitavas entram os vencedores da 1ª fase (Série B) + os clubes da Série A.
    let participantes = vencedores;
    if (proxima === "oitavas") {
      const banco = await obterBanco();
      const ligas = (await repositorios.competicoes.listar()).filter((c) => c.tipo === "LIGA");
      const serieA = ligas.find((l) => l.nivel === 1);
      if (serieA) {
        const clubesA = await repositorios.competicoes.listarIdsDosClubes(serieA.id);
        void banco;
        participantes = [...vencedores, ...clubesA];
      }
    }
    await agendarProximaFase(obterBanco, temporadaId, proxima, participantes, seedBase);
  }

  return { vencedores, campeao: null };
}

async function simularJogoRapido(
  mandanteId: number,
  visitanteId: number,
  partidaId: number,
  obterBanco: () => Promise<Banco>,
) {
  const banco = await obterBanco();
  const elencoCasa = await jogadorRepositorio.listarPorClube(mandanteId, banco);
  const elencoFora = await jogadorRepositorio.listarPorClube(visitanteId, banco);
  const mediaCasa = forcaMediaDoElenco(elencoCasa);
  const mediaFora = forcaMediaDoElenco(elencoFora);
  const casa = escalacaoDaCPU(elencoCasa, mandanteId, mediaFora);
  const fora = escalacaoDaCPU(elencoFora, visitanteId, mediaCasa);
  return simularPartidaRapida(casa.escalacao, fora.escalacao, sementeDaPartida(partidaId), {
    CASA: casa.tatica,
    FORA: fora.tatica,
  });
}

async function agendarProximaFase(
  obterBanco: () => Promise<Banco>,
  temporadaId: number,
  fase: FaseDaCopa,
  vencedores: readonly number[],
  seedBase: number,
): Promise<void> {
  const partidas = criarPartidaRepositorio(obterBanco);
  const daTemporada = await partidas.listarDaTemporada(temporadaId);
  if (daTemporada.some((p) => rodadaDaFase(p.rodada) === fase)) return;

  const ano = Number(daTemporada[0]?.data.slice(0, 4) ?? "2027");
  const datas = datasDaCopa(ano)[fase];
  const confrontos = confrontosDaProximaFase(vencedores, fase, seedBase + 7);
  const novas = partidasDaFase(fase, confrontos, datas).map((p) => ({
    rodada: rodadaDaFaseNumero(fase),
    data: p.data,
    mandanteId: p.mandanteId,
    visitanteId: p.visitanteId,
  }));
  await partidas.inserirCalendario(temporadaId, novas);
}

export function rodadaDaFase(rodada: number): FaseDaCopa {
  switch (rodada) {
    case 1:
      return "primeira";
    case 2:
      return "oitavas";
    case 3:
      return "quartas";
    case 4:
      return "semis";
    default:
      return "final";
  }
}

function rodadaDaFaseNumero(fase: FaseDaCopa): number {
  switch (fase) {
    case "primeira":
      return 1;
    case "oitavas":
      return 2;
    case "quartas":
      return 3;
    case "semis":
      return 4;
    case "final":
      return 5;
  }
}
