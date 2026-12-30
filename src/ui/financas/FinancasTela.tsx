import { useState } from "react";
import type { LancamentoFinanca } from "../../data/repositorios/financa-repositorio";
import type { ContratoPatrocinio } from "../../data/repositorios/patrocinio-repositorio";
import {
  custoDaExpansao,
  LUGARES_MAXIMOS_POR_OBRA,
  LUGARES_MINIMOS_POR_OBRA,
} from "../../data/servico-estadio";
import { formatarData } from "../principal/formatacao";
import { TopoNavegacao } from "../TopoNavegacao";
import { estiloBotaoDestaque, estiloCard, estiloListaRolavel, formatarMoeda, TEMA } from "../tema";
import { montarResumoFinancas, ROTULOS_CATEGORIA } from "./resumo-financas";

interface FinancasTelaProps {
  lancamentos: readonly LancamentoFinanca[];
  /** Contrato de patrocínio vigente (9.19); null = sem contrato (provisório). */
  patrocinio?: ContratoPatrocinio | null;
  /** Estádio do clube com capacidade atual (9.20); null/sem capacidade = sem obras. */
  estadioNome?: string | null;
  estadioCapacidade?: number | null;
  /** Executa a ampliação com os lugares informados. */
  onAmpliarEstadio?: (lugaresNovos: number) => void;
  nomeClube: string;
  nomeTreinador: string;
  dataJogo: string;
  /** Orçamento de transferências atual (separado do saldo de caixa). */
  orcamentoTransferencias: number;
  ocupado: boolean;
  erro: string | null;
  podeAvancar: boolean;
  onAvancar: () => void;
  onInicio: () => void;
  onCompeticao: () => void;
  onMercado: () => void;
  onElenco: () => void;
  onEscalacao: () => void;
  onBase?: () => void;
}

function corDoSaldo(valor: number): string {
  if (valor > 0) return TEMA.sucesso;
  if (valor < 0) return TEMA.erro;
  return TEMA.textoSecundario;
}

