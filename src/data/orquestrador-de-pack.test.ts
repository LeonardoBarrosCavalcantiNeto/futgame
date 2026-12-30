import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import type { Pack } from "../core/pack/schema-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import type { Banco } from "./banco";
import type { ArquivosDoCatalogo } from "../core/competicoes/catalogo-dados";
import {
  ErroDeImportacao,
  importarPackOrquestrado,
  validarArquivosDoCatalogo,
  validarPackOrquestrado,
} from "./orquestrador-de-pack";

function arquivosMinimos(): ArquivosDoCatalogo {
  return {
    confederacoes: "id,nome\nconmebol,CONMEBOL\n",
    paises: "id,nome,confederacao_id\nbrasil,Brasil,conmebol\n",
    formatos:
      "id,nome,categoria,mecanismos,parametros,status,justificativa_status\nliga-turno-returno,Turno e returno,liga,round_robin,participantes;turnos,implementado,\n",
    competicoes:
      "id,nome,nome_curto,tipo,formato_id,pais_id,confederacao_id,organizador_id,genero,profissional,ativa,verificacao\nbr-a,Série A,A,liga,liga-turno-returno,brasil,conmebol,cbf,masculino,1,1,verificado\n",
    etapas:
      "id,competicao_id,nome,tipo,sequencia,partidas_por_confronto,mando_invertido,quantidade_participantes,pontos_vitoria,pontos_empate,pontos_derrota\nbr-a-regular,br-a,Regular,liga,1,2,1,20,3,1,0\n",
    grupos: "id,etapa_id,nome\n",
    desempates: "etapa_id,prioridade,criterio,escopo,direcao\nbr-a-regular,1,pontos,geral,desc\n",
    acesso:
      "competicao_id,promovidos_diretos,rebaixados_diretos,participantes_playoff_acesso,participantes_playoff_permanencia,verificacao,observacao\nbr-a,0,4,0,0,verificado,\n",
    classificacoes:
      "id,origem_competicao_id,origem_evento,destino_competicao_id,destino_etapa_id,quantidade_vagas,tipo_entrada,prioridade,verificacao\n",
    premios: "competicao_id,etapa_id,evento,valor,moeda,condicoes,verificacao\n",
  };
}

/** Pack de desenvolvimento com manifesto e códigos externos estáveis. */
function packComManifesto(): Pack {
  const pack = structuredClone(gerarPackDesenvolvimento(1)) as Pack;
  pack.manifesto = { id: "pack:teste:dev", versao: "1.0.0", nome: "Pack Dev" };
  let jogador = 0;
  pack.clubes.forEach((clube, i) => {
    clube.codigo = `club:teste:c${i}`;
    for (const j of clube.jogadores) j.codigo = `player:j${jogador++}`;
  });
  return pack;
}

async function contar(banco: Banco, tabela: string): Promise<number> {
  const linhas = await banco.select<{ total: number }[]>(`SELECT COUNT(*) AS total FROM ${tabela}`);
  return linhas[0]?.total ?? 0;
}

