import { useState } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { DURACOES_DE_EMPRESTIMO, type DuracaoEmprestimo } from "../../core/mercado/emprestimo";
import { salarioSugerido } from "../../core/mercado/valor-jogador";
import { idadeNaData } from "../../core/mercado/valor-jogador";
import type { PropostaParaMostrar } from "../../data/servico-propostas";
import { formatarData } from "../principal/formatacao";
import {
  estiloBotaoDestaque,
  estiloBotaoSecundario,
  estiloCard,
  estiloListaRolavel,
  formatarMoeda,
  TEMA,
} from "../tema";
import { TopoNavegacao } from "../TopoNavegacao";

export interface JogadorDoMercado {
  jogador: Jogador;
  clubeNome: string;
  clubeId: number;
  valor: number;
  salarioAtual: number;
  /** Contrato vence em ≤6 meses: pode assinar pré-contrato (9.15). */
  preContratavel?: boolean;
}

interface MercadoTelaProps {
  jogadores: JogadorDoMercado[];
  /** Jogadores livres (sem contrato ativo, 8.6): custo = salário, sem transferência. */
  livres: JogadorDoMercado[];
  nomeClube: string;
  nomeTreinador: string;
  podeAvancar: boolean;
  onAvancar: () => void;
  onInicio: () => void;
  onCompeticao: () => void;
  onElenco: () => void;
  onEscalacao: () => void;
  onFinancas?: () => void;
  onBase?: () => void;
  orcamento: number;
  janelaAberta: boolean;
  dataJogo: string;
  ocupado: boolean;
  erro: string | null;
  onVoltar: () => void;
  onContratar: (jogadorId: number, valor: number) => void;
  onContratarLivre?: (jogadorId: number) => void;
  onEmprestar?: (dados: {
    jogadorId: number;
    meses: DuracaoEmprestimo;
    opcaoDeCompra: boolean;
    valorOpcao: number | null;
  }) => void;
  /** Propostas da CPU recebidas nesta janela (9.14), já geradas pelo App. */
  propostas?: readonly PropostaParaMostrar[];
  onAceitarProposta?: (propostaId: number) => void;
  onRecusarProposta?: (propostaId: number) => void;
  /** Contrapropõe valor maior numa proposta de compra (9.24); devolve a resposta da CPU em texto. */
  onContrapropor?: (propostaId: number, valor: number) => Promise<string>;
  /** Assina pré-contrato com o jogador (9.15): assume no fim do contrato atual. */
  onPreContratar?: (jogadorId: number) => void;
}

/**
 * Mercado no estilo do esboço: lista à esquerda (seleciona), detalhes e
 * proposta à direita. Proposta mínima = valor pedido; janela fechada ou
 * orçamento curto bloqueiam o botão.
 */
