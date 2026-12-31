import type { EventoCalendario } from "../../core/calendario/calendario-temporada";
import type { Partida } from "../../core/modelos/partida";
import type { ResultadoDoAvanco } from "../../data/servico-avanco";
import type { ResultadoDaVirada } from "../../data/servico-virada";
import {
  estiloBotaoDestaque,
  estiloBotaoSecundario,
  estiloCard,
  estiloListaRolavel,
  TEMA,
} from "../tema";
import type {
  ArtilheiroDaCarreira,
  AssistenteDaCarreira,
  TitulosDoClube,
} from "../../data/estatisticas-jogadores";
import { TopoNavegacao } from "../TopoNavegacao";
import { descreverEvento, formatarData, rotuloDaTemporada } from "./formatacao";

/** Clube que o treinador pode assumir na troca de clube (9.21). */
export interface ClubeParaAssumir {
  id: number;
  nome: string;
  reputacao: number;
}

export interface LinhaResumoClassificacao {
  posicao: number;
  clubeNome: string;
  pontos: number;
  ehMeuClube: boolean;
}

interface TelaPrincipalProps {
  nomeTreinador: string;
  nomeClube: string;
  dataJogo: string;
  proximoEvento: EventoCalendario | null;
  partidaPendente: Partida | null;
  /** Nome da competição da partida pendente, já resolvido pelo App. */
  competicaoDaPendente: string | null;
  ultimoAvanco: ResultadoDoAvanco | null;
  /** Presente logo depois de uma virada de temporada, para avisar o jogador. */
  virada: ResultadoDaVirada | null;
  nomesDosClubes: ReadonlyMap<number, string>;
  ocupado: boolean;
  erro: string | null;
  onAvancar: () => void;
  onJogarPartida: () => void;
  /** Atalho dev: simula a partida pendente sem encenação 2D (testar a virada). */
  onSimularRapido?: () => void;
  onVerEscalacao: () => void;
  onVerCompeticoes: () => void;
  onVerElenco: () => void;
  onVerMercado?: () => void;
  onVerFinancas?: () => void;
  onVerBase?: () => void;
  /** Resumo da classificação da minha liga (topo), já resolvido pelo App. */
  resumoClassificacao?: readonly LinhaResumoClassificacao[];
  /** Maiores artilheiros da carreira (9.12), já resolvido pelo App. */
  artilhariaCarreira?: readonly ArtilheiroDaCarreira[];
  /** Maiores assistentes da carreira (9.23), já resolvido pelo App. */
  assistenciasCarreira?: readonly AssistenteDaCarreira[];
  /** Ranking de títulos da carreira por clube (9.12), já resolvido pelo App. */
  titulosCarreira?: readonly TitulosDoClube[];
  /** Outros clubes assumíveis na troca de clube (9.21); vazio = card oculto. */
  clubesParaAssumir?: readonly ClubeParaAssumir[];
  onTrocarClube?: (clubeId: number) => void;
}

