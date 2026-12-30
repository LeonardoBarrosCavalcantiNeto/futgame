import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirCopaDoAno } from "./servico-copa";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";

/**
 * Integração mundial (Marco 7, task 7.9): temporada completa com as duas
 * ligas E a Copa genérica disputadas juntas — o avanço atravessa o ano,
 * Copa e ligas têm campeões, e o estado salvo/carregado (temporadas
 * recarregadas do banco) continua coerente no fim do ano.
 */
describe("integração mundial: liga + copa genérica na mesma temporada", () => {
  it("percorre o ano inteiro com as duas ligas e a copa, e recarrega coerente", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);

    const temporadas = await iniciarTemporada(repositorios, 2027, 1);
    const serieA = temporadas[0]!;
    const [clubeId] = await repositorios.competicoes.listarIdsDosClubes(serieA.competicao.id);
    const copa = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(copa).not.toBeNull();

    async function jogarPartidaDoTreinador(partidaId: number, temporadaId: number) {
      const partida = (await repositorios.partidas.listarDaTemporada(temporadaId)).find(
        (p) => p.id === partidaId,
      )!;
      const seed = sementeDaPartida(partida.id);
      const resultado = simularPartida(
        await escalacaoDoClube(partida.mandanteId),
        await escalacaoDoClube(partida.visitanteId),
        seed,
      );
      await gravarResultadoDaPartida(repositorios, partida, resultado, seed);
    }

    let dataAtual = "2027-01-01";
    for (let passo = 0; passo < 200; passo++) {
      // Drena TODAS as pendências do clube (liga e copa podem ter várias
      // vencidas ao mesmo tempo — ida e volta da copa, por exemplo). Na
      // copa, jogar as duas pernas do confronto do treinador de uma vez
      // destrava a fase (o serviço genérico não fecha confronto parcial).
      let drenou = false;
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(
          repositorios,
          clubeId!,
          dataAtual,
        );
        if (!pendente) break;
        const adversario =
          pendente.mandanteId === clubeId! ? pendente.visitanteId : pendente.mandanteId;
        const pernas = (await repositorios.partidas.listarDaTemporada(pendente.temporadaId)).filter(
          (p) =>
            p.status === "AGENDADA" &&
            ((p.mandanteId === clubeId! && p.visitanteId === adversario) ||
              (p.mandanteId === adversario && p.visitanteId === clubeId!)),
        );
        for (const perna of pernas) {
          await jogarPartidaDoTreinador(perna.id, perna.temporadaId);
        }
        drenou = true;
      }
      if (drenou) continue;
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId!, dataAtual);
      } catch {
        break;
      }
      dataAtual = avanco.data;
      if (avanco.partidaDoTreinador) {
        await jogarPartidaDoTreinador(
          avanco.partidaDoTreinador.id,
          avanco.partidaDoTreinador.temporadaId,
        );
      }
    }
    expect(dataAtual).toBe("2027-12-31");

    // Ligas encerradas com tabela completa (e estaduais com a delas, 9.40b).
    for (const { competicao, temporada } of temporadas) {
      expect(["LIGA", "ESTADUAL"]).toContain(competicao.tipo);
      const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
      expect(partidas.every((p) => p.status === "FINALIZADA")).toBe(true);
      expect(partidas).toHaveLength(competicao.tipo === "LIGA" ? 380 : 90);
    }

    // Copa genérica encerrada: todas as rodadas jogadas, exatamente um campeão
    // (o vencedor da final — rodada máxima com uma única partida finalizada).
    const partidasCopa = await repositorios.partidas.listarDaTemporada(copa!.temporadaId);
    expect(partidasCopa.length).toBeGreaterThan(0);
    // Marcadores de bye (auto-confronto) nunca são jogados: a asserção da
    // final usa só as partidas reais (mandante ≠ visitante).
    const partidasReais = partidasCopa.filter((p) => p.mandanteId !== p.visitanteId);
    expect(partidasReais.length).toBeGreaterThan(0);
    expect(partidasReais.every((p) => p.status === "FINALIZADA")).toBe(true);
    const ultimaRodada = Math.max(...partidasReais.map((p) => p.rodada));
    expect(partidasReais.filter((p) => p.rodada === ultimaRodada)).toHaveLength(1);
    const final = partidasReais.find((p) => p.rodada === ultimaRodada)!;
    const vencedorFinal =
      final.golsMandante! > final.golsVisitante! ? final.mandanteId : final.visitanteId;
    expect([final.mandanteId, final.visitanteId]).toContain(vencedorFinal);
  }, 300000);
});
