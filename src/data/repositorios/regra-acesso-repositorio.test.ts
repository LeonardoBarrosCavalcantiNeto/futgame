import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarRegraAcessoRepositorio } from "./regra-acesso-repositorio";

/** regras_acesso_rebaixamento referencia temporadas — a base precisa de uma. */
async function prepararBase() {
  const banco = await criarBancoDeTeste();
  await banco.execute("INSERT INTO competicoes (id, nome, tipo) VALUES (1, 'Série A', 'LIGA')");
  await banco.execute(
    "INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (1, 1, 2027, 'EM_ANDAMENTO')",
  );
  return banco;
}

describe("criarRegraAcessoRepositorio (8.3)", () => {
  it("congela a regra da temporada e lê de volta", async () => {
    const banco = await prepararBase();
    const regras = criarRegraAcessoRepositorio(async () => banco);

    await regras.materializar({
      temporadaId: 1,
      promovidosDiretos: 4,
      rebaixadosDiretos: 4,
      participantesPlayoffAcesso: 0,
      participantesPlayoffPermanencia: 0,
    });

    expect(await regras.buscar(1)).toEqual({
      temporadaId: 1,
      promovidosDiretos: 4,
      rebaixadosDiretos: 4,
      participantesPlayoffAcesso: 0,
      participantesPlayoffPermanencia: 0,
    });
    expect(await regras.buscar(99)).toBeNull();
  });

  it("re-materializar a mesma temporada não sobrescreve a regra congelada", async () => {
    const banco = await prepararBase();
    const regras = criarRegraAcessoRepositorio(async () => banco);

    await regras.materializar({
      temporadaId: 1,
      promovidosDiretos: 4,
      rebaixadosDiretos: 4,
      participantesPlayoffAcesso: 0,
      participantesPlayoffPermanencia: 0,
    });
    await regras.materializar({
      temporadaId: 1,
      promovidosDiretos: 2,
      rebaixadosDiretos: 2,
      participantesPlayoffAcesso: 0,
      participantesPlayoffPermanencia: 0,
    });

    // INSERT OR IGNORE: o regulamento com que a temporada nasceu é o que fica.
    expect(await regras.buscar(1)).toMatchObject({
      promovidosDiretos: 4,
      rebaixadosDiretos: 4,
    });
  });
});