export function MercadoTela({
  jogadores,
  livres,
  nomeClube,
  nomeTreinador,
  podeAvancar,
  onAvancar,
  onInicio,
  onCompeticao,
  onElenco,
  onEscalacao,
  onFinancas,
  onBase,
  orcamento,
  janelaAberta,
  dataJogo,
  ocupado,
  erro,
  onVoltar,
  onContratar,
  onContratarLivre,
  onEmprestar,
  propostas = [],
  onAceitarProposta,
  onRecusarProposta,
  onContrapropor,
  onPreContratar,
}: MercadoTelaProps) {
  const [contraValores, setContraValores] = useState<Readonly<Record<number, string>>>({});
  const [respostaContraproposta, setRespostaContraproposta] = useState<string | null>(null);
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const [proposta, setProposta] = useState("");
  const [meses, setMeses] = useState<DuracaoEmprestimo>(12);
  const [comOpcao, setComOpcao] = useState(false);
  const [valorOpcao, setValorOpcao] = useState("");

  const selecionado = jogadores.find((j) => j.jogador.id === selecionadoId) ?? null;
  const valorProposta = Number(proposta || selecionado?.valor || 0);
  const podePropor =
    janelaAberta &&
    selecionado !== null &&
    Number.isFinite(valorProposta) &&
    valorProposta >= selecionado.valor &&
    valorProposta <= orcamento &&
    !ocupado;

  function selecionar(item: JogadorDoMercado) {
    setSelecionadoId(item.jogador.id);
    setProposta(String(item.valor));
    setComOpcao(false);
    setValorOpcao(String(item.valor));
  }

  const valorOpcaoNumerico = Number(valorOpcao);
  const podeEmprestar =
    janelaAberta &&
    selecionado !== null &&
    (!comOpcao || (Number.isFinite(valorOpcaoNumerico) && valorOpcaoNumerico >= 0)) &&
    !ocupado &&
    onEmprestar !== undefined;

  return (
    <div>
      <TopoNavegacao
        nomeClube={nomeClube}
        nomeTreinador={nomeTreinador}
        dataJogo={dataJogo}
        abaAtiva="mercado"
        ocupado={ocupado}
        podeAvancar={podeAvancar}
        onAba={(aba) => {
          if (aba === "inicio") onInicio();
          else if (aba === "competicao") onCompeticao();
          else if (aba === "elenco") onElenco();
          else if (aba === "escalacao") onEscalacao();
          else if (aba === "financas") onFinancas?.();
          else if (aba === "base") onBase?.();
        }}
        onAvancar={onAvancar}
      />
      <div style={{ display: "grid", gap: 16, padding: "16px 20px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>Mercado de Transferências</h1>
          <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
            Encontre novos jogadores para o seu elenco. Orçamento: {formatarMoeda(orcamento)} ·{" "}
            {janelaAberta ? "Janela aberta" : "Janela fechada"} · valores oscilam por semestre
          </p>
        </div>

        {propostas.length > 0 && (
          <section style={estiloCard}>
            <h2 style={{ margin: "0 0 10px", fontSize: 18 }}>
              Propostas recebidas ({propostas.length})
            </h2>
            {propostas.map((proposta) => (
              <div
                key={proposta.id}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "8px 0",
                  borderBottom: `1px solid ${TEMA.borda}`,
                }}
              >
                <span style={{ fontSize: 14 }}>
                  <strong>{proposta.jogadorNome}</strong> ·{" "}
                  {proposta.tipo === "TRANSFERENCIA"
                    ? `Compra por ${formatarMoeda(proposta.valor)}`
                    : `Empréstimo de ${proposta.meses} meses${proposta.comOpcao ? ` com opção de ${formatarMoeda(proposta.valorOpcao ?? 0)}` : ""}`}{" "}
                  · {proposta.clubeProponenteNome} · até {formatarData(proposta.dataExpiracao)}
                </span>
                <span style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button
                    type="button"
                    disabled={ocupado || !onAceitarProposta}
                    onClick={() => onAceitarProposta?.(proposta.id)}
                    style={{
                      ...estiloBotaoDestaque,
                      padding: "6px 12px",
                      cursor: ocupado ? "wait" : "pointer",
                    }}
                  >
                    Aceitar
                  </button>
                  <button
                    type="button"
                    disabled={ocupado || !onRecusarProposta}
                    onClick={() => onRecusarProposta?.(proposta.id)}
                    style={{
                      ...estiloBotaoSecundario,
                      padding: "6px 12px",
                      cursor: ocupado ? "wait" : "pointer",
                    }}
                  >
                    Recusar
                  </button>
                  {proposta.mensagens.length > 0 && (
                    <div
                      style={{
                        flexBasis: "100%",
                        display: "grid",
                        gap: 2,
                        padding: "4px 0 2px 10px",
                        borderLeft: `2px solid ${TEMA.borda}`,
                        fontSize: 13,
                        color: TEMA.textoSecundario,
                      }}
                    >
                      {proposta.mensagens.map((mensagem, indice) => (
                        <span key={indice}>
                          <strong
                            style={{
                              color: mensagem.autor === "CPU" ? TEMA.destaque : TEMA.texto,
                            }}
                          >
                            {mensagem.autor === "CPU" ? proposta.clubeProponenteNome : "Você"}:
                          </strong>{" "}
                          {mensagem.texto}
                        </span>
                      ))}
                    </div>
                  )}
                  {proposta.tipo === "TRANSFERENCIA" && onContrapropor && (
                    <>
                      <input
                        type="number"
                        aria-label={`Contraproposta para ${proposta.jogadorNome}`}
                        value={
                          contraValores[proposta.id] ??
                          String(Math.round((proposta.valor * 1.1) / 1000) * 1000)
                        }
                        min={proposta.valor + 1}
                        disabled={ocupado}
                        onChange={(e) =>
                          setContraValores((anterior) => ({
                            ...anterior,
                            [proposta.id]: e.target.value,
                          }))
                        }
                        style={{
                          width: 120,
                          padding: "6px 8px",
                          borderRadius: 8,
                          border: `1px solid ${TEMA.borda}`,
                          background: TEMA.painelClaro,
                          color: TEMA.texto,
                        }}
                      />
                      <button
                        type="button"
                        disabled={
                          ocupado ||
                          !Number.isInteger(
                            Number(
                              contraValores[proposta.id] ??
                                Math.round((proposta.valor * 1.1) / 1000) * 1000,
                            ),
                          ) ||
                          Number(
                            contraValores[proposta.id] ??
                              Math.round((proposta.valor * 1.1) / 1000) * 1000,
                          ) <= proposta.valor
                        }
                        onClick={() => {
                          void (async () => {
                            const valor = Number(
                              contraValores[proposta.id] ??
                                Math.round((proposta.valor * 1.1) / 1000) * 1000,
                            );
                            const mensagem = await onContrapropor(proposta.id, valor);
                            if (mensagem) setRespostaContraproposta(mensagem);
                          })();
                        }}
                        style={{
                          ...estiloBotaoSecundario,
                          padding: "6px 12px",
                          cursor: ocupado ? "wait" : "pointer",
                        }}
                      >
                        Contrapropor
                      </button>
                    </>
                  )}
                  {proposta.tipo === "EMPRESTIMO" &&
                    proposta.comOpcao &&
                    proposta.valorOpcao !== null &&
                    onContrapropor && (
                      <>
                        <input
                          type="number"
                          aria-label={`Contraproposta de opção para ${proposta.jogadorNome}`}
                          value={
                            contraValores[proposta.id] ??
                            String(Math.round((proposta.valorOpcao * 1.1) / 1000) * 1000)
                          }
                          min={proposta.valorOpcao + 1}
                          disabled={ocupado}
                          onChange={(e) =>
                            setContraValores((anterior) => ({
                              ...anterior,
                              [proposta.id]: e.target.value,
                            }))
                          }
                          style={{
                            width: 120,
                            padding: "6px 8px",
                            borderRadius: 8,
                            border: `1px solid ${TEMA.borda}`,
                            background: TEMA.painelClaro,
                            color: TEMA.texto,
                          }}
                        />
                        <button
                          type="button"
                          disabled={
                            ocupado ||
                            !Number.isInteger(
                              Number(
                                contraValores[proposta.id] ??
                                  Math.round((proposta.valorOpcao * 1.1) / 1000) * 1000,
                              ),
                            ) ||
                            Number(
                              contraValores[proposta.id] ??
                                Math.round((proposta.valorOpcao * 1.1) / 1000) * 1000,
                            ) <= proposta.valorOpcao
                          }
                          onClick={() => {
                            void (async () => {
                              // Guardado acima: comOpcao implica valorOpcao não nulo.
                              const valorOpcao = proposta.valorOpcao!;
                              const valor = Number(
                                contraValores[proposta.id] ??
                                  Math.round((valorOpcao * 1.1) / 1000) * 1000,
                              );
                              const mensagem = await onContrapropor(proposta.id, valor);
                              if (mensagem) setRespostaContraproposta(mensagem);
                            })();
                          }}
                          style={{
                            ...estiloBotaoSecundario,
                            padding: "6px 12px",
                            cursor: ocupado ? "wait" : "pointer",
                          }}
                        >
                          Contrapropor opção
                        </button>
                      </>
                    )}
                </span>
              </div>
            ))}
            {respostaContraproposta && (
              <p style={{ margin: "10px 0 0", color: TEMA.destaqueTexto, fontSize: 14 }}>
                {respostaContraproposta}
              </p>
            )}
          </section>
        )}

        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 320px",
            gap: 16,
            alignItems: "start",
          }}
        >
          <section style={estiloCard}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 90px 80px 70px 110px",
                gap: 8,
                padding: "6px 10px",
                color: TEMA.textoSecundario,
                fontSize: 13,
                borderBottom: `1px solid ${TEMA.borda}`,
              }}
            >
              <span>Jogador</span>
              <span>Posição</span>
              <span style={{ textAlign: "right" }}>Idade</span>
              <span style={{ textAlign: "right" }}>OVR</span>
              <span style={{ textAlign: "right" }}>Valor</span>
            </div>
            {jogadores.length === 0 ? (
              <p style={{ padding: "10px", color: TEMA.textoSecundario }}>
                Nenhum jogador disponível no mercado.
              </p>
            ) : (
              <div style={estiloListaRolavel}>
                {jogadores.map((item) => {
                  const ativo = item.jogador.id === selecionadoId;
                  return (
                    <button
                      key={item.jogador.id}
                      type="button"
                      onClick={() => selecionar(item)}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 90px 80px 70px 110px",
                        gap: 8,
                        alignItems: "center",
                        width: "100%",
                        textAlign: "left",
                        padding: "9px 10px",
                        background: ativo ? TEMA.destaqueSuave : "transparent",
                        border: ativo ? `1px solid ${TEMA.destaque}` : "1px solid transparent",
                        borderRadius: 8,
                        color: TEMA.texto,
                        font: "inherit",
                        cursor: "pointer",
                      }}
                    >
                      <span>
                        <strong>{item.jogador.nome}</strong>{" "}
                        <span style={{ color: TEMA.textoSecundario, fontSize: 12 }}>
                          · {item.clubeNome}
                        </span>
                      </span>
                      <span>
                        <span
                          style={{
                            background: TEMA.painelClaro,
                            borderRadius: 6,
                            padding: "2px 8px",
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {item.jogador.posicao}
                        </span>
                      </span>
                      <span style={{ textAlign: "right" }}>
                        {idadeNaData(item.jogador.dataNascimento, dataJogo)}
                      </span>
                      <span style={{ textAlign: "right", color: TEMA.destaque, fontWeight: 800 }}>
                        {calcularOvr(item.jogador)}
                      </span>
                      <span style={{ textAlign: "right" }}>{formatarMoeda(item.valor)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <aside style={estiloCard}>
            {!selecionado ? (
              <div
                style={{ textAlign: "center", padding: "24px 8px", color: TEMA.textoSecundario }}
              >
                <div aria-hidden style={{ fontSize: 36 }}>
                  🤝
                </div>
                <p>Selecione um jogador para ver mais detalhes.</p>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: 20 }}>{selecionado.jogador.nome}</h2>
                <p style={{ margin: 0, color: TEMA.textoSecundario }}>
                  {selecionado.jogador.posicao} ·{" "}
                  {idadeNaData(selecionado.jogador.dataNascimento, dataJogo)} anos ·{" "}
                  {selecionado.clubeNome}
                </p>
                <p style={{ margin: 0 }}>
                  OVR{" "}
                  <strong style={{ color: TEMA.destaque }}>
                    {calcularOvr(selecionado.jogador)}
                  </strong>{" "}
                  · Potencial {selecionado.jogador.potencial}
                </p>
                <p style={{ margin: 0 }}>
                  Valor pedido: <strong>{formatarMoeda(selecionado.valor)}</strong>
                </p>
                <p style={{ margin: 0 }}>
                  Salário atual: {formatarMoeda(selecionado.salarioAtual)}
                </p>
                <label
                  style={{ display: "grid", gap: 4, fontSize: 13, color: TEMA.textoSecundario }}
                >
                  Sua proposta
                  <input
                    type="number"
                    value={proposta}
                    min={selecionado.valor}
                    disabled={ocupado}
                    onChange={(e) => setProposta(e.target.value)}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: `1px solid ${TEMA.borda}`,
                      background: TEMA.painelClaro,
                      color: TEMA.texto,
                    }}
                  />
                </label>
                {!janelaAberta && (
                  <p style={{ margin: 0, color: TEMA.erro, fontSize: 13 }}>
                    Janela de transferências fechada.
                  </p>
                )}
                {janelaAberta && valorProposta > orcamento && (
                  <p style={{ margin: 0, color: TEMA.erro, fontSize: 13 }}>
                    Acima do seu orçamento ({formatarMoeda(orcamento)}).
                  </p>
                )}
                <button
                  type="button"
                  disabled={!podePropor}
                  onClick={() => onContratar(selecionado.jogador.id, valorProposta)}
                  style={{
                    ...estiloBotaoDestaque,
                    opacity: podePropor ? 1 : 0.5,
                    cursor: podePropor ? "pointer" : "not-allowed",
                  }}
                >
                  📋 Fazer Proposta
                </button>

                {selecionado.preContratavel && onPreContratar && (
                  <>
                    <p style={{ margin: 0, color: TEMA.textoSecundario, fontSize: 13 }}>
                      Contrato vence em breve: você pode assinar um pré-contrato agora e o jogador
                      chega quando o vínculo atual terminar.
                    </p>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => onPreContratar(selecionado.jogador.id)}
                      style={{ ...estiloBotaoSecundario, cursor: ocupado ? "wait" : "pointer" }}
                    >
                      Assinar pré-contrato
                    </button>
                  </>
                )}

                {onEmprestar && (
                  <div
                    style={{
                      display: "grid",
                      gap: 8,
                      borderTop: `1px solid ${TEMA.borda}`,
                      paddingTop: 10,
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>Empréstimo</strong>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {DURACOES_DE_EMPRESTIMO.map((duracao) => (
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
                    <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={comOpcao}
                        disabled={ocupado}
                        onChange={(e) => setComOpcao(e.target.checked)}
                      />
                      Com opção de compra
                    </label>
                    {comOpcao && (
                      <label
                        style={{
                          display: "grid",
                          gap: 4,
                          fontSize: 13,
                          color: TEMA.textoSecundario,
                        }}
                      >
                        Valor da opção (sugerido: {formatarMoeda(selecionado.valor)})
                        <input
                          type="number"
                          value={valorOpcao}
                          min={0}
                          disabled={ocupado}
                          onChange={(e) => setValorOpcao(e.target.value)}
                          style={{
                            padding: "8px 10px",
                            borderRadius: 8,
                            border: `1px solid ${TEMA.borda}`,
                            background: TEMA.painelClaro,
                            color: TEMA.texto,
                          }}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      disabled={!podeEmprestar}
                      onClick={() =>
                        onEmprestar({
                          jogadorId: selecionado.jogador.id,
                          meses,
                          opcaoDeCompra: comOpcao,
                          valorOpcao: comOpcao ? valorOpcaoNumerico : null,
                        })
                      }
                      style={{
                        ...estiloBotaoDestaque,
                        opacity: podeEmprestar ? 1 : 0.5,
                        cursor: podeEmprestar ? "pointer" : "not-allowed",
                      }}
                    >
                      Emprestar por {meses} meses
                    </button>
                    <p style={{ margin: 0, color: TEMA.textoSecundario, fontSize: 12 }}>
                      Salário no empréstimo: {formatarMoeda(salarioSugerido(selecionado.valor))}/mês
                    </p>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>

        <section style={estiloCard}>
          <h2 style={{ fontSize: 18, margin: "12px 14px 8px" }}>Sem clube (livres)</h2>
          <p style={{ margin: "0 14px 8px", color: TEMA.textoSecundario, fontSize: 13 }}>
            Sem custo de transferência — você paga só o salário sugerido.
          </p>
          {livres.length === 0 ? (
            <p style={{ padding: "0 14px 12px", color: TEMA.textoSecundario }}>
              Nenhum jogador livre no mercado.
            </p>
          ) : (
            <div style={estiloListaRolavel}>
              {livres.map((item) => (
                <div
                  key={item.jogador.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 90px 70px 110px 110px",
                    gap: 8,
                    alignItems: "center",
                    padding: "8px 14px",
                    borderBottom: `1px solid ${TEMA.borda}`,
                  }}
                >
                  <span>
                    <strong>{item.jogador.nome}</strong>
                    <span style={{ color: TEMA.textoSecundario, fontSize: 12 }}> · livre</span>
                  </span>
                  <span>
                    <span
                      style={{
                        background: TEMA.painelClaro,
                        borderRadius: 6,
                        padding: "2px 8px",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {item.jogador.posicao}
                    </span>
                  </span>
                  <span style={{ textAlign: "right", color: TEMA.destaque, fontWeight: 800 }}>
                    {calcularOvr(item.jogador)}
                  </span>
                  <span style={{ textAlign: "right", fontSize: 13 }}>
                    {formatarMoeda(salarioSugerido(item.valor))}/mês
                  </span>
                  <button
                    type="button"
                    disabled={!janelaAberta || ocupado || onContratarLivre === undefined}
                    onClick={() => onContratarLivre?.(item.jogador.id)}
                    style={{
                      ...estiloBotaoDestaque,
                      fontSize: 13,
                      padding: "6px 10px",
                      opacity: !janelaAberta || ocupado ? 0.5 : 1,
                      cursor: !janelaAberta || ocupado ? "not-allowed" : "pointer",
                    }}
                  >
                    Contratar
                  </button>
                </div>
              ))}
            </div>
          )}
          {!janelaAberta && livres.length > 0 && (
            <p style={{ margin: "8px 14px 12px", color: TEMA.erro, fontSize: 13 }}>
              Janela de transferências fechada.
            </p>
          )}
        </section>

        <button
          type="button"
          disabled={ocupado}
          onClick={onVoltar}
          style={{
            justifySelf: "start",
            padding: "9px 16px",
            borderRadius: 8,
            border: `1px solid ${TEMA.borda}`,
            background: "transparent",
            color: TEMA.texto,
            cursor: ocupado ? "wait" : "pointer",
          }}
        >
          ← Voltar ({nomeClube})
        </button>
      </div>
    </div>
  );
}
