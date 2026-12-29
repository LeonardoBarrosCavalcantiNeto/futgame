import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { assinarPreContrato, expirarContratosVencidos } from "./servico-mercado";

async function preparar(fimContrato = "2027-07-31") {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;

  const comp = await banco.execute(
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ('Série A', 'LIGA', 1)",
  );
  const compId = comp.lastInsertId as number;

  async function clube(nome: string): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id, orcamento_transferencias)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", 70, compId, 0],
    );
    return r.lastInsertId as number;
  }
  const meuClubeId = await clube("Meu FC");
  const donoId = await clube("Dono FC");

  const jogador = await banco.execute(
    `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Alvo", "2000-01-01", "Brasil", "ATA", "D", 85],
  );
  const jogadorId = jogador.lastInsertId as number;
  const contratos = criarContratoRepositorio(obterBanco);
  await contratos.criarContrato(jogadorId, donoId, 5000, "2027-01-01", fimContrato);

  const assinar = (clubeId: number, salario = 9000, dataAtual = "2027-02-01") =>
    assinarPreContrato(banco, { jogadorId, clubeId, salario, dataAtual });

  return { banco, contratos, meuClubeId, donoId, jogadorId, assinar };
}

describe("pré-contrato (9.15)", () => {
  it("assina nos últimos 6 meses: nasce inativo com início no fim do atual", async () => {
    const { contratos, meuClubeId, donoId, jogadorId, assinar } = await preparar();

    const pre = await assinar(meuClubeId);

    expect(pre).toMatchObject({
      clubeId: meuClubeId,
      salario: 9000,
      dataInicio: "2027-07-31",
      dataFim: "2029-07-31",
    });
    // O vínculo atual continua valendo até lá.
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({ clubeId: donoId });
    expect(await contratos.buscarPreContrato(jogadorId, "2027-07-31")).toMatchObject({
      id: pre.id,
      clubeId: meuClubeId,
    });
  });

  it("recusa contrato longo, próprio clube e pré duplicado", async () => {
    const longo = await preparar("2029-12-31");
    await expect(longo.assinar(longo.meuClubeId)).rejects.toThrow(/últimos 6 meses/);
    expect(await longo.contratos.buscarPreContrato(longo.jogadorId, "2029-12-31")).toBeNull();

    const proprio = await preparar();
    await expect(proprio.assinar(proprio.donoId)).rejects.toThrow(/já pertence/);

    const duplicado = await preparar();
    await duplicado.assinar(duplicado.meuClubeId);
    await expect(duplicado.assinar(duplicado.meuClubeId)).rejects.toThrow(/pré-contrato assinado/);
  });

  it("na expiração, o pré assume automaticamente (e reexecutar é não-op)", async () => {
    const { banco, contratos, meuClubeId, jogadorId, assinar } = await preparar();
    await assinar(meuClubeId);

    // No dia do fim o contrato atual ainda vale (regra da 8.6).
    expect(await expirarContratosVencidos(banco, "2027-07-31")).toBe(0);
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({ salario: 5000 });

    expect(await expirarContratosVencidos(banco, "2027-08-01")).toBe(1);
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      clubeId: meuClubeId,
      salario: 9000,
    });
    expect(await expirarContratosVencidos(banco, "2027-08-01")).toBe(0);
  });
});
