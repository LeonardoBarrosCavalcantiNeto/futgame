import { useState, type CSSProperties } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import type { InstrucaoIndividual } from "../../engine/instrucoes";
import type { EntradaDeHistoricoContrato } from "../../data/repositorios/contrato-repositorio";
import { formatarData } from "../principal/formatacao";
import { estiloBotaoDestaque, estiloBotaoSecundario, TEMA } from "../tema";
import { TopoNavegacao } from "../TopoNavegacao";
import { BarraEnergia } from "./BarraEnergia";
import type { DetalheJogador } from "./detalhe-jogador";

interface DetalheJogadorTelaProps {
  jogador: Jogador;
  detalhe: DetalheJogador;
  naEscalacao: boolean;
  /** Nome do clube numa linha só (resolvido pelo App). */
  nomeClube: string;
  nomeTreinador: string;
  dataJogo: string;
  ocupado: boolean;
  erro: string | null;
  podeAvancar: boolean;
  onAvancar: () => void;
  onInicio: () => void;
  onCompeticao: () => void;
  onMercado: () => void;
  onEscalacao: () => void;
  onFinancas?: () => void;
  onBase?: () => void;
  onVoltar: () => void;
  /** Vende o jogador para a CPU pelo valor de mercado. */
  onVender?: () => void;
  /** Empresta o jogador para a CPU (duração/opção escolhidas na tela). */
  onEmprestar?: (dados: {
    meses: 6 | 12 | 24;
    opcaoDeCompra: boolean;
    valorOpcao: number | null;
  }) => void;
  /** Histórico de vínculos do jogador (contratos inativos, 8.6). */
  historico?: EntradaDeHistoricoContrato[];
  /** Renova o contrato no próprio clube (salário e novo fim escolhidos na tela). */
  onRenovar?: (dados: { salario: number; dataFim: string }) => void;
  /** Sinaliza/dessinaliza para vender (9.14): aumenta a chance de proposta da CPU. */
  onSinalizarVenda?: (sinalizado: boolean) => void;
  /** Instrução individual vigente (9.17) e mudança dela (null = nenhuma). */
  instrucao?: InstrucaoIndividual | null;
  onInstrucao?: (instrucao: InstrucaoIndividual | null) => void;
}

const estiloLinhaRotuloValor: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr auto",
  gap: 8,
  padding: "6px 10px",
  borderBottom: `1px solid ${TEMA.borda}`,
};

