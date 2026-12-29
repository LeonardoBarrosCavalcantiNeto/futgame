import { useState } from "react";
import {
  estiloBotaoDestaque,
  estiloBotaoSecundario,
  estiloCard,
  estiloListaRolavel,
  TEMA,
} from "../tema";
import { TopoNavegacao } from "../TopoNavegacao";
import { BarraEnergia } from "./BarraEnergia";
import { linhasDeAtributo } from "./detalhe-jogador";
import type { GrupoDoElenco, JogadorDoElenco } from "./elenco";

interface ElencoTelaProps {
  nomeClube: string;
  nomeTreinador: string;
  dataJogo: string;
  grupos: GrupoDoElenco[];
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
  /** Abre o detalhe completo do jogador da prévia. */
  onSelecionar?: (jogador: JogadorDoElenco) => void;
}

const ROTULO_POSICAO: Record<JogadorDoElenco["jogador"]["posicao"], string> = {
  GOL: "Goleiro",
  ZAG: "Zagueiro",
  LD: "Lateral direito",
  LE: "Lateral esquerdo",
  VOL: "Volante",
  MC: "Meia central",
  MEI: "Meia ofensivo",
  PON: "Ponta",
  ATA: "Atacante",
};

/** Elenco no estilo do esboço: tabela por setor à esquerda, ficha à direita. */
export function ElencoTela({
  nomeClube,
  nomeTreinador,
  dataJogo,
  grupos,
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
  onSelecionar,
}: ElencoTelaProps) {
  const todos = grupos.flatMap((grupo) => grupo.jogadores);
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const selecionado = todos.find((item) => item.jogador.id === selecionadoId) ?? todos[0] ?? null;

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
      <div style={{ display: "grid", gap: 14, padding: "16px 20px" }}>
        <header>
          <h1 style={{ margin: 0, fontSize: 28 }}>Elenco</h1>
          <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
            Veja todos os jogadores do {nomeClube}.
          </p>
        </header>

        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.7fr) minmax(260px, 0.9fr)",
            gap: 16,
            alignItems: "start",
          }}
        >
          <section style={estiloCard}>
            <div style={{ ...estiloListaRolavel, maxHeight: "62vh" }}>
              {grupos.map((grupo) => (
                <div key={grupo.titulo} style={{ marginBottom: 14 }}>
                  <h2 style={{ fontSize: 15, margin: "0 0 6px", color: TEMA.destaque }}>
                    {grupo.titulo}
                  </h2>
                  {grupo.jogadores.length === 0 ? (
                    <p style={{ margin: 0, color: TEMA.textoSecundario, fontSize: 13 }}>
                      Nenhum jogador neste setor.
                    </p>
                  ) : (
                    grupo.jogadores.map((item) => {
                      const {
                        jogador,
                        ovr,
                        idade,
                        statusContrato,
                        naEscalacao,
                        suspensao,
                        lesao,
                        fadiga,
                      } = item;
                      const ativo = selecionado?.jogador.id === jogador.id;
                      return (
                        <button
                          key={jogador.id}
                          type="button"
                          onClick={() => setSelecionadoId(jogador.id)}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "52px 1fr 44px 52px 110px 1fr 28px",
                            gap: 8,
                            alignItems: "center",
                            padding: "7px 10px",
                            borderRadius: 8,
                            border: ativo ? `1px solid ${TEMA.destaque}` : "1px solid transparent",
                            background: ativo ? TEMA.destaqueSuave : "transparent",
                            color: TEMA.texto,
                            font: "inherit",
                            textAlign: "left",
                            width: "100%",
                            boxSizing: "border-box",
                            cursor: "pointer",
                          }}
                        >
                          <span
                            style={{
                              background: TEMA.painelClaro,
                              borderRadius: 5,
                              padding: "2px 0",
                              textAlign: "center",
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            {jogador.posicao}
                          </span>
                          <span style={{ fontWeight: ativo ? 700 : 400 }}>
                            {jogador.nome}
                            {naEscalacao && <span style={{ color: TEMA.destaque }}> ★</span>}
                          </span>
                          <span
                            style={{ textAlign: "right", color: TEMA.destaque, fontWeight: 800 }}
                          >
                            {ovr}
                          </span>
                          <span style={{ textAlign: "right", color: TEMA.textoSecundario }}>
                            {idade} anos
                          </span>
                          <BarraEnergia fadiga={fadiga} />
                          <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>
                            {statusContrato}
                            {suspensao && (
                              <span style={{ color: TEMA.erro }}>
                                {" "}
                                · Suspenso ({suspensao.jogosRestantes})
                              </span>
                            )}
                            {lesao && (
                              <span style={{ color: TEMA.erro }}>
                                {" "}
                                · Lesão {lesao.gravidade} ({lesao.diasRestantes}d)
                              </span>
                            )}
                          </span>
                          <span style={{ textAlign: "right", color: TEMA.destaque }}>
                            {naEscalacao ? "★" : ""}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              ))}
            </div>
          </section>

          <section style={estiloCard}>
            {selecionado ? (
              <>
                <h2 style={{ margin: 0, fontSize: 20 }}>{selecionado.jogador.nome}</h2>
                <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
                  {ROTULO_POSICAO[selecionado.jogador.posicao]} · {nomeClube}
                </p>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginTop: 14,
                    borderTop: `1px solid ${TEMA.borda}`,
                    paddingTop: 10,
                  }}
                >
                  <span style={{ color: TEMA.textoSecundario, fontWeight: 700 }}>GER</span>
                  <strong style={{ fontSize: 32, color: TEMA.destaque }}>{selecionado.ovr}</strong>
                </div>

                <div style={{ marginTop: 8 }}>
                  {[
                    { rotulo: "Idade", valor: `${selecionado.idade} anos` },
                    { rotulo: "Contrato", valor: selecionado.statusContrato },
                    {
                      rotulo: "Salário",
                      valor: selecionado.jogador.contrato
                        ? String(selecionado.jogador.contrato.salario)
                        : "—",
                    },
                  ].map((linha) => (
                    <div
                      key={linha.rotulo}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "5px 0",
                        borderBottom: `1px solid ${TEMA.borda}`,
                        fontSize: 14,
                      }}
                    >
                      <span style={{ color: TEMA.textoSecundario }}>{linha.rotulo}</span>
                      <strong>{linha.valor}</strong>
                    </div>
                  ))}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "5px 0",
                      borderBottom: `1px solid ${TEMA.borda}`,
                      fontSize: 14,
                    }}
                  >
                    <span style={{ color: TEMA.textoSecundario }}>Energia</span>
                    <BarraEnergia fadiga={selecionado.fadiga} />
                  </div>
                </div>

                <h3 style={{ margin: "14px 0 6px", fontSize: 15 }}>📊 Atributos Principais</h3>
                {linhasDeAtributo(selecionado.jogador).map((atributo) => (
                  <div
                    key={atributo.rotulo}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "4px 0",
                      fontSize: 14,
                    }}
                  >
                    <span style={{ color: TEMA.textoSecundario }}>{atributo.rotulo}</span>
                    <strong>{atributo.valor}</strong>
                  </div>
                ))}

                {onSelecionar && (
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => onSelecionar(selecionado)}
                    style={{
                      ...estiloBotaoDestaque,
                      width: "100%",
                      marginTop: 14,
                      cursor: ocupado ? "wait" : "pointer",
                    }}
                  >
                    Ver detalhes ›
                  </button>
                )}
              </>
            ) : (
              <p style={{ margin: 0, color: TEMA.textoSecundario }}>Nenhum jogador no elenco.</p>
            )}
          </section>
        </div>

        <button
          type="button"
          disabled={ocupado}
          onClick={onVoltar}
          style={{
            ...estiloBotaoSecundario,
            cursor: ocupado ? "wait" : "pointer",
            justifySelf: "start",
          }}
        >
          ← Voltar
        </button>
      </div>
    </div>
  );
}
