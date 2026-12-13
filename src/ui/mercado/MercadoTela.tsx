import { useState } from "react";
import type { Jogador } from "../../core/modelos/jogador";

export interface JogadorDoMercado {
  jogador: Jogador;
  clubeNome: string;
  clubeId: number;
  valor: number;
  salarioAtual: number;
}

interface MercadoTelaProps {
  jogadores: JogadorDoMercado[];
  orcamento: number;
  janelaAberta: boolean;
  ocupado: boolean;
  erro: string | null;
  onVoltar: () => void;
  onContratar: (jogadorId: number, valor: number) => void;
}

function formatarValor(valor: number): string {
  return valor.toLocaleString("pt-BR");
}

/**
 * Mercado mínimo: jogadores de outros clubes com valor, salário atual e
 * proposta direta (paga o valor pedido). Fora da janela ou sem saldo, o
 * serviço recusa — aqui só mostramos o porquê.
 */
export function MercadoTela({
  jogadores,
  orcamento,
  janelaAberta,
  ocupado,
  erro,
  onVoltar,
  onContratar,
}: MercadoTelaProps) {
  const [propostas, setPropostas] = useState<Record<number, string>>({});

  return (
    <div style={{ maxWidth: 860, margin: "0 auto", display: "grid", gap: 16 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28 }}>Mercado</h1>
        <p style={{ margin: "4px 0 0", opacity: 0.8 }}>
          Orçamento: {formatarValor(orcamento)} ·{" "}
          {janelaAberta ? "Janela aberta" : "Janela fechada"}
        </p>
      </header>

      {erro && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erro}</p>}

      {jogadores.length === 0 ? (
        <p>Nenhum jogador disponível no mercado.</p>
      ) : (
        <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "48px 1fr 160px 90px 110px 130px",
              gap: 8,
              padding: "6px 10px",
              borderBottom: "1px solid #4b5563",
              opacity: 0.7,
              fontSize: 13,
            }}
          >
            <span>Pos</span>
            <span>Jogador</span>
            <span>Clube</span>
            <span style={{ textAlign: "right" }}>Valor</span>
            <span style={{ textAlign: "right" }}>Salário</span>
            <span>Proposta</span>
          </div>
          {jogadores.map(({ jogador, clubeNome, valor, salarioAtual }) => {
            const proposta = propostas[jogador.id] ?? String(valor);
            const valorProposta = Number(proposta);
            const podePropor =
              janelaAberta &&
              Number.isFinite(valorProposta) &&
              valorProposta >= valor &&
              valorProposta <= orcamento &&
              !ocupado;
            return (
              <div
                key={jogador.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "48px 1fr 160px 90px 110px 130px",
                  gap: 8,
                  padding: "6px 10px",
                  borderBottom: "1px solid #374151",
                  alignItems: "center",
                }}
              >
                <strong>{jogador.posicao}</strong>
                <span>{jogador.nome}</span>
                <span>{clubeNome}</span>
                <span style={{ textAlign: "right" }}>{formatarValor(valor)}</span>
                <span style={{ textAlign: "right" }}>{formatarValor(salarioAtual)}</span>
                <span style={{ display: "flex", gap: 6 }}>
                  <input
                    type="number"
                    value={proposta}
                    min={valor}
                    disabled={ocupado}
                    onChange={(e) =>
                      setPropostas((atual) => ({ ...atual, [jogador.id]: e.target.value }))
                    }
                    style={{ width: 72 }}
                  />
                  <button
                    type="button"
                    disabled={!podePropor}
                    onClick={() => onContratar(jogador.id, valorProposta)}
                    style={{ padding: "4px 8px", cursor: podePropor ? "pointer" : "not-allowed" }}
                  >
                    Contratar
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        disabled={ocupado}
        onClick={onVoltar}
        style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
      >
        Voltar à tela principal
      </button>
    </div>
  );
}
