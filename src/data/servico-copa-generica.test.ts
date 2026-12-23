import { describe, expect, it } from "vitest";
import type { Jogador } from "../core/modelos/jogador";
import { escalacaoDaCPU } from "../engine/ia-tatica";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import {
  agendarPrimeiraFaseDaCopa,
  jogarFaseDaCopaGenerica,
  type ConfiguracaoDeCopa,
} from "./servico-copa-generica";
import type { EscalacaoDoClube } from "./servico-rodada";

function elencoDoClube(clubeId: number): Jogador[] {
  const qualidade = 60 + clubeId;
  const jogadores: Jogador[] = [];
  const linha = (id: number, posicao: Jogador["posicao"]): Jogador => {
    const base = {
      id,
      nome: `J${id}`,
      dataNascimento: "2000-01-01",
      nacionalidade: "Brasil",
      pe: "D" as const,
      potencial: qualidade,
      contrato: null,
    };
    if (posicao === "GOL") {
      return {
        ...base,
        posicao,
        atributos: {
          elasticidade: qualidade,
          manejo: qualidade,
          chute: qualidade,
          reflexos: qualidade,
          velocidade: qualidade,
          posicionamento: qualidade,
        },
      };
    }
    return {
      ...base,
      posicao,
      atributos: {
        ritmo: qualidade,
        finalizacao: qualidade,
        passe: qualidade,
        drible: qualidade,
        defesa: qualidade,
        fisico: qualidade,
      },
    };
  };
  const composicao: [Jogador["posicao"], number][] = [
    ["GOL", 2],
    ["ZAG", 4],
    ["LD", 2],
    ["LE", 2],
    ["VOL", 2],
    ["MC", 3],
    ["MEI", 1],
    ["PON", 2],
    ["ATA", 2],
  ];
  let id = clubeId * 100;
  for (const [posicao, quantidade] of composicao) {
    for (let k = 0; k < quantidade; k++) jogadores.push(linha(++id, posicao));
  }
  return jogadores;
}

import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { criarTituloRepositorio } from "./repositorios/titulo-repositorio";

