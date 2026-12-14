import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { abrirCopaDoAno } from "./servico-copa";
import { jogarFaseDaCopa } from "./servico-copa-jogo";
import { criarRepositoriosDaTemporada } from "./servico-temporada";

describe("copa: da 1ª fase às oitavas", () => {
  it("vencedores da B + Série A entram nas oitavas (30 clubes, 15 confrontos x2 jogos)", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));

    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const copa = await abrirCopaDoAno(repositorios, 2027, 42);
    if (!copa) throw new Error("Copa não criada.");

    // Clube do treinador fora da Copa neste teste: usa um id que não joga (sentinela).
    const { vencedores } = await jogarFaseDaCopa(
      repositorios,
      obterBanco,
      copa.temporadaId,
      "primeira",
      -1,
      42,
    );
    expect(vencedores).toHaveLength(10);

    const todas = await repositorios.partidas.listarDaTemporada(copa.temporadaId);
    const oitavas = todas.filter((p) => p.rodada === 2);
    expect(oitavas).toHaveLength(30); // 15 confrontos x ida e volta

    // Tem clube da Série A nas oitavas (ids 1..20 são da Série A no pack).
    expect(oitavas.some((p) => p.mandanteId <= 20 || p.visitanteId <= 20)).toBe(true);
  }, 120000);
});
