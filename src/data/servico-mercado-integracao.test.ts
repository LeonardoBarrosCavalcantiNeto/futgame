import { describe, expect, it } from "vitest";
import { criarCalendarioDaTemporada } from "../core/calendario/calendario-temporada";
import { escalacaoDeIds } from "../engine/escalacao-de";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { emprestarJogador } from "./servico-emprestimo";
import { fecharContratacao, venderJogador } from "./servico-mercado";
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
  const meuId = await clube("Meu FC", 500000);
  const vendedorId = await clube("Vende FC", 100000);
  const ricoId = await clube("Rico FC", 1000000);

  const contratos = criarContratoRepositorio(obterBanco);
  async function jogador(
    nome: string,
    clubeId: number,
    fimContrato = "2029-01-01",
  ): Promise<number> {
    const inserido = await banco.execute(
      `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nome, "2000-01-01", "Brasil", "ATA", "D", 85],
    );
    const id = inserido.lastInsertId as number;
    await banco.execute(
      `INSERT INTO atributos_jogador
         (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
       VALUES ($1, 70, 70, 70, 70, 70, 70)`,
      [id],
    );
    await contratos.criarContrato(id, clubeId, 1000, "2027-01-01", fimContrato);
    return id;
  }

  const craqueId = await jogador("Craque", vendedorId);
  const meuJogadorId = await jogador("DaCasa", meuId);
  const emprestavelId = await jogador("Emprestavel", meuId, "2029-06-01");

  const calendario = criarCalendarioDaTemporada(2027, 38);
  const temporadas: TemporadaIniciada[] = [
    {
      competicao: { id: compId, nome: "Série A", tipo: "LIGA", nivel: 1 },
      temporada: { id: 1, competicaoId: compId, ano: 2027, status: "EM_ANDAMENTO" },
      calendario,
    },
  ];

  const idsDoElenco = async (clubeId: number) =>
    (await jogadorRepositorio.listarPorClube(clubeId, banco)).map((j) => j.id);

  return {
    banco,
    meuId,
    vendedorId,
    ricoId,
    craqueId,
    meuJogadorId,
    emprestavelId,
    temporadas,
    idsDoElenco,
  };
}

describe("integração mercado × elenco", () => {
  it("contratado entra no meu elenco e sai do vendedor", async () => {
    const { banco, meuId, vendedorId, craqueId, temporadas, idsDoElenco } = await preparar();

    await fecharContratacao(banco, temporadas, {
      jogadorId: craqueId,
      clubeCompradorId: meuId,
      valor: 100000,
      salario: 2000,
      dataInicio: "2027-02-01",
      dataFim: "2029-02-01",
    });

    expect(await idsDoElenco(meuId)).toContain(craqueId);
    expect(await idsDoElenco(vendedorId)).not.toContain(craqueId);
  });

  it("vendido sai do meu elenco e entra no clube mais rico", async () => {
    const { banco, meuId, ricoId, meuJogadorId, temporadas, idsDoElenco } = await preparar();

    const resultado = await venderJogador(banco, temporadas, {
      jogadorId: meuJogadorId,
      clubeVendedorId: meuId,
      valor: 100000,
      salario: 2000,
      dataInicio: "2027-02-01",
      dataFim: "2029-02-01",
    });

    expect(resultado.clubeCompradorId).toBe(ricoId);
    expect(await idsDoElenco(meuId)).not.toContain(meuJogadorId);
    expect(await idsDoElenco(ricoId)).toContain(meuJogadorId);
  });

  it("emprestado sai da origem, entra no destino e quebra a escalação salva (fallback remonta)", async () => {
    const { banco, meuId, ricoId, emprestavelId, temporadas, idsDoElenco } = await preparar();

    await emprestarJogador(banco, temporadas, {
      jogadorId: emprestavelId,
      clubeOrigemId: meuId,
      clubeDestinoId: ricoId,
      meses: 12,
      opcaoDeCompra: false,
      valorOpcao: null,
      salario: 1500,
      dataInicio: "2027-02-01",
    });

    expect(await idsDoElenco(meuId)).not.toContain(emprestavelId);
    expect(await idsDoElenco(ricoId)).toContain(emprestavelId);

    // A escalação salva que continha o emprestado não resolve mais contra o
    // elenco atual — é esse erro que faz o serviço remontar automaticamente.
    const elencoAtual = await jogadorRepositorio.listarPorClube(meuId, banco);
    expect(() =>
      escalacaoDeIds(elencoAtual, {
        clubeId: meuId,
        formacao: "4-3-3",
        titulares: [emprestavelId],
        reservas: [],
      }),
    ).toThrow();
  });

  it("jogador emprestado não pode ser comprado no meio do empréstimo", async () => {
    const { banco, meuId, vendedorId, ricoId, craqueId, temporadas } = await preparar();

    await emprestarJogador(banco, temporadas, {
      jogadorId: craqueId,
      clubeOrigemId: vendedorId,
      clubeDestinoId: ricoId,
      meses: 12,
      opcaoDeCompra: false,
      valorOpcao: null,
      salario: 1500,
      dataInicio: "2027-02-01",
    });

    await expect(
      fecharContratacao(banco, temporadas, {
        jogadorId: craqueId,
        clubeCompradorId: meuId,
        valor: 100000,
        salario: 2000,
        dataInicio: "2027-02-15",
        dataFim: "2029-02-15",
      }),
    ).rejects.toThrow(/emprestado/);
  });
});
