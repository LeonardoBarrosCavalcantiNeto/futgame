import { describe, expect, it } from "vitest";
import packDesenvolvimento from "../../packs/pack-desenvolvimento.json";
import type { Jogador } from "../modelos/jogador";
import { orcamentoInicialDoClube } from "../mercado/orcamento-clube";
import { salarioSugerido, valorDeMercado } from "../mercado/valor-jogador";
import { SALARIO_PADRAO } from "../pack/contrato-padrao";
import { validarPack } from "../pack/validar-pack";
import { bilheteriaDoJogo, CUSTO_FIXO_PARTIDA, patrocinioMensal } from "./receitas";

const DATA = "2027-01-01";
const JOGOS_EM_CASA = 19;
const PARTIDAS_NO_ANO = 38;

function paraCore(p: {
  nome: string;
  dataNascimento: string;
  nacionalidade: string;
  posicao: string;
  pe: string;
  potencial: number;
  atributos: Record<string, unknown>;
}): Jogador {
  const base = {
    id: 1,
    nome: p.nome,
    dataNascimento: p.dataNascimento,
    nacionalidade: p.nacionalidade,
    pe: p.pe as "D",
    potencial: p.potencial,
    contrato: null,
  };
  if (p.posicao === "GOL") {
    return {
      ...base,
      posicao: "GOL",
      atributos: {
        elasticidade: p.atributos.elasticidade as number,
        manejo: p.atributos.manejo as number,
        chute: p.atributos.chute as number,
        reflexos: p.atributos.reflexos as number,
        velocidade: p.atributos.velocidadeGol as number,
        posicionamento: p.atributos.posicionamento as number,
      },
    };
  }
  return {
    ...base,
    posicao: p.posicao as "ATA",
    atributos: {
      ritmo: p.atributos.ritmo as number,
      finalizacao: p.atributos.finalizacao as number,
      passe: p.atributos.passe as number,
      drible: p.atributos.drible as number,
      defesa: p.atributos.defesa as number,
      fisico: p.atributos.fisico as number,
    },
  };
}

/**
 * Calibração econômica contra o pack de desenvolvimento: nenhum clube pode
 * nascer incapaz de contratar (orçamento abaixo do jogador médio) nem com a
 * folha (padrão ou sugerida) maior que a receita base do ano.
 */
describe("calibração econômica (pack de desenvolvimento)", () => {
  const validacao = validarPack(JSON.stringify(packDesenvolvimento));
  const pack = validacao.ok ? validacao.pack : null;

  it("o pack valida", () => {
    expect(validacao.ok).toBe(true);
  });

  it("todo clube consegue pagar ao menos o jogador médio do próprio elenco", () => {
    expect(pack).not.toBeNull();
    for (const clube of pack!.clubes) {
      const valores = clube.jogadores.map((j) =>
        valorDeMercado(paraCore(j), clube.reputacao, DATA),
      );
      const valorMedio = valores.reduce((a, b) => a + b, 0) / valores.length;
      expect(orcamentoInicialDoClube(clube.reputacao)).toBeGreaterThanOrEqual(valorMedio);
    }
  });

  it("folha (padrão e sugerida) + custos cabe na receita base de todo clube", () => {
    expect(pack).not.toBeNull();
    for (const clube of pack!.clubes) {
      const receitaAno =
        bilheteriaDoJogo(clube.reputacao) * JOGOS_EM_CASA + patrocinioMensal(clube.reputacao) * 12;
      const custoAno = CUSTO_FIXO_PARTIDA * PARTIDAS_NO_ANO;

      const folhaPadraoAno = SALARIO_PADRAO * clube.jogadores.length * 12;
      expect(folhaPadraoAno + custoAno).toBeLessThan(receitaAno);

      const folhaSugeridaAno =
        clube.jogadores
          .map((j) => salarioSugerido(valorDeMercado(paraCore(j), clube.reputacao, DATA)))
          .reduce((a, b) => a + b, 0) * 12;
      expect(folhaSugeridaAno + custoAno).toBeLessThan(receitaAno);
    }
  });
});