describe("orquestrador de pack (8.5-1)", () => {
  it("importa válido e devolve relatório com manifesto, checksum e contagens", async () => {
    const banco = await criarBancoDeTeste();
    const relatorio = await importarPackOrquestrado(banco, packComManifesto());

    expect(relatorio.manifesto).toEqual({ id: "pack:teste:dev", versao: "1.0.0" });
    expect(relatorio.checksum).toMatch(/^[a-f0-9]{64}$/);
    // 2 ligas + 4 estaduais + copa (9.40b).
    expect(relatorio.competicoes).toBe(7);
    expect(relatorio.clubes).toBe(40);
    expect(relatorio.jogadores).toBeGreaterThan(0);
    expect(await contar(banco, "clubes")).toBe(40);
    expect(await contar(banco, "packs_aplicados")).toBe(1);
    expect(relatorio.fontes).toBeNull();
  });

  it("fontes do manifesto (IA-2) voltam no relatório de proveniência", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComManifesto();
    pack.manifesto = {
      ...pack.manifesto!,
      fontes: [
        {
          nome: "OpenFootball football.json",
          url: "https://github.com/openfootball/football.json",
          conjunto: "2025-26/en.1.json",
          licenca: "CC0-1.0",
          dataConsulta: "2026-12-29",
        },
      ],
    };
    const relatorio = await importarPackOrquestrado(banco, pack);
    expect(relatorio.fontes).toEqual([
      {
        nome: "OpenFootball football.json",
        url: "https://github.com/openfootball/football.json",
        conjunto: "2025-26/en.1.json",
        licenca: "CC0-1.0",
        dataConsulta: "2026-12-29",
      },
    ]);
  });

  it("checksum calculado é reproduzível: declará-lo importa; divergir, recusa sem escrever", async () => {
    const banco1 = await criarBancoDeTeste();
    const primeiro = await importarPackOrquestrado(banco1, packComManifesto());

    const comChecksum = packComManifesto();
    comChecksum.manifesto = { ...comChecksum.manifesto!, checksum: primeiro.checksum };
    // Mesma ordem embaralhada das chaves não muda o checksum (JSON estável).
    const banco2 = await criarBancoDeTeste();
    await expect(importarPackOrquestrado(banco2, comChecksum)).resolves.toMatchObject({
      checksum: primeiro.checksum,
    });

    const divergente = packComManifesto();
    divergente.manifesto = { ...divergente.manifesto!, checksum: "0".repeat(64) };
    const banco3 = await criarBancoDeTeste();
    const erro = await importarPackOrquestrado(banco3, divergente).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    expect((erro as ErroDeImportacao).estagio).toBe("manifesto");
    expect((erro as ErroDeImportacao).detalhes[0]).toMatchObject({
      arquivo: "manifesto",
      campo: "manifesto.checksum",
    });
    expect(await contar(banco3, "clubes")).toBe(0);
  });

  it("manifesto inválido recusa no estágio manifesto, com arquivo/campo, sem tocar o banco", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComManifesto();
    pack.manifesto = { id: "manifesto-sem-namespace", versao: "1.0", nome: "X" };

    const erro = await importarPackOrquestrado(banco, pack).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    const falha = erro as ErroDeImportacao;
    expect(falha.estagio).toBe("manifesto");
    expect(falha.detalhes.length).toBeGreaterThan(0);
    expect(falha.detalhes[0]).toMatchObject({ arquivo: "manifesto" });
    expect(await contar(banco, "clubes")).toBe(0);
    expect(await contar(banco, "competicoes")).toBe(0);
  });

  it("estrutura inválida no meio do pack recusa com campo e não deixa dado parcial", async () => {
    const banco = await criarBancoDeTeste();
    const pack = packComManifesto();
    // Erro longe do início do arquivo: se validasse escrevendo, sobraria dado.
    pack.clubes[39]!.corPrimaria = "azul";

    const erro = await importarPackOrquestrado(banco, pack).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    const falha = erro as ErroDeImportacao;
    expect(falha.estagio).toBe("estrutura");
    expect(falha.detalhes.some((d) => d.campo === "clubes.39.corPrimaria")).toBe(true);
    expect(falha.detalhes[0]).toMatchObject({ arquivo: "pack.json" });
    expect(await contar(banco, "clubes")).toBe(0);
    expect(await contar(banco, "competicoes")).toBe(0);
    expect(await contar(banco, "packs_aplicados")).toBe(0);
  });

  it("código externo já existente no banco é detectado e nada novo entra", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackOrquestrado(banco, packComManifesto());
    const clubesAntes = await contar(banco, "clubes");

    const erro = await importarPackOrquestrado(banco, packComManifesto()).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    expect((erro as ErroDeImportacao).estagio).toBe("aplicacao");
    expect((erro as ErroDeImportacao).message).toMatch(/club:teste:c0|Já existem competições/);
    expect(await contar(banco, "clubes")).toBe(clubesAntes);
  });

  it("pack sem manifesto (legado) importa e o relatório o declara nulo", async () => {
    const banco = await criarBancoDeTeste();
    const relatorio = await importarPackOrquestrado(banco, gerarPackDesenvolvimento(1));
    expect(relatorio.manifesto).toBeNull();
    expect(relatorio.fontes).toBeNull();
    expect(relatorio.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(await contar(banco, "packs_aplicados")).toBe(0);
  });

  it("com catálogo CSV válido: aplica pack e catálogo e resume os dois no relatório", async () => {
    const banco = await criarBancoDeTeste();
    const relatorio = await importarPackOrquestrado(banco, packComManifesto(), {
      arquivosDoCatalogo: arquivosMinimos(),
    });

    expect(relatorio.catalogo).toMatchObject({
      confederacoes: 1,
      paises: 1,
      competicoes: 1,
      etapas: 1,
    });
    // A competição Série A do pack recebeu formato/etapas do catálogo (mescla).
    const competicao = await banco.select<{ formato_id: string; etapas_json: string }[]>(
      "SELECT formato_id, etapas_json FROM competicoes WHERE nome = 'Série A'",
    );
    expect(competicao[0]?.formato_id).toBe("liga-turno-returno");
    expect(JSON.parse(competicao[0]!.etapas_json) as { id: string }[]).toEqual([
      expect.objectContaining({ id: "br-a-regular" }),
    ]);
    expect(await contar(banco, "paises")).toBe(1);
    expect(await contar(banco, "clubes")).toBe(40);
  });

  it("catálogo CSV inválido recusa no estágio arquivos com arquivo/linha e pack não é aplicado", async () => {
    const banco = await criarBancoDeTeste();
    const arquivos = arquivosMinimos();
    arquivos.paises =
      "id,nome,confederacao_id\nbrasil,Brasil,conmebol\nargentina,Argentina,conmebol-inexistente\n";

    const erro = await importarPackOrquestrado(banco, packComManifesto(), {
      arquivosDoCatalogo: arquivos,
    }).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeImportacao);
    const falha = erro as ErroDeImportacao;
    expect(falha.estagio).toBe("arquivos");
    expect(falha.detalhes[0]).toMatchObject({ arquivo: "countries.csv", linha: 3 });
    expect(falha.detalhes[0]?.mensagem).toMatch(/argentina/);
    // Validação completa antes da aplicação: nem o pack entrou.
    expect(await contar(banco, "clubes")).toBe(0);
    expect(await contar(banco, "competicoes")).toBe(0);
    expect(await contar(banco, "paises")).toBe(0);
  });

  it("linha física: id repetido aponta a linha da duplicata, não a primeira (9.22)", () => {
    const arquivos = arquivosMinimos();
    arquivos.paises =
      "id,nome,confederacao_id\nbrasil,Brasil,conmebol\nargentina,Argentina,conmebol\nbrasil,Brasil de Novo,conmebol\n";
    try {
      validarArquivosDoCatalogo(arquivos);
      expect.unreachable();
    } catch (e) {
      expect((e as ErroDeImportacao).detalhes[0]).toMatchObject({
        arquivo: "countries.csv",
        linha: 4,
      });
    }
  });

  it("linha física: campo citado multilinha não desloca a linha do erro seguinte (9.22)", () => {
    const arquivos = arquivosMinimos();
    arquivos.paises =
      'id,nome,confederacao_id\nbrasil,"República\nFederativa",conmebol\nargentina,Argentina,inexistente\n';
    try {
      validarArquivosDoCatalogo(arquivos);
      expect.unreachable();
    } catch (e) {
      // Cabeçalho (1) + registro multilinha (2–3): a argentina começa na 4.
      expect((e as ErroDeImportacao).detalhes[0]).toMatchObject({
        arquivo: "countries.csv",
        linha: 4,
      });
    }
  });

  it("mensagem acionável: campo do CSV e contexto arquivo:linha na message (9.29)", () => {
    const arquivos = arquivosMinimos();
    arquivos.paises =
      "id,nome,confederacao_id\nbrasil,Brasil,conmebol\nargentina,Argentina,conmebol-inexistente\n";
    try {
      validarArquivosDoCatalogo(arquivos);
      expect.unreachable();
    } catch (e) {
      const falha = e as ErroDeImportacao;
      expect(falha.detalhes[0]).toMatchObject({
        arquivo: "countries.csv",
        linha: 3,
        campo: "confederacao_id",
      });
      expect(falha.message).toContain("countries.csv:3 (confederacao_id):");
    }

    const arquivosInteiro = arquivosMinimos();
    arquivosInteiro.etapas =
      "id,competicao_id,nome,tipo,sequencia,partidas_por_confronto,mando_invertido,quantidade_participantes,pontos_vitoria,pontos_empate,pontos_derrota\nbr-a-regular,br-a,Regular,liga,abc,2,1,20,3,1,0\n";
    try {
      validarArquivosDoCatalogo(arquivosInteiro);
      expect.unreachable();
    } catch (e) {
      expect((e as ErroDeImportacao).detalhes[0]).toMatchObject({
        arquivo: "competition_stages.csv",
        linha: 2,
        campo: "sequencia",
      });
    }
  });

  it("validação pura do catálogo embrulha o erro no estágio arquivos", () => {
    const arquivos = arquivosMinimos();
    arquivos.etapas =
      "id,competicao_id,nome,tipo,sequencia,partidas_por_confronto,mando_invertido,quantidade_participantes,pontos_vitoria,pontos_empate,pontos_derrota\nx,competicao-fantasma,Regular,liga,1,2,1,20,3,1,0\n";
    expect(() => validarArquivosDoCatalogo(arquivos)).toThrow(ErroDeImportacao);
    try {
      validarArquivosDoCatalogo(arquivos);
    } catch (e) {
      expect((e as ErroDeImportacao).detalhes[0]).toMatchObject({
        arquivo: "competition_stages.csv",
        linha: 2,
      });
    }
  });

  it("validação pura separa estágios sem banco", async () => {
    await expect(validarPackOrquestrado("não é um objeto")).rejects.toBeInstanceOf(
      ErroDeImportacao,
    );
    await expect(validarPackOrquestrado(packComManifesto())).resolves.toMatchObject({
      pack: { formato: 1 },
    });
  });
});
