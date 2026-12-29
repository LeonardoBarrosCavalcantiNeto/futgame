import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "./banco-de-teste";
import { criarPatrocinioRepositorio } from "./repositorios/patrocinio-repositorio";
import {
  lancarPatrocinioMensal,
  repararPatrocinios,
  renovarPatrocinio,
  renovarPatrociniosVencidos,
} from "./servico-financas";

async function clubeComBanco(nome: string, reputacao: number) {
  const banco = await criarBancoDeTeste();
  const r = await banco.execute(
    `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
     VALUES ($1, $2, $3, $4, $5, null)`,
    [nome, nome.slice(0, 3).toUpperCase(), "#ff0000", "#ffffff", reputacao],
  );
  return { banco, clubeId: r.lastInsertId as number };
}

describe("patrocínios detalhados (9.19)", () => {
  it("lançamento usa o valor do contrato vigente; sem contrato, fórmula", async () => {
    const { banco, clubeId } = await clubeComBanco("Patro FC", 50);
    await renovarPatrocinio(banco, clubeId, 123000, "2027-01-01", "2029-12-31");

    const valor = await lancarPatrocinioMensal(banco, clubeId, "2027-03-31");
    expect(valor).toBe(123000);

    // Contrato vencido: cai na fórmula (rep. 50 = 50 mil).
    await renovarPatrocinio(banco, clubeId, 123000, "2025-01-01", "2026-12-31");
    const valorVencido = await lancarPatrocinioMensal(banco, clubeId, "2027-03-31");
    expect(valorVencido).toBe(50000);
  });

  it("backfill cria contrato para clube sem, e é idempotente", async () => {
    const { banco, clubeId } = await clubeComBanco("Sem Patro FC", 70);
    expect(
      await criarPatrocinioRepositorio(async () => banco).buscarDoClube(clubeId, banco),
    ).toBeNull();

    expect(await repararPatrocinios(banco, [clubeId], "2027-01-01")).toBe(1);
    expect(await repararPatrocinios(banco, [clubeId], "2027-01-01")).toBe(0);

    // patrocinioMensal(70) = 50000 × 1,24 = 62 mil.
    const contrato = await criarPatrocinioRepositorio(async () => banco).buscarDoClube(
      clubeId,
      banco,
    );
    expect(contrato).toMatchObject({
      valorMensal: 62000,
      dataInicio: "2027-01-01",
      dataFim: "2029-12-31",
    });
  });

  it("renovação dos vencidos: campeão recebe mais que a lanterna; vigente fica", async () => {
    const { banco, clubeId: campeaoId } = await clubeComBanco("Campeao FC", 70);
    const { clubeId: lanternaId } = await clubeComBanco("Lanterna FC", 70);
    // Lanterna precisa existir no MESMO banco: recria nele.
    const lanterna = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES ('Lanterna FC', 'LAN', '#0000ff', '#ffffff', 70, null)`,
    );
    const lanternaNoMesmoBanco = lanterna.lastInsertId as number;
    void lanternaId;

    await renovarPatrocinio(banco, campeaoId, 100000, "2026-01-01", "2026-12-31");
    await renovarPatrocinio(banco, lanternaNoMesmoBanco, 100000, "2026-01-01", "2026-12-31");
    // Um terceiro com contrato vigente: não é tocado.
    const vigente = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES ('Vigente FC', 'VIG', '#00ff00', '#ffffff', 70, null)`,
    );
    const vigenteId = vigente.lastInsertId as number;
    await renovarPatrocinio(banco, vigenteId, 100000, "2027-01-01", "2029-12-31");

    const posicoes = new Map([
      [campeaoId, { posicao: 1, total: 20 }],
      [lanternaNoMesmoBanco, { posicao: 20, total: 20 }],
    ]);
    const reputacoes = new Map([
      [campeaoId, 70],
      [lanternaNoMesmoBanco, 70],
      [vigenteId, 70],
    ]);
    expect(await renovarPatrociniosVencidos(banco, posicoes, reputacoes, 2027)).toBe(2);

    const repositorio = criarPatrocinioRepositorio(async () => banco);
    // patrocinioMensal(70) = 62 mil: campeão ×1,2 = 74,4 mil (74 mil arredondado); lanterna ×0,9 = 55,8 mil (56 mil).
    expect((await repositorio.buscarDoClube(campeaoId, banco))?.valorMensal).toBe(74000);
    expect((await repositorio.buscarDoClube(lanternaNoMesmoBanco, banco))?.valorMensal).toBe(56000);
    expect((await repositorio.buscarDoClube(vigenteId, banco))?.valorMensal).toBe(100000);
    expect((await repositorio.buscarDoClube(vigenteId, banco))?.dataFim).toBe("2029-12-31");
  });
});
