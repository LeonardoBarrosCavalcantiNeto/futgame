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
});
