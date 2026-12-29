import { describe, expect, it } from "vitest";
import { criarCalendarioDaTemporada } from "../core/calendario/calendario-temporada";
import { criarBancoDeTeste } from "./banco-de-teste";
import { fecharContratacao } from "./servico-mercado";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import type { TemporadaIniciada } from "./servico-temporada";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;

  const comp = await banco.execute(
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
    ["Série A", "LIGA", 1],
  );
  const compId = comp.lastInsertId as number;

  async function clube(nome: string, orcamento: number): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id, orcamento_transferencias)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", 70, compId, orcamento],
    );
    return r.lastInsertId as number;
  }

  const vendedorId = await clube("Vende FC", 100000);
  const compradorId = await clube("Compra FC", 500000);

  const jogador = await banco.execute(
    `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Craque", "2000-01-01", "Brasil", "ATA", "D", 90],
  );
  const jogadorId = jogador.lastInsertId as number;

  const contratos = criarContratoRepositorio(obterBanco);
  await contratos.criarContrato(jogadorId, vendedorId, 1000, "2027-01-01", "2028-01-01");

  const calendario = criarCalendarioDaTemporada(2027, 38);
  const temporada: TemporadaIniciada = {
    competicao: { id: compId, nome: "Série A", tipo: "LIGA", nivel: 1 },
    temporada: { id: 1, competicaoId: compId, ano: 2027, status: "EM_ANDAMENTO" },
    calendario,
  };

  return { banco, contratos, vendedorId, compradorId, jogadorId, temporadas: [temporada] };
}

describe("fecharContratacao", () => {
  it("transfere, debita/credita orçamento e registra nas finanças", async () => {
    const { banco, contratos, vendedorId, compradorId, jogadorId, temporadas } = await preparar();

    const resultado = await fecharContratacao(banco, temporadas, {
      jogadorId,
      clubeCompradorId: compradorId,
      valor: 200000,
      salario: 5000,
      dataInicio: "2027-02-01", // dentro da janela (1/jan–31/mar)
      dataFim: "2029-02-01",
    });

    expect(resultado.clubeVendedorId).toBe(vendedorId);
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      clubeId: compradorId,
      salario: 5000,
    });
    expect((await clubeRepositorio.buscarPorId(compradorId, banco))?.orcamentoTransferencias).toBe(
      300000,
    );
    expect((await clubeRepositorio.buscarPorId(vendedorId, banco))?.orcamentoTransferencias).toBe(
      300000,
    );

    const linhas = await banco.select<{ tipo: string; categoria: string }[]>(
      "SELECT tipo, categoria FROM financas ORDER BY id",
    );
    expect(linhas).toEqual([
      { tipo: "DESPESA", categoria: "TRANSFERENCIA" },
      { tipo: "RECEITA", categoria: "TRANSFERENCIA" },
    ]);
  });

  it("recusa contratar com o elenco cheio (teto global de 30), sem mexer em nada", async () => {
    const { banco, contratos, vendedorId, compradorId, jogadorId, temporadas } = await preparar();

    // Enche o comprador até o teto: jogador + atributos + contrato ativo.
    for (let i = 0; i < 30; i++) {
      const j = await banco.execute(
        `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [`Reserva ${i}`, "2001-01-01", "Brasil", "VOL", "D", 70],
      );
      const id = j.lastInsertId as number;
      await banco.execute(
        `INSERT INTO atributos_jogador
           (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
         VALUES ($1, 50, 50, 50, 50, 50, 50)`,
        [id],
      );
      await contratos.criarContrato(id, compradorId, 1000, "2027-01-01", "2028-01-01");
    }

    await expect(
      fecharContratacao(banco, temporadas, {
        jogadorId,
        clubeCompradorId: compradorId,
        valor: 1000,
        salario: 1000,
        dataInicio: "2027-02-01",
        dataFim: "2029-02-01",
      }),
    ).rejects.toThrow(/Elenco cheio/);

    // Nada mudou: o craque segue no vendedor.
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      clubeId: vendedorId,
    });
  });

  it("recusa fora da janela e sem saldo, sem mexer em nada", async () => {
    const { banco, contratos, vendedorId, compradorId, jogadorId, temporadas } = await preparar();

    await expect(
      fecharContratacao(banco, temporadas, {
        jogadorId,
        clubeCompradorId: compradorId,
        valor: 1000,
        salario: 1000,
        dataInicio: "2027-05-01", // fora da janela
        dataFim: "2029-05-01",
      }),
    ).rejects.toThrow();

    await expect(
      fecharContratacao(banco, temporadas, {
        jogadorId,
        clubeCompradorId: compradorId,
        valor: 999999999,
        salario: 1000,
        dataInicio: "2027-02-01",
        dataFim: "2029-02-01",
      }),
    ).rejects.toThrow();

    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      clubeId: vendedorId,
    });
  });
});