const CONFIG: ConfiguracaoDeCopa = {
  formatosPorFase: ["ida-volta", "ida-volta", "jogo-unico"],
  campoNeutroNaFinal: true,
  datasPorFase: [["2027-02-01", "2027-02-08"], ["2027-03-01", "2027-03-08"], ["2027-04-01"]],
};

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;
  const repositorios = criarRepositoriosDaTemporada(obterBanco);

  const comp = await banco.execute(
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
    ["Copa Teste", "COPA", null],
  );
  const temporada = await repositorios.temporadas.criar(comp.lastInsertId as number, 2027);

  for (let clubeId = 1; clubeId <= 5; clubeId++) {
    await banco.execute(
      `INSERT INTO clubes (id, nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [clubeId, `Clube ${clubeId}`, `C${clubeId}`, "#111111", "#ffffff", 60 + clubeId, null],
    );
    for (const jogador of elencoDoClube(clubeId)) {
      await banco.execute(
        `INSERT INTO jogadores (id, nome, data_nascimento, nacionalidade, posicao, pe, potencial)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          jogador.id,
          jogador.nome,
          jogador.dataNascimento,
          jogador.nacionalidade,
          jogador.posicao,
          jogador.pe,
          jogador.potencial,
        ],
      );
      if (jogador.posicao === "GOL") {
        const a = jogador.atributos;
        await banco.execute(
          `INSERT INTO atributos_jogador
             (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico,
              elasticidade, manejo, chute, reflexos, velocidade_gol, posicionamento)
           VALUES ($1, 50, 30, 50, 30, 70, 70, $2, $3, $4, $5, $6, $7)`,
          [
            jogador.id,
            a.elasticidade,
            a.manejo,
            a.chute,
            a.reflexos,
            a.velocidade,
            a.posicionamento,
          ],
        );
      } else {
        const a = jogador.atributos;
        await banco.execute(
          `INSERT INTO atributos_jogador
             (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [jogador.id, a.ritmo, a.finalizacao, a.passe, a.drible, a.defesa, a.fisico],
        );
      }
      await banco.execute(
        `INSERT INTO contratos (jogador_id, clube_id, salario, data_inicio, data_fim, ativo)
         VALUES ($1, $2, 1000, '2027-01-01', '2028-12-31', 1)`,
        [jogador.id, clubeId],
      );
    }
  }

  const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
    escalacaoDaCPU(await jogadorRepositorio.listarPorClube(clubeId, banco), clubeId, 65).escalacao;

  return {
    banco,
    obterBanco,
    repositorios,
    competicaoId: comp.lastInsertId as number,
    temporadaId: temporada.id,
    escalacaoDoClube,
  };
}

describe("copa genérica", () => {
  it("5 clubes: byes automáticos, fases seguintes agendam e sai um campeão", async () => {
    const { obterBanco, repositorios, competicaoId, temporadaId, escalacaoDoClube } =
      await preparar();
    const participantes = [1, 2, 3, 4, 5];

    const { fase, totalDeFases } = await agendarPrimeiraFaseDaCopa(
      repositorios,
      temporadaId,
      participantes,
      CONFIG,
    );
    expect(totalDeFases).toBe(3);
    expect(fase.confrontos.filter((c) => c.bye).map((c) => c.casaId)).toEqual([1, 2, 3]);
    const rodada1 = await repositorios.partidas.listarDaRodada(temporadaId, 1);
    const reais1 = rodada1.filter((p) => p.mandanteId !== p.visitanteId);
    expect(reais1).toHaveLength(2); // só 4×5, em ida e volta
    expect(rodada1).toHaveLength(5); // + 3 marcadores de bye (auto-confronto)
    expect(reais1.map((p) => p.data)).toEqual(["2027-02-01", "2027-02-08"]);

    const depoisFase0 = await jogarFaseDaCopaGenerica(
      repositorios,
      obterBanco,
      escalacaoDoClube,
      CONFIG,
      {
        temporadaId,
        indiceFase: 0,
        participantesOrdenados: participantes,
        clubeDoTreinador: 1,
        seedBase: 42,
      },
    );
    expect(depoisFase0.vencedores).toHaveLength(4);
    expect(depoisFase0.vencedores[0]).toBe(1); // bye do seed 1
    const rodada2 = await repositorios.partidas.listarDaRodada(temporadaId, 2);
    expect(rodada2).toHaveLength(4); // semifinais ida e volta

    // Semifinal do treinador (clube 1) fica pendente para a 2D: nada de final agendada.
    const pendente = await jogarFaseDaCopaGenerica(
      repositorios,
      obterBanco,
      escalacaoDoClube,
      CONFIG,
      {
        temporadaId,
        indiceFase: 1,
        participantesOrdenados: participantes,
        clubeDoTreinador: 1,
        seedBase: 42,
      },
    );
    expect(pendente.vencedores).toHaveLength(1); // só a outra semifinal
    expect(await repositorios.partidas.listarDaRodada(temporadaId, 3)).toHaveLength(0);

    // Jogando tudo em modo rápido (inclusive a do treinador), a final agenda e sai o campeão.
    const depoisFase1 = await jogarFaseDaCopaGenerica(
      repositorios,
      obterBanco,
      escalacaoDoClube,
      CONFIG,
      {
        temporadaId,
        indiceFase: 1,
        participantesOrdenados: participantes,
        clubeDoTreinador: null,
        seedBase: 42,
      },
    );
    expect(depoisFase1.vencedores).toHaveLength(2);
    const rodada3 = await repositorios.partidas.listarDaRodada(temporadaId, 3);
    expect(rodada3).toHaveLength(1); // final única

    const fim = await jogarFaseDaCopaGenerica(repositorios, obterBanco, escalacaoDoClube, CONFIG, {
      temporadaId,
      indiceFase: 2,
      participantesOrdenados: participantes,
      clubeDoTreinador: null,
      seedBase: 42,
    });
    expect(participantes).toContain(fim.campeao);
    expect(fim.campeao).not.toBeNull();

    // Título registrado na final (8.2B-4): campeão da copa 2027.
    const titulos = criarTituloRepositorio(obterBanco);
    expect(await titulos.listarDoClube(fim.campeao!)).toEqual([
      expect.objectContaining({ competicaoId, temporadaId, ano: 2027 }),
    ]);
  });

  it("relê cada elenco uma vez por fase, mesmo nas pernas de ida e volta (8.7-1)", async () => {
    const { obterBanco, repositorios, temporadaId, escalacaoDoClube } = await preparar();
    let leituras = 0;
    const contada: EscalacaoDoClube = async (clubeId) => {
      leituras += 1;
      return escalacaoDoClube(clubeId);
    };
    const participantes = [1, 2, 3, 4, 5];

    await agendarPrimeiraFaseDaCopa(repositorios, temporadaId, participantes, CONFIG);
    for (let indiceFase = 0; indiceFase < 3; indiceFase++) {
      await jogarFaseDaCopaGenerica(repositorios, obterBanco, contada, CONFIG, {
        temporadaId,
        indiceFase,
        participantesOrdenados: participantes,
        clubeDoTreinador: null,
        seedBase: 42,
      });
    }

    // Sem cache seriam ~20 leituras (2 por partida + 2 por decisão, por fase);
    // com cache por fase: 2 (fase 0: só 4×5 joga) + 4 (semis) + 2 (final).
    expect(leituras).toBeLessThanOrEqual(8);
  });
});
