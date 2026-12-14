import { describe, expect, it } from "vitest";
import { criarCalendarioDaTemporada } from "../core/calendario/calendario-temporada";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { criarEmprestimoRepositorio } from "./repositorios/emprestimo-repositorio";
import { clubeRepositorio } from "./repositorios/clube-repositorio";
import { emprestarJogador, executarOpcaoDeCompra } from "./servico-emprestimo";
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
  const origemId = await clube("Origem FC", 100000);
  const destinoId = await clube("Destino FC", 1000000);

  const jogador = await banco.execute(
    `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    ["Emprestado", "2000-01-01", "Brasil", "ATA", "D", 90],
  );
  const jogadorId = jogador.lastInsertId as number;

  const contratos = criarContratoRepositorio(obterBanco);
  await contratos.criarContrato(jogadorId, origemId, 1000, "2027-01-01", "2029-01-01");

  const calendario = criarCalendarioDaTemporada(2027, 38);
  const temporadas: TemporadaIniciada[] = [
    {
      competicao: { id: compId, nome: "Série A", tipo: "LIGA", nivel: 1 },
      temporada: { id: 1, competicaoId: compId, ano: 2027, status: "EM_ANDAMENTO" },
      calendario,
    },
  ];

  return {
    banco,
    contratos,
    emprestimos: criarEmprestimoRepositorio(obterBanco),
    origemId,
    destinoId,
    jogadorId,
    temporadas,
  };
}

describe("empréstimos", () => {
  it("empresta por 12 meses com opção; executar compra paga o valor acertado", async () => {
    const { banco, contratos, origemId, destinoId, jogadorId, temporadas } = await preparar();

    const { emprestimoId, dataFim } = await emprestarJogador(banco, temporadas, {
      jogadorId,
      clubeOrigemId: origemId,
      clubeDestinoId: destinoId,
      meses: 12,
      opcaoDeCompra: true,
      valorOpcao: 300000,
      salario: 2000,
      dataInicio: "2027-02-01",
    });
    expect(dataFim).toBe("2028-01-27");
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      clubeId: destinoId,
      salario: 2000,
    });

    const resultado = await executarOpcaoDeCompra(banco, emprestimoId, "2028-01-27");
    expect(resultado).toBe("executado");
    expect((await clubeRepositorio.buscarPorId(destinoId, banco))?.orcamentoTransferencias).toBe(
      700000,
    );
    expect((await clubeRepositorio.buscarPorId(origemId, banco))?.orcamentoTransferencias).toBe(
      400000,
    );
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      clubeId: destinoId,
    });
  });

  it("sem opção (ou sem saldo), devolve à origem no fim", async () => {
    const { banco, contratos, origemId, destinoId, jogadorId, temporadas } = await preparar();

    const { emprestimoId } = await emprestarJogador(banco, temporadas, {
      jogadorId,
      clubeOrigemId: origemId,
      clubeDestinoId: destinoId,
      meses: 6,
      opcaoDeCompra: false,
      valorOpcao: null,
      salario: 1500,
      dataInicio: "2027-02-01",
    });

    const resultado = await executarOpcaoDeCompra(banco, emprestimoId, "2027-07-30");
    expect(resultado).toBe("devolvido");
    expect(await contratos.buscarAtivoDoJogador(jogadorId)).toMatchObject({
      clubeId: origemId,
    });
  });
});
