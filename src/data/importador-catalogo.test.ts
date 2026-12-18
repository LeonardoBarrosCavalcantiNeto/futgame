import { describe, expect, it } from "vitest";
import { gerarRodadas } from "../core/competicoes/round-robin";
import { gerarRodadasDeGrupos, sortearGrupos } from "../core/competicoes/grupos";
import { montarCatalogoDeDados, type ArquivosDoCatalogo } from "../core/competicoes/catalogo-dados";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarCatalogoNoBanco } from "./importador-catalogo";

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

describe("importador do catálogo", () => {
  it("importa confederações, países e competição com etapas no JSON; reimportar não duplica", async () => {
    const banco = await criarBancoDeTeste();
    const catalogo = montarCatalogoDeDados(arquivosMinimos());

    const resumo = await importarCatalogoNoBanco(banco, catalogo);
    expect(resumo).toMatchObject({ confederacoes: 1, paises: 1, competicoes: 1, etapas: 1 });

    const competicao = await banco.select<{ formato_id: string; etapas_json: string }[]>(
      "SELECT formato_id, etapas_json FROM competicoes WHERE nome = 'Série A'",
    );
    expect(competicao[0]?.formato_id).toBe("liga-turno-returno");
    const etapas = JSON.parse(competicao[0]!.etapas_json) as { id: string }[];
    expect(etapas.map((e) => e.id)).toEqual(["br-a-regular"]);

    await importarCatalogoNoBanco(banco, catalogo);
    const total = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM competicoes",
    );
    expect(total[0]?.total).toBe(1);
    expect(await banco.select<{ total: number }[]>("SELECT COUNT(*) AS total FROM paises")).toEqual(
      [{ total: 1 }],
    );
  });
});

describe("desempenho de geração em escala (task 7.9)", () => {
  it("gera rodadas de 100 ligas de 20 clubes e 50 copas de grupos sem travar", () => {
    const inicio = Date.now();
    let partidas = 0;
    for (let liga = 0; liga < 100; liga++) {
      const clubes = Array.from({ length: 20 }, (_, i) => liga * 100 + i + 1);
      partidas += gerarRodadas(clubes, 2).reduce((soma, rodada) => soma + rodada.length, 0);
    }
    for (let copa = 0; copa < 50; copa++) {
      const clubes = Array.from({ length: 32 }, (_, i) => copa * 100 + i + 1);
      const grupos = sortearGrupos(clubes, 8, copa + 1);
      partidas += gerarRodadasDeGrupos(grupos, 2).reduce((soma, rodada) => soma + rodada.length, 0);
    }
    const duracao = Date.now() - inicio;
    // 100 ligas × 380 + 50 copas × 96 (8 grupos × 12) = 42.800 partidas geradas.
    expect(partidas).toBe(100 * 380 + 50 * 96);
    expect(duracao).toBeLessThan(5000);
  });
});
