import { describe, expect, it } from "vitest";
import { criarCalendarioDaTemporada } from "../core/calendario/calendario-temporada";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import {
  aceitarProposta,
  gerarPropostasDaJanela,
  listarPropostasPendentes,
  recusarProposta,
  sinalizarVenda,
} from "./servico-propostas";
import type { TemporadaIniciada } from "./servico-temporada";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;

  const comp = await banco.execute(
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ('Série A', 'LIGA', 1)",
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
  const meuClubeId = await clube("Meu FC", 0);
  const cpuId = await clube("Rico FC", 999999999);

  const contratos = criarContratoRepositorio(obterBanco);
  async function jogador(nome: string): Promise<number> {
    const j = await banco.execute(
      `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nome, "2000-01-01", "Brasil", "ATA", "D", 85],
    );
    const id = j.lastInsertId as number;
    await banco.execute(
      `INSERT INTO atributos_jogador
         (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
       VALUES ($1, 80, 85, 70, 80, 40, 75)`,
      [id],
    );
    await contratos.criarContrato(id, meuClubeId, 5000, "2027-01-01", "2029-12-31");
    return id;
  }
  const craqueId = await jogador("Craque");
  const reservaId = await jogador("Reserva");

  const calendario = criarCalendarioDaTemporada(2027, 38);
  const temporada: TemporadaIniciada = {
    competicao: { id: compId, nome: "Série A", tipo: "LIGA", nivel: 1 },
    temporada: { id: 1, competicaoId: compId, ano: 2027, status: "EM_ANDAMENTO" },
    calendario,
  };

  return { banco, contratos, meuClubeId, cpuId, craqueId, reservaId, temporadas: [temporada] };
}

const JANELA = "2027-02-01"; // dentro de 1/jan–31/mar

describe("propostas da CPU (9.14)", () => {
  it("sinalizar para vender gera proposta na janela; reabrir não duplica", async () => {
    const { banco, meuClubeId, craqueId } = await preparar();
    await sinalizarVenda(banco, craqueId, true);

    expect(await gerarPropostasDaJanela(banco, meuClubeId, JANELA)).toBe(1);
    expect(await gerarPropostasDaJanela(banco, meuClubeId, JANELA)).toBe(0);

    const pendentes = await listarPropostasPendentes(banco, meuClubeId, JANELA);
    expect(pendentes).toHaveLength(1);
    expect(pendentes[0]).toMatchObject({
      jogadorId: craqueId,
      jogadorNome: "Craque",
      dataExpiracao: "2027-03-31",
    });
    expect(pendentes[0]!.clubeProponenteNome).toBe("Rico FC");
  });

  it("fora da janela não gera proposta", async () => {
    const { banco, meuClubeId, craqueId } = await preparar();
    await sinalizarVenda(banco, craqueId, true);
    expect(await gerarPropostasDaJanela(banco, meuClubeId, "2027-05-01")).toBe(0);
    expect(await listarPropostasPendentes(banco, meuClubeId, "2027-05-01")).toEqual([]);
  });

  it("aceitar tira o jogador do meu elenco e marca ACEITA; recusar mantém", async () => {
    const { banco, meuClubeId, craqueId, reservaId, temporadas } = await preparar();
    await sinalizarVenda(banco, craqueId, true);
    await sinalizarVenda(banco, reservaId, false);
    await gerarPropostasDaJanela(banco, meuClubeId, JANELA);
    const [proposta] = await listarPropostasPendentes(banco, meuClubeId, JANELA);
    expect(proposta).toBeTruthy();

    await aceitarProposta(banco, temporadas, proposta!.id, JANELA);
    const elenco = await jogadorRepositorio.listarPorClube(meuClubeId, banco);
    expect(elenco.map((j) => j.id)).not.toContain(craqueId);
    expect(await listarPropostasPendentes(banco, meuClubeId, JANELA)).toEqual([]);
    const aceita = await banco.select<{ status: string }[]>(
      "SELECT status FROM propostas WHERE id = $1",
      [proposta!.id],
    );
    expect(aceita[0]?.status).toBe("ACEITA");
    await expect(aceitarProposta(banco, temporadas, proposta!.id, JANELA)).rejects.toThrow(
      /não está mais pendente/,
    );
  });

  it("recusar marca RECUSADA e o contrato fica intacto", async () => {
    const { banco, contratos, meuClubeId, craqueId } = await preparar();
    await sinalizarVenda(banco, craqueId, true);
    await gerarPropostasDaJanela(banco, meuClubeId, JANELA);
    const [proposta] = await listarPropostasPendentes(banco, meuClubeId, JANELA);

    await recusarProposta(banco, proposta!.id);

    expect(await contratos.buscarAtivoDoJogador(craqueId)).toMatchObject({ clubeId: meuClubeId });
    const recusada = await banco.select<{ status: string }[]>(
      "SELECT status FROM propostas WHERE id = $1",
      [proposta!.id],
    );
    expect(recusada[0]?.status).toBe("RECUSADA");
  });

  it("pendente vencida expira na listagem", async () => {
    const { banco, meuClubeId, cpuId, craqueId } = await preparar();
    await banco.execute(
      `INSERT INTO propostas
         (jogador_id, clube_proponente_id, clube_destinatario_id, tipo, valor, salario,
          status, data_janela, data_expiracao, criada_em)
       VALUES ($1, $2, $3, 'TRANSFERENCIA', 100000, 1000, 'PENDENTE', '2027-01-01', '2027-03-31', '2027-02-01')`,
      [craqueId, cpuId, meuClubeId],
    );

    expect(await listarPropostasPendentes(banco, meuClubeId, "2027-04-15")).toEqual([]);
    const expirada = await banco.select<{ status: string }[]>("SELECT status FROM propostas");
    expect(expirada[0]?.status).toBe("EXPIRADA");
  });
});
