import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { abrirCopaDoAno } from "./servico-copa";
import { criarRepositoriosDaTemporada } from "./servico-temporada";

describe("abrirCopaDoAno", () => {
  it("cria a Copa e agenda a 1ª fase da Série B (10 jogos), idempotente", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));

    const repositorios = criarRepositoriosDaTemporada(obterBanco);

    const primeira = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(primeira).not.toBeNull();
    const partidas = await repositorios.partidas.listarDaTemporada(primeira!.temporadaId);
    expect(partidas).toHaveLength(10);

    const deNovo = await abrirCopaDoAno(repositorios, 2027, 42);
    expect(deNovo?.temporadaId).toBe(primeira!.temporadaId);
    expect(await repositorios.partidas.listarDaTemporada(primeira!.temporadaId)).toHaveLength(10);
  });
});
