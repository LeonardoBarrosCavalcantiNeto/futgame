import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { abrirCopaDoAno } from "./servico-copa";
import { criarRepositoriosDaTemporada } from "./servico-temporada";

describe("abrirCopaDoAno (genérica)", () => {
  it("40 clubes entram com byes para a Série A e a matemática fecha (16 confrontos reais)", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));

    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const primeira = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(primeira).not.toBeNull();

    // Série A = ids 1..20, Série B = ids 21..40 no pack de desenvolvimento.
    // Entrada escalonada: as 24 melhores sementes (A inteira + 4 da B mais
    // bem ordenadas na chave) recebem bye (persistido como marcador
    // auto-confronto); jogam 16 clubes em 8 confrontos reais.
    const partidas = await repositorios.partidas.listarDaTemporada(primeira!.temporadaId);
    const reais = partidas.filter((p) => p.mandanteId !== p.visitanteId);
    expect(reais).toHaveLength(8);
    expect(partidas.length).toBe(32); // 8 reais + 24 marcadores de bye
    expect(new Set(reais.map((p) => p.data)).size).toBe(1); // jogo único na preliminar
    const quemJoga = new Set(reais.flatMap((p) => [p.mandanteId, p.visitanteId]));
    expect(quemJoga.size).toBe(16);
    // Nenhum clube da Série A joga a preliminar (todos com bye).
    expect([...quemJoga].every((id) => id > 20)).toBe(true);

    const deNovo = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(deNovo?.temporadaId).toBe(primeira!.temporadaId);
    expect(await repositorios.partidas.listarDaTemporada(primeira!.temporadaId)).toHaveLength(32);
  });

  it("copa nacional declarada no pack: só a Série B joga a preliminar e a Série A entra na chave", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    const pack = structuredClone(gerarPackDesenvolvimento(1));
    pack.competicoes.push({
      nome: "Copa Dev Nacional",
      tipo: "COPA",
      nivel: null,
      formatoId: "copa-nacional",
      etapas: [
        {
          id: "mata-mata",
          nome: "Mata-mata",
          tipo: "mata-mata",
          sequencia: 1,
          partidasPorConfronto: 1,
          mandoInvertido: false,
          quantidadeParticipantes: 40,
          pontosVitoria: 3,
          pontosEmpate: 1,
          pontosDerrota: 0,
        },
      ],
    });
    await importarPackNoBanco(banco, pack);

    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const aberta = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(aberta).not.toBeNull();

    // Entrada tardia (A, 20 clubes) + 20 da B: chave de 32 exige 12 sobreviventes
    // da preliminar — 8 confrontos na B (16 jogam, 4 melhores da B com bye).
    const partidas = await repositorios.partidas.listarDaTemporada(aberta!.temporadaId);
    const reais = partidas.filter((p) => p.mandanteId !== p.visitanteId);
    expect(reais).toHaveLength(8);
    expect(partidas.length).toBe(12); // 8 reais + 4 marcadores de bye da preliminar
    const quemJoga = new Set(reais.flatMap((p) => [p.mandanteId, p.visitanteId]));
    expect(quemJoga.size).toBe(16);
    expect([...quemJoga].every((id) => id > 20)).toBe(true); // ninguém da A na preliminar

    const deNovo = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(deNovo?.temporadaId).toBe(aberta!.temporadaId);
    expect(await repositorios.partidas.listarDaTemporada(aberta!.temporadaId)).toHaveLength(12);
  });
});
