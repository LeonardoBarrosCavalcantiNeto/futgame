import { describe, expect, it } from "vitest";
import confederacoesCsv from "../../../data/competitions/confederations.csv?raw";
import paisesCsv from "../../../data/competitions/countries.csv?raw";
import formatosCsv from "../../../data/competitions/competition_formats.csv?raw";
import competicoesCsv from "../../../data/competitions/competitions.csv?raw";
import etapasCsv from "../../../data/competitions/competition_stages.csv?raw";
import gruposCsv from "../../../data/competitions/competition_groups.csv?raw";
import desempatesCsv from "../../../data/competitions/tie_break_rules.csv?raw";
import acessoCsv from "../../../data/competitions/promotion_relegation_rules.csv?raw";
import classificacoesCsv from "../../../data/competitions/qualification_rules.csv?raw";
import premiosCsv from "../../../data/competitions/prize_rules.csv?raw";
import { analisarCsv, montarCatalogoDeDados, type ArquivosDoCatalogo } from "./catalogo-dados";

function arquivosMinimos(sobreposicao: Partial<ArquivosDoCatalogo> = {}): ArquivosDoCatalogo {
  return {
    confederacoes: "id,nome\nconmebol,CONMEBOL\n",
    paises: "id,nome,confederacao_id\nbrasil,Brasil,conmebol\n",
    formatos:
      "id,nome,categoria,mecanismos,parametros,status,justificativa_status\nliga-turno-returno,Turno e returno,liga,round_robin,participantes;turnos,implementado,\n",
    competicoes:
      "id,nome,nome_curto,tipo,formato_id,pais_id,confederacao_id,organizador_id,genero,profissional,ativa,verificacao\nbr-a,Série A,A,liga,liga-turno-returno,brasil,conmebol,cbf,masculino,1,1,verificado\n",
    etapas:
      "id,competicao_id,nome,tipo,sequencia,partidas_por_confronto,mando_invertido,quantidade_participantes,pontos_vitoria,pontos_empate,pontos_derrota\nbr-a-regular,br-serie-a,Regular,liga,1,2,1,20,3,1,0\n".replace(
        "br-serie-a",
        "br-a",
      ),
    grupos: "id,etapa_id,nome\n",
    desempates: "etapa_id,prioridade,criterio,escopo,direcao\nbr-a-regular,1,pontos,geral,desc\n",
    acesso:
      "competicao_id,promovidos_diretos,rebaixados_diretos,participantes_playoff_acesso,participantes_playoff_permanencia,verificacao,observacao\nbr-a,0,4,0,0,verificado,\n",
    classificacoes:
      "id,origem_competicao_id,origem_evento,destino_competicao_id,destino_etapa_id,quantidade_vagas,tipo_entrada,prioridade,verificacao\n",
    premios: "competicao_id,etapa_id,evento,valor,moeda,condicoes,verificacao\n",
    ...sobreposicao,
  };
}

describe("analisarCsv", () => {
  it("lê aspas, vírgulas dentro de campo e CRLF", () => {
    const linhas = analisarCsv('a,b\r\n"x,y","ele disse ""oi"""\r\n1,2\r\n');
    expect(linhas).toEqual([
      { a: "x,y", b: 'ele disse "oi"' },
      { a: "1", b: "2" },
    ]);
  });
});

describe("montarCatalogoDeDados", () => {
  it("monta um catálogo mínimo válido e tipado", () => {
    const catalogo = montarCatalogoDeDados(arquivosMinimos());
    expect(catalogo.paises[0]).toEqual({
      id: "brasil",
      nome: "Brasil",
      confederacaoId: "conmebol",
    });
    expect(catalogo.competicoes[0]?.formatoId).toBe("liga-turno-returno");
    expect(catalogo.etapas[0]?.temporadaId).toBe("br-a");
    expect(catalogo.regrasDeDesempate[0]?.criterio).toBe("pontos");
  });

  it("rejeita FK quebrada, id repetido e inteiro inválido com mensagem clara", () => {
    expect(() =>
      montarCatalogoDeDados(
        arquivosMinimos({ paises: "id,nome,confederacao_id\nbrasil,Brasil,uefa\n" }),
      ),
    ).toThrow(/confederação inexistente/);
    expect(() =>
      montarCatalogoDeDados(
        arquivosMinimos({
          competicoes:
            "id,nome,nome_curto,tipo,formato_id,pais_id,confederacao_id,organizador_id,genero,profissional,ativa,verificacao\nbr-a,X,X,liga,formato-que-nao-existe,brasil,conmebol,cbf,masculino,1,1,verificado\n",
        }),
      ),
    ).toThrow(/formato inexistente/);
    expect(() =>
      montarCatalogoDeDados(
        arquivosMinimos({
          paises: "id,nome,confederacao_id\nbrasil,Brasil,conmebol\nbrasil,Brasil2,conmebol\n",
        }),
      ),
    ).toThrow(/repetido/);
    expect(() =>
      montarCatalogoDeDados(
        arquivosMinimos({
          etapas:
            "id,competicao_id,nome,tipo,sequencia,partidas_por_confronto,mando_invertido,quantidade_participantes,pontos_vitoria,pontos_empate,pontos_derrota\ne1,br-a,Regular,liga,um,2,1,20,3,1,0\n",
        }),
      ),
    ).toThrow(/inteiro/);
  });

  it("o catálogo real em data/competitions valida inteiro: 211 países, 64 formatos", () => {
    const catalogo = montarCatalogoDeDados({
      confederacoes: confederacoesCsv,
      paises: paisesCsv,
      formatos: formatosCsv,
      competicoes: competicoesCsv,
      etapas: etapasCsv,
      grupos: gruposCsv,
      desempates: desempatesCsv,
      acesso: acessoCsv,
      classificacoes: classificacoesCsv,
      premios: premiosCsv,
    });
    expect(catalogo.confederacoes).toHaveLength(6);
    expect(catalogo.paises).toHaveLength(211);
    expect(catalogo.formatos).toHaveLength(64);
    expect(catalogo.competicoes.some((c) => c.id === "libertadores")).toBe(true);
    expect(catalogo.grupos).toHaveLength(8);
  });
});