export function TelaPrincipal({
  nomeTreinador,
  nomeClube,
  dataJogo,
  proximoEvento,
  partidaPendente,
  competicaoDaPendente,
  ultimoAvanco,
  virada,
  nomesDosClubes,
  ocupado,
  erro,
  onAvancar,
  onJogarPartida,
  onSimularRapido,
  onVerEscalacao,
  onVerCompeticoes,
  onVerElenco,
  onVerMercado,
  onVerFinancas,
  onVerBase,
  resumoClassificacao = [],
  artilhariaCarreira = [],
  assistenciasCarreira = [],
  titulosCarreira = [],
  clubesParaAssumir = [],
  onTrocarClube,
}: TelaPrincipalProps) {
  const nomeClubeDe = (id: number) => nomesDosClubes.get(id) ?? `Clube ${id}`;
  const rodadaAvancada = ultimoAvanco?.evento.tipo === "RODADA" ? ultimoAvanco : null;

  const abaParaTopo = (
    aba: "inicio" | "competicao" | "mercado" | "elenco" | "escalacao" | "financas" | "base",
  ) => {
    if (aba === "inicio") return;
    if (aba === "competicao") onVerCompeticoes();
    if (aba === "mercado") onVerMercado?.();
    if (aba === "elenco") onVerElenco();
    if (aba === "escalacao") onVerEscalacao();
    if (aba === "financas") onVerFinancas?.();
    if (aba === "base") onVerBase?.();
  };

  return (
    <div style={{ display: "grid", gap: 0 }}>
      <TopoNavegacao
        nomeClube={nomeClube}
        nomeTreinador={nomeTreinador}
        dataJogo={dataJogo}
        abaAtiva="inicio"
        ocupado={ocupado}
        podeAvancar={proximoEvento !== null && !partidaPendente}
        onAba={abaParaTopo}
        onAvancar={onAvancar}
      />

      <div style={{ padding: "16px 20px", display: "grid", gap: 16 }}>
        <header>
          <h1 style={{ margin: 0, fontSize: 30 }}>
            Bem-vindo de volta, <span style={{ color: TEMA.destaque }}>treinador!</span>
          </h1>
          <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
            O {nomeClube} conta com você para mais uma rodada.
          </p>
        </header>

        {virada && (
          <p
            style={{
              margin: 0,
              padding: "10px 14px",
              border: `1px solid ${TEMA.destaque}`,
              borderRadius: 8,
              background: TEMA.destaqueSuave,
            }}
          >
            A temporada de{" "}
            {rotuloDaTemporada(virada.anoAnterior, virada.temporadas[0]?.competicao.modelo)} acabou
            e já começou{" "}
            {rotuloDaTemporada(virada.anoNovo, virada.temporadas[0]?.competicao.modelo)}:{" "}
            {virada.movimentacoes.length > 0
              ? `${virada.movimentacoes.length} clubes mudaram de divisão (veja em Competições).`
              : "nenhum clube mudou de divisão."}
          </p>
        )}

        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 340px",
            gap: 16,
            alignItems: "start",
          }}
        >
          <div style={{ display: "grid", gap: 16 }}>
            <section style={estiloCard}>
              <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Próximo compromisso</h2>
              {partidaPendente ? (
                <div>
                  <p style={{ margin: "0 0 12px" }}>
                    <strong>
                      {nomeClubeDe(partidaPendente.mandanteId)} x{" "}
                      {nomeClubeDe(partidaPendente.visitanteId)}
                    </strong>{" "}
                    · {competicaoDaPendente ?? "Liga"} · Rodada {partidaPendente.rodada} ·{" "}
                    {formatarData(partidaPendente.data)}
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={onJogarPartida}
                      style={{ ...estiloBotaoDestaque, cursor: ocupado ? "wait" : "pointer" }}
                    >
                      {ocupado ? "Preparando..." : "Jogar partida"}
                    </button>
                    {onSimularRapido && (
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={onSimularRapido}
                        style={{ ...estiloBotaoSecundario, cursor: ocupado ? "wait" : "pointer" }}
                        title="Simula esta partida sem assistir (atalho para testar a virada)"
                      >
                        Simular rápido
                      </button>
                    )}
                  </div>
                </div>
              ) : proximoEvento ? (
                <p style={{ margin: 0 }}>
                  {descreverEvento(proximoEvento)} · {formatarData(proximoEvento.data)}
                </p>
              ) : (
                <p style={{ margin: 0 }}>A temporada acabou.</p>
              )}
            </section>

            <section style={estiloCard}>
              <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Últimos resultados</h2>
              <div style={estiloListaRolavel}>
                {!rodadaAvancada || rodadaAvancada.rodadas.length === 0 ? (
                  <p style={{ margin: 0, color: TEMA.textoSecundario }}>
                    Nenhuma rodada jogada ainda.
                  </p>
                ) : (
                  rodadaAvancada.rodadas.map(({ competicao, resumos }) => (
                    <div key={competicao.id} style={{ marginBottom: 12 }}>
                      <h3 style={{ fontSize: 15, margin: "0 0 6px" }}>
                        {competicao.nome} · Rodada {rodadaAvancada.evento.rodada ?? "?"}
                      </h3>
                      {resumos.map((resumo) => (
                        <div
                          key={resumo.partidaId}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 64px 1fr",
                            padding: "4px 0",
                            borderBottom: `1px solid ${TEMA.borda}`,
                          }}
                        >
                          <span style={{ textAlign: "right" }}>
                            {nomeClubeDe(resumo.mandanteId)}
                          </span>
                          <strong style={{ textAlign: "center" }}>
                            {resumo.golsMandante} x {resumo.golsVisitante}
                          </strong>
                          <span>{nomeClubeDe(resumo.visitanteId)}</span>
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
            <section style={estiloCard}>
              <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Classificação</h2>
              <div style={estiloListaRolavel}>
                {resumoClassificacao.length === 0 ? (
                  <p style={{ margin: 0, color: TEMA.textoSecundario }}>Sem partidas ainda.</p>
                ) : (
                  <div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "36px 1fr 48px",
                        gap: 8,
                        color: TEMA.textoSecundario,
                        fontSize: 13,
                        padding: "4px 8px",
                      }}
                    >
                      <span>Pos.</span>
                      <span>Clube</span>
                      <span style={{ textAlign: "right" }}>Pts</span>
                    </div>
                    {resumoClassificacao.map((linha) => (
                      <div
                        key={linha.posicao}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "36px 1fr 48px",
                          gap: 8,
                          padding: "6px 8px",
                          borderRadius: 6,
                          border: linha.ehMeuClube
                            ? `1px solid ${TEMA.destaque}`
                            : "1px solid transparent",
                          background: linha.ehMeuClube ? TEMA.destaqueSuave : "transparent",
                          fontWeight: linha.ehMeuClube ? 700 : 400,
                        }}
                      >
                        <span>{linha.posicao}</span>
                        <span>{linha.clubeNome}</span>
                        <span style={{ textAlign: "right" }}>{linha.pontos}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {onTrocarClube && clubesParaAssumir.length > 0 && (
              <section style={estiloCard}>
                <h2 style={{ margin: "0 0 4px", fontSize: 18 }}>Trocar de clube</h2>
                <p style={{ margin: "0 0 8px", color: TEMA.textoSecundario, fontSize: 13 }}>
                  Assuma outro clube desta temporada. Com partida pendente, jogue-a antes.
                </p>
                <div style={estiloListaRolavel}>
                  {clubesParaAssumir.map((clube) => (
                    <div
                      key={clube.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        padding: "5px 0",
                        borderBottom: `1px solid ${TEMA.borda}`,
                        fontSize: 14,
                      }}
                    >
                      <span>
                        {clube.nome}{" "}
                        <span style={{ color: TEMA.textoSecundario }}>
                          · rep. {clube.reputacao}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={ocupado || partidaPendente !== null}
                        onClick={() => onTrocarClube(clube.id)}
                        style={{
                          ...estiloBotaoSecundario,
                          padding: "4px 10px",
                          cursor: ocupado || partidaPendente !== null ? "not-allowed" : "pointer",
                          opacity: ocupado || partidaPendente !== null ? 0.5 : 1,
                        }}
                      >
                        Assumir
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(artilhariaCarreira.length > 0 ||
              assistenciasCarreira.length > 0 ||
              titulosCarreira.length > 0) && (
              <section style={estiloCard}>
                <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Recordes da carreira</h2>
                {artilhariaCarreira.length > 0 && (
                  <>
                    <h3
                      style={{
                        fontSize: 14,
                        margin: "0 0 6px",
                        color: TEMA.textoSecundario,
                      }}
                    >
                      Artilharia histórica
                    </h3>
                    {artilhariaCarreira.map((artilheiro) => (
                      <div
                        key={artilheiro.jogadorId}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "3px 0",
                          fontSize: 14,
                        }}
                      >
                        <span>{artilheiro.nome}</span>
                        <strong style={{ color: TEMA.destaque }}>
                          {artilheiro.gols} {artilheiro.gols === 1 ? "gol" : "gols"}
                        </strong>
                      </div>
                    ))}
                  </>
                )}
                {assistenciasCarreira.length > 0 && (
                  <>
                    <h3
                      style={{
                        fontSize: 14,
                        margin: "12px 0 6px",
                        color: TEMA.textoSecundario,
                      }}
                    >
                      Assistências históricas
                    </h3>
                    {assistenciasCarreira.map((assistente) => (
                      <div
                        key={assistente.jogadorId}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "3px 0",
                          fontSize: 14,
                        }}
                      >
                        <span>{assistente.nome}</span>
                        <strong style={{ color: TEMA.destaque }}>
                          {assistente.assistencias}{" "}
                          {assistente.assistencias === 1 ? "assistência" : "assistências"}
                        </strong>
                      </div>
                    ))}
                  </>
                )}
                {titulosCarreira.length > 0 && (
                  <>
                    <h3
                      style={{
                        fontSize: 14,
                        margin: "12px 0 6px",
                        color: TEMA.textoSecundario,
                      }}
                    >
                      Clubes mais campeões
                    </h3>
                    {titulosCarreira.slice(0, 3).map((titulo) => (
                      <div
                        key={titulo.clubeId}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "3px 0",
                          fontSize: 14,
                        }}
                      >
                        <span>{titulo.nome}</span>
                        <span>
                          {titulo.titulos} {titulo.titulos === 1 ? "título" : "títulos"}{" "}
                          <span style={{ color: TEMA.textoSecundario }}>
                            (último em {titulo.ultimoTituloAno})
                          </span>
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