/** Finanças do clube: saldo, totais por categoria e lançamentos recentes. */
export function FinancasTela({
  lancamentos,
  patrocinio = null,
  estadioNome = null,
  estadioCapacidade = null,
  onAmpliarEstadio,
  nomeClube,
  nomeTreinador,
  dataJogo,
  orcamentoTransferencias,
  ocupado,
  erro,
  podeAvancar,
  onAvancar,
  onInicio,
  onCompeticao,
  onMercado,
  onElenco,
  onEscalacao,
  onBase,
}: FinancasTelaProps) {
  const resumo = montarResumoFinancas(lancamentos);
  const recentes = [...lancamentos].reverse();
  const [lugares, setLugares] = useState("1000");
  const lugaresNumerico = Number(lugares);
  const podeAmpliar =
    onAmpliarEstadio !== undefined &&
    estadioCapacidade !== null &&
    Number.isInteger(lugaresNumerico) &&
    lugaresNumerico >= LUGARES_MINIMOS_POR_OBRA &&
    lugaresNumerico <= LUGARES_MAXIMOS_POR_OBRA &&
    !ocupado;

  const numeros: { rotulo: string; valor: number; cor?: string }[] = [
    { rotulo: "Saldo em caixa", valor: resumo.saldo, cor: corDoSaldo(resumo.saldo) },
    { rotulo: "Receitas", valor: resumo.totalReceitas, cor: TEMA.sucesso },
    { rotulo: "Despesas", valor: resumo.totalDespesas, cor: TEMA.erro },
    { rotulo: "Orçamento de transferências", valor: orcamentoTransferencias },
  ];

  return (
    <div>
      <TopoNavegacao
        nomeClube={nomeClube}
        nomeTreinador={nomeTreinador}
        dataJogo={dataJogo}
        abaAtiva="financas"
        ocupado={ocupado}
        podeAvancar={podeAvancar}
        onAba={(aba) => {
          if (aba === "inicio") onInicio();
          else if (aba === "competicao") onCompeticao();
          else if (aba === "mercado") onMercado();
          else if (aba === "elenco") onElenco();
          else if (aba === "escalacao") onEscalacao();
          else if (aba === "base") onBase?.();
        }}
        onAvancar={onAvancar}
      />

      <div style={{ padding: "16px 20px", display: "grid", gap: 16 }}>
        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        <header>
          <h1 style={{ margin: 0, fontSize: 28 }}>Finanças</h1>
          <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
            Entradas e saídas do {nomeClube}.
            {patrocinio
              ? ` Patrocínio mensal de ${formatarMoeda(patrocinio.valorMensal)} até ${formatarData(patrocinio.dataFim)}.`
              : " Patrocínio provisório (sem contrato)."}
          </p>
        </header>

        {onAmpliarEstadio && (
          <section style={estiloCard}>
            <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Estádio</h2>
            {estadioNome && estadioCapacidade ? (
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span>
                  <strong>{estadioNome}</strong> · {estadioCapacidade.toLocaleString("pt-BR")}{" "}
                  lugares
                </span>
                <input
                  type="number"
                  value={lugares}
                  min={LUGARES_MINIMOS_POR_OBRA}
                  max={LUGARES_MAXIMOS_POR_OBRA}
                  disabled={ocupado}
                  onChange={(e) => setLugares(e.target.value)}
                  style={{
                    width: 110,
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: `1px solid ${TEMA.borda}`,
                    background: TEMA.painelClaro,
                    color: TEMA.texto,
                  }}
                />
                <span style={{ fontSize: 13, color: TEMA.textoSecundario }}>
                  lugares · custo{" "}
                  {Number.isFinite(lugaresNumerico) && lugaresNumerico > 0
                    ? formatarMoeda(custoDaExpansao(lugaresNumerico))
                    : "—"}
                </span>
                <button
                  type="button"
                  disabled={!podeAmpliar}
                  onClick={() => onAmpliarEstadio(lugaresNumerico)}
                  style={{
                    ...estiloBotaoDestaque,
                    opacity: podeAmpliar ? 1 : 0.5,
                    cursor: podeAmpliar ? "pointer" : "not-allowed",
                  }}
                >
                  Ampliar estádio
                </button>
              </div>
            ) : (
              <p style={{ margin: 0, color: TEMA.textoSecundario }}>
                O clube não tem estádio com capacidade declarada — ampliação indisponível.
              </p>
            )}
          </section>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
          }}
        >
          {numeros.map((numero) => (
            <section key={numero.rotulo} style={estiloCard}>
              <p style={{ margin: "0 0 6px", color: TEMA.textoSecundario, fontSize: 13 }}>
                {numero.rotulo}
              </p>
              <strong style={{ fontSize: 22, color: numero.cor ?? TEMA.texto }}>
                {numero.valor < 0
                  ? `−${formatarMoeda(-numero.valor)}`
                  : formatarMoeda(numero.valor)}
              </strong>
            </section>
          ))}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
            alignItems: "start",
          }}
        >
          <section style={estiloCard}>
            <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Resumo por categoria</h2>
            {resumo.porCategoria.length === 0 ? (
              <p style={{ margin: 0, color: TEMA.textoSecundario }}>Nenhum lançamento ainda.</p>
            ) : (
              <div style={estiloListaRolavel}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 90px 90px 90px",
                    gap: 8,
                    color: TEMA.textoSecundario,
                    fontSize: 13,
                    padding: "4px 8px",
                  }}
                >
                  <span>Categoria</span>
                  <span style={{ textAlign: "right" }}>Receitas</span>
                  <span style={{ textAlign: "right" }}>Despesas</span>
                  <span style={{ textAlign: "right" }}>Saldo</span>
                </div>
                {resumo.porCategoria.map((linha) => (
                  <div
                    key={linha.categoria}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 90px 90px 90px",
                      gap: 8,
                      padding: "6px 8px",
                      borderBottom: `1px solid ${TEMA.borda}`,
                    }}
                  >
                    <span>{linha.rotulo}</span>
                    <span style={{ textAlign: "right", color: TEMA.sucesso }}>
                      {linha.receitas > 0 ? formatarMoeda(linha.receitas) : "—"}
                    </span>
                    <span style={{ textAlign: "right", color: TEMA.erro }}>
                      {linha.despesas > 0 ? formatarMoeda(linha.despesas) : "—"}
                    </span>
                    <strong style={{ textAlign: "right", color: corDoSaldo(linha.saldo) }}>
                      {linha.saldo < 0
                        ? `−${formatarMoeda(-linha.saldo)}`
                        : formatarMoeda(linha.saldo)}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={estiloCard}>
            <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Lançamentos</h2>
            <div style={estiloListaRolavel}>
              {recentes.length === 0 ? (
                <p style={{ margin: 0, color: TEMA.textoSecundario }}>
                  Nenhum lançamento ainda. Jogue uma partida para gerar bilheteria e custos.
                </p>
              ) : (
                recentes.map((lancamento) => (
                  <div
                    key={lancamento.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "86px 1fr auto",
                      gap: 8,
                      padding: "6px 8px",
                      borderBottom: `1px solid ${TEMA.borda}`,
                      alignItems: "baseline",
                    }}
                  >
                    <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>
                      {formatarData(lancamento.data)}
                    </span>
                    <span>
                      <strong style={{ fontWeight: 600 }}>
                        {ROTULOS_CATEGORIA[lancamento.categoria]}
                      </strong>
                      {lancamento.descricao && (
                        <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>
                          {" "}
                          · {lancamento.descricao}
                        </span>
                      )}
                    </span>
                    <strong
                      style={{
                        color: lancamento.tipo === "RECEITA" ? TEMA.sucesso : TEMA.erro,
                      }}
                    >
                      {lancamento.tipo === "RECEITA" ? "+" : "−"}
                      {formatarMoeda(lancamento.valor)}
                    </strong>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
