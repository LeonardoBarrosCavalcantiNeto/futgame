import { useState, type CSSProperties } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { formatarData } from "../principal/formatacao";
import { BarraEnergia } from "./BarraEnergia";
import type { DetalheJogador } from "./detalhe-jogador";

interface DetalheJogadorTelaProps {
  jogador: Jogador;
  detalhe: DetalheJogador;
  naEscalacao: boolean;
  /** Nome do clube numa linha só (resolvido pelo App). */
  nomeClube: string;
  ocupado: boolean;
  erro: string | null;
  onVoltar: () => void;
  /** Vende o jogador para a CPU pelo valor de mercado. */
  onVender?: () => void;
  /** Empresta o jogador para a CPU (duração/opção escolhidas na tela). */
  onEmprestar?: (dados: {
    meses: 6 | 12 | 24;
    opcaoDeCompra: boolean;
    valorOpcao: number | null;
  }) => void;
}

const estiloLinhaRotuloValor: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr auto",
  gap: 8,
  padding: "6px 10px",
  borderBottom: "1px solid #374151",
};

export function DetalheJogadorTela({
  jogador,
  detalhe,
  naEscalacao,
  nomeClube,
  ocupado,
  erro,
  onVoltar,
  onVender,
  onEmprestar,
}: DetalheJogadorTelaProps) {
  const [confirmandoVenda, setConfirmandoVenda] = useState(false);
  const [emprestimoAberto, setEmprestimoAberto] = useState(false);
  const [meses, setMeses] = useState<6 | 12 | 24>(12);
  const [comOpcao, setComOpcao] = useState(false);
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 16 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28 }}>{jogador.nome}</h1>
        <p style={{ margin: "4px 0 0", opacity: 0.8 }}>
          {jogador.posicao} · {nomeClube} · OVR {detalhe.ovr}
        </p>
      </header>

      {erro && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erro}</p>}

      <section style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
        <h2 style={{ fontSize: 18, margin: "12px 16px 8px" }}>Dados</h2>
        <div style={estiloLinhaRotuloValor}>
          <span>Idade</span>
          <strong>{detalhe.idade} anos</strong>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Nascimento</span>
          <span>{formatarData(jogador.dataNascimento)}</span>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Nacionalidade</span>
          <span>{jogador.nacionalidade}</span>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Pé</span>
          <span>{detalhe.peRotulo}</span>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Potencial</span>
          <span>{jogador.potencial}</span>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Contrato</span>
          <span>
            {jogador.contrato
              ? `${detalhe.statusContrato} · salário ${jogador.contrato.salario}`
              : detalhe.statusContrato}
          </span>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Valor de mercado</span>
          <strong>{detalhe.valorDeMercado.toLocaleString("pt-BR")}</strong>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Escalação</span>
          <span>{naEscalacao ? "Na escalação ★" : "Fora da escalação"}</span>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Suspensão</span>
          <span style={{ color: detalhe.suspensao ? "#f87171" : undefined }}>
            {detalhe.suspensao
              ? `Suspenso — ${detalhe.suspensao.jogosRestantes} jogo(s): ${detalhe.suspensao.motivo}`
              : "Disponível"}
          </span>
        </div>
        <div style={estiloLinhaRotuloValor}>
          <span>Energia</span>
          <span>
            <BarraEnergia fadiga={detalhe.fadiga} /> {100 - detalhe.fadiga}%
          </span>
        </div>
        <div style={{ ...estiloLinhaRotuloValor, borderBottom: "none" }}>
          <span>Lesão</span>
          <span style={{ color: detalhe.lesao ? "#f87171" : undefined }}>
            {detalhe.lesao
              ? `Lesão ${detalhe.lesao.gravidade} — volta em ${formatarData(detalhe.lesao.voltaEm)} (${detalhe.lesao.diasRestantes} dia(s))`
              : "Sem lesão"}
          </span>
        </div>
      </section>

      <section style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
        <h2 style={{ fontSize: 18, margin: "12px 16px 8px" }}>Atributos</h2>
        {detalhe.atributos.map((atributo, indice) => (
          <div
            key={atributo.rotulo}
            style={{
              ...estiloLinhaRotuloValor,
              borderBottom: indice === detalhe.atributos.length - 1 ? "none" : undefined,
            }}
          >
            <span>{atributo.rotulo}</span>
            <strong>{atributo.valor}</strong>
          </div>
        ))}
      </section>

      {onEmprestar && emprestimoAberto && (
        <div
          style={{
            border: "1px solid #4b5563",
            borderRadius: 8,
            padding: 12,
            display: "grid",
            gap: 8,
          }}
        >
          <strong>Emprestar este jogador</strong>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {([6, 12, 24] as const).map((duracao) => (
              <button
                key={duracao}
                type="button"
                disabled={ocupado}
                onClick={() => setMeses(duracao)}
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: `1px solid ${duracao === meses ? "#2563eb" : "#4b5563"}`,
                  background: duracao === meses ? "#2563eb" : "transparent",
                  color: "#e5e7eb",
                  cursor: "pointer",
                }}
              >
                {duracao} meses
              </button>
            ))}
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={comOpcao}
              disabled={ocupado}
              onChange={(e) => setComOpcao(e.target.checked)}
            />
            Com opção de compra ({detalhe.valorDeMercado.toLocaleString("pt-BR")})
          </label>
          <button
            type="button"
            disabled={ocupado}
            onClick={() =>
              onEmprestar({
                meses,
                opcaoDeCompra: comOpcao,
                valorOpcao: comOpcao ? detalhe.valorDeMercado : null,
              })
            }
            style={{ padding: "8px 14px", cursor: ocupado ? "wait" : "pointer" }}
          >
            Confirmar empréstimo ({meses} meses)
          </button>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {onEmprestar && !emprestimoAberto && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => setEmprestimoAberto(true)}
            style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
          >
            Emprestar jogador
          </button>
        )}
        <button
          type="button"
          disabled={ocupado}
          onClick={onVoltar}
          style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
        >
          Voltar ao elenco
        </button>
        {onVender && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              if (confirmandoVenda) onVender();
              else setConfirmandoVenda(true);
            }}
            style={{
              padding: "10px 16px",
              fontSize: 16,
              background: confirmandoVenda ? "#b91c1c" : "transparent",
              color: confirmandoVenda ? "#fff" : "#f87171",
              border: "1px solid #f87171",
              borderRadius: 8,
              cursor: ocupado ? "wait" : "pointer",
            }}
          >
            {confirmandoVenda
              ? `Confirmar venda por ${detalhe.valorDeMercado.toLocaleString("pt-BR")}`
              : "Vender jogador"}
          </button>
        )}
      </div>
    </div>
  );
}
