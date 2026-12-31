import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import packMinimo from "../packs/pack-minimo.json";
import packAustria from "../packs/pack-austria-piloto.json";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirTemporadas, dataNovaAposVirada, selecionarEncerradas } from "./servico-carreira";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada, type TemporadaIniciada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

/**
 * Save misto (9.49): pack mínimo civil (sem países, `ano-civil`) e Áustria
 * europeia no mesmo banco — modelos convivendo, virada por conjunto.
 */
describe("calendário misto civil + europeu (9.49)", () => {
  it("abre os dois modelos, vira cada conjunto na sua data e recarrega no vão europeu", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await importarPackOrquestrado(banco, packMinimo as unknown as Pack);
    await importarPackOrquestrado(banco, packAustria as unknown as Pack);

    let temporadas = await abrirTemporadas(repositorios, "2027-08-01", 42);
    const porNome = new Map(temporadas.map((t) => [t.competicao.nome, t]));
    expect(porNome.get("Liga Alfa")?.calendario).toMatchObject({
      inicio: "2027-01-01",
      fim: "2027-12-31",
    });
    expect(porNome.get("Liga Alfa")?.competicao.modelo).toBe("ano-civil");
    expect(porNome.get("Bundesliga")?.calendario).toMatchObject({
      inicio: "2027-08-01",
      fim: "2028-05-31",
      datasDasRodadas: expect.arrayContaining(["2027-08-14"]) as unknown,
    });
    expect(porNome.get("Bundesliga")?.competicao.modelo).toBe("europeia");

    const bundesliga = porNome.get("Bundesliga")!;
    const [treinador] = await repositorios.competicoes.listarIdsDosClubes(bundesliga.competicao.id);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) => {
      const elenco = await jogadorRepositorio.listarPorClube(clubeId, banco);
      try {
        return montarEscalacao(elenco, "4-3-3", clubeId);
      } catch {
        // Fixture degenerado: Liga Beta do pack mínimo só tem GOL/ATA (nunca
        // jogável num 4-3-3); o motor lê atributos pela posição, então a
        // escalação braçal joga sem quebrar a simulação.
        const ordenado = [
          ...elenco.filter((j) => j.posicao === "GOL"),
          ...elenco.filter((j) => j.posicao !== "GOL"),
        ];
        return {
          clubeId,
          formacao: "4-3-3" as const,
          titulares: ordenado.slice(0, 11),
          reservas: ordenado.slice(11),
        };
      }
    };

    const jogarPendente = async (data: string) => {
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(repositorios, treinador!, data);
        if (!pendente) return;
        const seed = sementeDaPartida(pendente.id);
        const resultado = simularPartida(
          await escalacaoDoClube(pendente.mandanteId),
          await escalacaoDoClube(pendente.visitanteId),
          seed,
        );
        await gravarResultadoDaPartida(repositorios, pendente, resultado, seed);
      }
    };

    const viradas: { nomes: string[]; dataNova: string }[] = [];
    let data = "2027-08-01";
    for (let passo = 0; passo < 400 && data < "2028-08-12"; passo++) {
      await jogarPendente(data);
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, treinador!, data);
      } catch (e) {
        if (e instanceof Error && /Jogue a partida/.test(e.message)) continue;
        throw e;
      }
      data = avanco.data;
      await jogarPendente(data);
      if (avanco.evento.tipo !== "FIM_TEMPORADA") continue;
      // Virada parcial, como no avancarCarreira (9.49): só quem encerrou.
      const encerradas = selecionarEncerradas(temporadas, avanco.data);
      expect(encerradas.length).toBeGreaterThan(0);
      const virada = await virarTemporada(
        repositorios,
        repositorios.obterBanco,
        encerradas,
        avanco.data,
        42,
      );
      const restantes = temporadas.filter((t) => !encerradas.includes(t));
      const dataNova = dataNovaAposVirada(encerradas, restantes, avanco.data, virada.anoNovo);
      viradas.push({ nomes: encerradas.map((t) => t.competicao.nome).sort(), dataNova });
      const novas = new Map(virada.temporadas.map((t) => [t.competicao.id, t]));
      temporadas = temporadas.map((t) => novas.get(t.competicao.id) ?? t);
      data = dataNova;
    }

    expect(data >= "2028-08-12").toBe(true);
    // Civil não pula para 1/jan: apagaria a rodada 21 austríaca de 1/jan.
    expect(viradas).toEqual([
      { nomes: ["Liga Alfa", "Liga Beta"], dataNova: "2027-12-31" },
      { nomes: ["2. Liga", "Bundesliga"], dataNova: "2028-05-31" },
    ]);
    const anos: Record<string, number> = Object.fromEntries(
      temporadas.map((t) => [t.competicao.nome, t.temporada.ano]),
    );
    expect(anos).toEqual({
      "Liga Alfa": 2028,
      "Liga Beta": 2028,
      "2. Liga": 2028,
      Bundesliga: 2028,
    });

    // Recarga no vão de junho/2028: europeia pré-criada, civil em andamento.
    const recarregadas = await abrirTemporadas(repositorios, "2028-06-15", 42);
    const recPorNome = new Map(recarregadas.map((t) => [t.competicao.nome, t] as const));
    expect(recPorNome.get("Bundesliga")?.temporada.ano).toBe(2028);
    expect(recPorNome.get("Bundesliga")?.calendario.fim).toBe("2029-05-31");
    expect(recPorNome.get("Liga Alfa")?.temporada.ano).toBe(2028);
    expect(recPorNome.get("Liga Alfa")?.calendario.fim).toBe("2028-12-31");
  });

  it("selecionarEncerradas/dataNovaAposVirada: pulo para 1/jan só sem europeu restante", () => {
    const fake = (modelo: "ano-civil" | "europeia", fim: string): TemporadaIniciada =>
      ({
        competicao: { modelo },
        calendario: { fim },
      }) as TemporadaIniciada;
    const civil = fake("ano-civil", "2027-12-31");
    const europeu = fake("europeia", "2028-05-31");
    expect(selecionarEncerradas([civil, europeu], "2027-12-31")).toEqual([civil]);
    expect(selecionarEncerradas([civil, europeu], "2028-05-31")).toEqual([civil, europeu]);
    expect(dataNovaAposVirada([civil], [], "2027-12-31", 2028)).toBe("2028-01-01");
    expect(dataNovaAposVirada([civil], [europeu], "2027-12-31", 2028)).toBe("2027-12-31");
    expect(dataNovaAposVirada([europeu], [], "2028-05-31", 2028)).toBe("2028-05-31");
  });
});