export function DetalheJogadorTela({
  jogador,
  detalhe,
  naEscalacao,
  nomeClube,
  nomeTreinador,
  dataJogo,
  ocupado,
  erro,
  podeAvancar,
  onAvancar,
  onInicio,
  onCompeticao,
  onMercado,
  onEscalacao,
  onFinancas,
  onBase,
  onVoltar,
  onVender,
  onEmprestar,
  historico = [],
  onRenovar,
  onSinalizarVenda,
  instrucao,
  onInstrucao,
}: DetalheJogadorTelaProps) {
  const [confirmandoVenda, setConfirmandoVenda] = useState(false);
  const [emprestimoAberto, setEmprestimoAberto] = useState(false);
  const [meses, setMeses] = useState<6 | 12 | 24>(12);
  const [comOpcao, setComOpcao] = useState(false);
  const [renovacaoAberta, setRenovacaoAberta] = useState(false);
  const [novoSalario, setNovoSalario] = useState("");
  const [novoFim, setNovoFim] = useState("");

  function abrirRenovacao() {
    const contrato = jogador.contrato;
    const anoDoFim = contrato ? Number(contrato.dataFim.slice(0, 4)) : Number(dataJogo.slice(0, 4));
    setNovoSalario(String(contrato?.salario ?? 0));
    setNovoFim(`${anoDoFim + 2}-06-30`);
    setRenovacaoAberta(true);
  }

  const podeRenovar =
    onRenovar !== undefined &&
    !ocupado &&
    /^\d{4}-\d{2}-\d{2}$/.test(novoFim) &&
    Number(novoSalario) >= 0;
  return (
    <div>
      <TopoNavegacao
        nomeClube={nomeClube}
        nomeTreinador={nomeTreinador}
        dataJogo={dataJogo}
        abaAtiva="elenco"
        ocupado={ocupado}
        podeAvancar={podeAvancar}
        onAba={(aba) => {
          if (aba === "inicio") onInicio();
          else if (aba === "competicao") onCompeticao();
          else if (aba === "mercado") onMercado();
          else if (aba === "escalacao") onEscalacao();
          else if (aba === "financas") onFinancas?.();
          else if (aba === "base") onBase?.();
        }}
        onAvancar={onAvancar}
      />
      <div
        style={{
          maxWidth: 720,
          margin: "0 auto",
          display: "grid",
          gap: 16,
          padding: "16px 20px",
        }}
      >
        <header>
          <h1 style={{ margin: 0, fontSize: 28 }}>{jogador.nome}</h1>
          <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
            {jogador.posicao} · {nomeClube} · OVR {detalhe.ovr}
          </p>
        </header>

        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        <section
          style={{ border: `1px solid ${TEMA.borda}`, borderRadius: 8, background: TEMA.painel }}
        >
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
            <span style={{ color: detalhe.suspensao ? TEMA.erro : undefined }}>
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
            <span style={{ color: detalhe.lesao ? TEMA.erro : undefined }}>
              {detalhe.lesao
                ? `Lesão ${detalhe.lesao.gravidade} — volta em ${formatarData(detalhe.lesao.voltaEm)} (${detalhe.lesao.diasRestantes} dia(s))`
                : "Sem lesão"}
            </span>
          </div>
        </section>

        <section
          style={{ border: `1px solid ${TEMA.borda}`, borderRadius: 8, background: TEMA.painel }}
        >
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

        <section
          style={{ border: `1px solid ${TEMA.borda}`, borderRadius: 8, background: TEMA.painel }}
        >
          <h2 style={{ fontSize: 18, margin: "12px 16px 8px" }}>Histórico de clubes</h2>
          {historico.length === 0 ? (
            <p style={{ margin: "0 16px 12px", color: TEMA.textoSecundario }}>
              Sem vínculos anteriores registrados.
            </p>
          ) : (
            historico.map((entrada, indice) => (
              <div
                key={entrada.contratoId}
                style={{
                  ...estiloLinhaRotuloValor,
                  borderBottom: indice === historico.length - 1 ? "none" : undefined,
                }}
              >
                <span>{entrada.clubeNome}</span>
                <span>
                  {formatarData(entrada.dataInicio)} — {formatarData(entrada.dataFim)} ·{" "}
                  {entrada.salario.toLocaleString("pt-BR")}/mês
                </span>
              </div>
            ))
          )}
        </section>

        {onRenovar && renovacaoAberta && (
          <div
            style={{
              border: `1px solid ${TEMA.borda}`,
              borderRadius: 8,
              background: TEMA.painel,
              padding: 12,
              display: "grid",
              gap: 8,
            }}
          >
            <strong>Renovar contrato</strong>
            <label style={{ display: "grid", gap: 4, fontSize: 13, color: TEMA.textoSecundario }}>
              Novo salário (por mês)
              <input
                type="number"
                value={novoSalario}
                min={0}
                disabled={ocupado}
                onChange={(e) => setNovoSalario(e.target.value)}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: `1px solid ${TEMA.borda}`,
                  background: TEMA.painelClaro,
                  color: TEMA.texto,
                }}
              />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 13, color: TEMA.textoSecundario }}>
              Novo fim de contrato
              <input
                type="date"
                value={novoFim}
                disabled={ocupado}
                onChange={(e) => setNovoFim(e.target.value)}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: `1px solid ${TEMA.borda}`,
                  background: TEMA.painelClaro,
                  color: TEMA.texto,
                }}
              />
            </label>
            <button
              type="button"
              disabled={!podeRenovar}
              onClick={() => onRenovar({ salario: Number(novoSalario), dataFim: novoFim })}
              style={{
                ...estiloBotaoDestaque,
                opacity: podeRenovar ? 1 : 0.5,
                cursor: podeRenovar ? "pointer" : "not-allowed",
              }}
            >
              Confirmar renovação
            </button>
          </div>
        )}

        {onEmprestar && emprestimoAberto && (
          <div
            style={{
              border: `1px solid ${TEMA.borda}`,
              borderRadius: 8,
              background: TEMA.painel,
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
                    border: `1px solid ${duracao === meses ? TEMA.destaque : TEMA.borda}`,
                    background: duracao === meses ? TEMA.destaque : "transparent",
                    color: duracao === meses ? TEMA.destaqueTexto : TEMA.textoSecundario,
                    fontWeight: duracao === meses ? 700 : 500,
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
              style={{ ...estiloBotaoDestaque, cursor: ocupado ? "wait" : "pointer" }}
            >
              Confirmar empréstimo ({meses} meses)
            </button>
          </div>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onSinalizarVenda && jogador.contrato && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => onSinalizarVenda(!(jogador.sinalizadoVenda ?? false))}
              style={{
                ...estiloBotaoSecundario,
                cursor: ocupado ? "wait" : "pointer",
                color: jogador.sinalizadoVenda ? TEMA.destaque : undefined,
                borderColor: jogador.sinalizadoVenda ? TEMA.destaque : undefined,
              }}
            >
              {jogador.sinalizadoVenda ? "Remover sinalização de venda" : "Sinalizar para vender"}
            </button>
          )}
          {onRenovar && !renovacaoAberta && jogador.contrato && (
            <button
              type="button"
              disabled={ocupado}
              onClick={abrirRenovacao}
              style={{ ...estiloBotaoSecundario, cursor: ocupado ? "wait" : "pointer" }}
            >
              Renovar contrato
            </button>
          )}
          {onInstrucao && jogador.contrato && (
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <span style={{ fontSize: 13, color: TEMA.textoSecundario }}>Instrução:</span>
              {(
                [
                  [null, "Nenhuma"],
                  ["adiantado", "Adiantado"],
                  ["segurado", "Segurar"],
                ] as [InstrucaoIndividual | null, string][]
              ).map(([valor, rotulo]) => {
                const ativa = (instrucao ?? null) === valor;
                return (
                  <button
                    key={rotulo}
                    type="button"
                    disabled={ocupado}
                    onClick={() => onInstrucao(valor)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: `1px solid ${ativa ? TEMA.destaque : TEMA.borda}`,
                      background: ativa ? TEMA.destaque : "transparent",
                      color: ativa ? TEMA.destaqueTexto : TEMA.textoSecundario,
                      fontWeight: ativa ? 700 : 500,
                      fontSize: 13,
                      cursor: ocupado ? "wait" : "pointer",
                    }}
                  >
                    {rotulo}
                  </button>
                );
              })}
            </div>
          )}
          {onEmprestar && !emprestimoAberto && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setEmprestimoAberto(true)}
              style={{ ...estiloBotaoSecundario, cursor: ocupado ? "wait" : "pointer" }}
            >
              Emprestar jogador
            </button>
          )}
          <button
            type="button"
            disabled={ocupado}
            onClick={onVoltar}
            style={{ ...estiloBotaoSecundario, cursor: ocupado ? "wait" : "pointer" }}
          >
            ← Voltar ao elenco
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
                background: confirmandoVenda ? TEMA.erroForte : "transparent",
                color: confirmandoVenda ? "#fff" : TEMA.erro,
                border: `1px solid ${TEMA.erro}`,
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
    </div>
  );
}
