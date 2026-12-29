import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarContratoRepositorio } from "./repositorios/contrato-repositorio";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { salvarJogo } from "./servico-jogo";
import { dispensarDaBase, gerarBaseDoAno, listarBaseDoClube, promoverDaBase } from "./servico-base";
import { ativarSlot } from "./db";

async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;
  const comp = await banco.execute(
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ('Série A', 'LIGA', 1)",
  );
  const compId = comp.lastInsertId as number;
  async function clube(nome: string, reputacao: number): Promise<number> {
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", reputacao, compId],
    );
    return r.lastInsertId as number;
  }
  const meuClubeId = await clube("Meu FC", 70);
  const outroId = await clube("Outro FC", 50);

  async function jogadorComContrato(nome: string, clubeId: number): Promise<number> {
    const j = await banco.execute(
      `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nome, "2000-01-01", "Brasil", "MC", "D", 80],
    );
    const id = j.lastInsertId as number;
    await banco.execute(
      `INSERT INTO atributos_jogador
         (jogador_id, ritmo, finalizacao, passe, drible, defesa, fisico)
       VALUES ($1, 70, 70, 70, 70, 50, 70)`,
      [id],
    );
    await criarContratoRepositorio(obterBanco).criarContrato(
      id,
      clubeId,
      5000,
      "2027-01-01",
      "2029-01-01",
    );
    return id;
  }
  // 11 titulares para o teto 30 não atrapalhar e a escalação ser montável.
  const elencoIds: number[] = [];
  for (let i = 0; i < 11; i++) elencoIds.push(await jogadorComContrato(`Titular ${i}`, meuClubeId));

  return { banco, meuClubeId, outroId, elencoIds };
}

describe("base do clube (9.18)", () => {
  it("gera 2 jovens por clube na virada, idempotente na retomada", async () => {
    const { banco, meuClubeId, outroId } = await preparar();
    const clubes = [
      { id: meuClubeId, reputacao: 70 },
      { id: outroId, reputacao: 50 },
    ];

    expect(await gerarBaseDoAno(banco, clubes, 2028)).toBe(4);
    // Retomada (mesma chamada): a guarda por faixa de nascimento não duplica.
    expect(await gerarBaseDoAno(banco, clubes, 2028)).toBe(0);

    const minhaBase = await listarBaseDoClube(banco, meuClubeId);
    expect(minhaBase).toHaveLength(2);
    for (const jovem of minhaBase) {
      expect(jovem.contrato).toBeNull(); // sem contrato: não está no elenco
      expect(jovem.origem).toBe("gerado");
      const idade = 2028 - Number(jovem.dataNascimento.slice(0, 4));
      expect(idade).toBeGreaterThanOrEqual(15);
      expect(idade).toBeLessThanOrEqual(18);
    }
    // Livres do mercado não mostram base (pertence ao clube).
    expect((await jogadorRepositorio.listarLivres(banco)).map((j) => j.id)).not.toContain(
      minhaBase[0]!.id,
    );
  });

  it("promover cria o contrato, tira da base e põe no elenco", async () => {
    const { banco, meuClubeId } = await preparar();
    await gerarBaseDoAno(banco, [{ id: meuClubeId, reputacao: 70 }], 2028);
    const [jovem] = await listarBaseDoClube(banco, meuClubeId);
    expect(jovem).toBeTruthy();

    await promoverDaBase(banco, meuClubeId, jovem!.id, "2028-01-01");

    expect(await listarBaseDoClube(banco, meuClubeId)).toHaveLength(1);
    const promovido = await jogadorRepositorio.buscarPorId(jovem!.id, banco);
    expect(promovido?.contrato).toMatchObject({ clubeId: meuClubeId });
    expect((await jogadorRepositorio.listarPorClube(meuClubeId, banco)).map((j) => j.id)).toContain(
      jovem!.id,
    );
    await expect(promoverDaBase(banco, meuClubeId, jovem!.id, "2028-01-01")).rejects.toThrow(
      /não está na base/,
    );
  });

  it("dispensar apaga o jovem", async () => {
    const { banco, meuClubeId } = await preparar();
    await gerarBaseDoAno(banco, [{ id: meuClubeId, reputacao: 70 }], 2028);
    const [jovem] = await listarBaseDoClube(banco, meuClubeId);

    await dispensarDaBase(banco, jovem!.id);

    expect(await listarBaseDoClube(banco, meuClubeId)).toHaveLength(1);
    expect(await jogadorRepositorio.buscarPorId(jovem!.id, banco)).toBeNull();
  });

  it("não promove jogador da base de outro clube", async () => {
    const { banco, meuClubeId, outroId } = await preparar();
    await gerarBaseDoAno(banco, [{ id: outroId, reputacao: 50 }], 2028);
    const [jovem] = await listarBaseDoClube(banco, outroId);

    await expect(promoverDaBase(banco, meuClubeId, jovem!.id, "2028-01-01")).rejects.toThrow(
      /não está na base/,
    );
  });
});

void salvarJogo;
void ativarSlot;
