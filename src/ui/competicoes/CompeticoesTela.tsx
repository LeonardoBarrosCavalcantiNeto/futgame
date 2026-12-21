import { useState, type CSSProperties } from "react";
import type { LinhaClassificacao } from "../../core/competicoes/classificacao";
import { TopoNavegacao } from "../TopoNavegacao";
import { estiloBotaoDestaque, estiloCard, estiloListaRolavel, TEMA } from "../tema";
import type { LigaParaMostrar } from "./agrupar-resultados";

interface CompeticoesTelaProps {
  ligas: LigaParaMostrar[];
  nomesDosClubes: ReadonlyMap<number, string>;
  nomeClube: string;
  nomeTreinador: string;
  dataJogo: string;
  clubeId: number;
  ocupado: boolean;
  erro: string | null;
  podeAvancar: boolean;
  onVoltar: () => void;
  onAvancar: () => void;
  onInicio: () => void;
  onMercado: () => void;
  onElenco: () => void;
  onEscalacao: () => void;
  onFinancas?: () => void;
}

const estiloColunasTabela = "36px 1fr 52px 40px 40px 40px 40px 44px 44px 52px";

function meuResumo(liga: LigaParaMostrar, clubeId: number): LinhaClassificacao | undefined {
  return liga.classificacao.find((linha) => linha.clubeId === clubeId);
}

function Tabela({
  liga,
  nomesDosClubes,
  clubeId,
}: {
  liga: LigaParaMostrar;
  nomesDosClubes: ReadonlyMap<number, string>;
  clubeId: number;
}) {
  return (
    <div style={estiloListaRolavel}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: estiloColunasTabela,
          gap: 4,
          padding: "6px 10px",
          fontSize: 13,
          color: TEMA.textoSecundario,
          borderBottom: `1px solid ${TEMA.borda}`,
        }}
      >
        <span>Pos.</span>
        <span>Clube</span>
        <span style={{ textAlign: "right" }}>Pts</span>
        <span style={{ textAlign: "right" }}>J</span>
        <span style={{ textAlign: "right" }}>V</span>
        <span style={{ textAlign: "right" }}>E</span>
        <span style={{ textAlign: "right" }}>D</span>
        <span style={{ textAlign: "right" }}>GP</span>
        <span style={{ textAlign: "right" }}>GC</span>
        <span style={{ textAlign: "right" }}>SG</span>
      </div>
      {liga.classificacao.map((linha) => {
        const meu = linha.clubeId === clubeId;
        return (
          <div
            key={linha.clubeId}
            style={{
              display: "grid",
              gridTemplateColumns: estiloColunasTabela,
              gap: 4,
              padding: "7px 10px",
              borderBottom: `1px solid ${TEMA.borda}`,
              border: meu ? `1px solid ${TEMA.destaque}` : "1px solid transparent",
              borderRadius: 6,
              background: meu ? "rgba(250,204,21,0.12)" : "transparent",
              fontWeight: meu ? 700 : 400,
            }}
          >
            <span>{linha.posicao}</span>
            <span>{nomesDosClubes.get(linha.clubeId) ?? `Clube ${linha.clubeId}`}</span>
            <strong style={{ textAlign: "right", color: TEMA.destaque }}>{linha.pontos}</strong>
            <span style={{ textAlign: "right" }}>{linha.jogos}</span>
            <span style={{ textAlign: "right" }}>{linha.vitorias}</span>
            <span style={{ textAlign: "right" }}>{linha.empates}</span>
            <span style={{ textAlign: "right" }}>{linha.derrotas}</span>
            <span style={{ textAlign: "right" }}>{linha.golsPro}</span>
            <span style={{ textAlign: "right" }}>{linha.golsContra}</span>
            <span style={{ textAlign: "right" }}>
              {linha.saldo > 0 ? `+${linha.saldo}` : linha.saldo}
            </span>
          </div>
        );
      })}
    </div>
  );
}

type AbaLateral = "artilharia" | "cartoes";

function TabelaLateral({ liga }: { liga: LigaParaMostrar }) {
  const [aba, setAba] = useState<AbaLateral>("artilharia");

  const estiloAba = (ativa: boolean) => ({
    padding: "6px 12px",
    borderRadius: 8,
    border: `1px solid ${ativa ? TEMA.destaque : TEMA.borda}`,
    background: ativa ? TEMA.destaque : "transparent",
    color: ativa ? TEMA.destaqueTexto : TEMA.textoSecundario,
    fontWeight: ativa ? 700 : 500,
    cursor: "pointer" as const,
  });

  return (
    <div>
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        <button
          type="button"
          onClick={() => setAba("artilharia")}
          style={estiloAba(aba === "artilharia")}
        >
          ⚽ Artilharia
        </button>
        <button
          type="button"
          onClick={() => setAba("cartoes")}
          style={estiloAba(aba === "cartoes")}
        >
          🟨 Cartões
        </button>
      </div>

      {aba === "artilharia" ? (
        liga.artilharia.length === 0 ? (
          <p style={{ margin: 0, color: TEMA.textoSecundario }}>Nenhum gol marcado ainda.</p>
        ) : (
          <div style={estiloListaRolavel}>
            {liga.artilharia.map((artilheiro, indice) => (
              <div
                key={`${artilheiro.nome}-${artilheiro.clube}`}
                style={{
                  display: "grid",
                  gridTemplateColumns: "36px 1fr auto",
                  gap: 8,
                  padding: "5px 0",
                  borderBottom: `1px solid ${TEMA.borda}`,
                }}
              >
                <span>{indice + 1}º</span>
                <span>
                  {artilheiro.nome}{" "}
                  <span style={{ color: TEMA.textoSecundario }}>({artilheiro.clube})</span>
                </span>
                <strong style={{ color: TEMA.destaque }}>{artilheiro.gols}</strong>
              </div>
            ))}
          </div>
        )
      ) : liga.cartoes.length === 0 ? (
        <p style={{ margin: 0, color: TEMA.textoSecundario }}>Nenhum cartão ainda.</p>
      ) : (
        <div style={estiloListaRolavel}>
          {liga.cartoes.map((cartonado) => (
            <div
              key={`${cartonado.nome}-${cartonado.clube}`}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr auto auto",
                gap: 8,
                padding: "5px 0",
                borderBottom: `1px solid ${TEMA.borda}`,
              }}
            >
              <span>
                {cartonado.nome}{" "}
                <span style={{ color: TEMA.textoSecundario }}>({cartonado.clube})</span>
              </span>
              <span style={{ color: "#facc15" }}>{cartonado.amarelos}×🟨</span>
              <span style={{ color: "#f87171" }}>{cartonado.vermelhos}×🟥</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SecaoDeGrupos({
  liga,
  nomesDosClubes,
}: {
  liga: LigaParaMostrar;
  nomesDosClubes: ReadonlyMap<number, string>;
}) {
  if (!liga.grupos || liga.grupos.length === 0) return null;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {liga.grupos.map((grupo) => (
        <section key={grupo.nome} style={estiloCard}>
          <h3 style={{ margin: "0 0 8px", fontSize: 17 }}>{grupo.nome}</h3>
          <p style={{ margin: "0 0 8px", color: TEMA.textoSecundario, fontSize: 13 }}>
            {grupo.jogos} jogo(s) disputado(s)
          </p>
          <div style={estiloListaRolavel}>
            {grupo.classificacao.map((linha, indice) => (
              <div
                key={linha.clubeId}
                style={{
                  display: "grid",
                  gridTemplateColumns: "36px 1fr 44px 44px",
                  gap: 8,
                  padding: "5px 4px",
                  borderBottom: `1px solid ${TEMA.borda}`,
                }}
              >
                <span>{indice + 1}º</span>
                <span>
                  {nomesDosClubes.get(linha.clubeId) ??
                    grupo.clubes[indice] ??
                    `Clube ${linha.clubeId}`}
                </span>
                <strong style={{ textAlign: "right", color: TEMA.destaque }}>{linha.pontos}</strong>
                <span style={{ textAlign: "right", color: TEMA.textoSecundario }}>
                  {linha.jogos}J
                </span>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function SecaoDePlayoffs({ liga }: { liga: LigaParaMostrar }) {
  if (!liga.playoffs || liga.playoffs.length === 0) return null;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {liga.playoffs.map((fase) => (
        <section key={fase.nome} style={estiloCard}>
          <h3 style={{ margin: "0 0 10px", fontSize: 17 }}>{fase.nome}</h3>
          <div style={estiloListaRolavel}>
            {fase.confrontos.map((confronto, indice) => (
              <div
                key={indice}
                style={{ padding: "8px 0", borderBottom: `1px solid ${TEMA.borda}` }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr auto 1fr",
                    alignItems: "center",
                  }}
                >
                  <span style={{ textAlign: "right" }}>{confronto.mandante}</span>
                  <strong style={{ padding: "0 10px", color: TEMA.destaque }}>
                    {confronto.agregado ?? "x"}
                  </strong>
                  <span>{confronto.visitante}</span>
                </div>
                {confronto.jogos.map((jogo, j) => (
                  <div
                    key={j}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr auto 1fr",
                      fontSize: 12,
                      color: TEMA.textoSecundario,
                      padding: "2px 0",
                    }}
                  >
                    <span style={{ textAlign: "right" }}>
                      {jogo.mandante} {jogo.placar} {jogo.visitante}
                    </span>
                    <span />
                    <span>{jogo.data}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * Competições no estilo do esboço: primeiro a lista de ligas (com posição/pontos
 * do meu clube); clicando numa, abre a tabela completa com meu resumo ao lado.
 */
export function CompeticoesTela({
  ligas,
  nomesDosClubes,
  nomeClube,
  nomeTreinador,
  dataJogo,
  clubeId,
  ocupado,
  erro,
  podeAvancar,
  onVoltar,
  onAvancar,
  onInicio,
  onMercado,
  onElenco,
  onEscalacao,
  onFinancas,
}: CompeticoesTelaProps) {
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const ligaSelecionada = ligas.find((l) => l.nome === selecionada) ?? null;

  const estiloCartaoLiga = (ativa: boolean): CSSProperties => ({
    display: "grid",
    gridTemplateColumns: "90px 1fr 110px 80px",
    gap: 16,
    alignItems: "center",
    width: "100%",
    textAlign: "left",
    padding: "16px 20px",
    background: ativa ? "rgba(250,204,21,0.1)" : TEMA.painel,
    border: ativa ? `1px solid ${TEMA.destaque}` : `1px solid ${TEMA.borda}`,
    borderRadius: 10,
    color: TEMA.texto,
    font: "inherit",
    cursor: "pointer",
  });

  return (
    <div>
      <TopoNavegacao
        nomeClube={nomeClube}
        nomeTreinador={nomeTreinador}
        dataJogo={dataJogo}
        abaAtiva="competicao"
        ocupado={ocupado}
        podeAvancar={podeAvancar}
        onAba={(aba) => {
          if (aba === "inicio") onInicio();
          else if (aba === "mercado") onMercado();
          else if (aba === "elenco") onElenco();
          else if (aba === "escalacao") onEscalacao();
          else if (aba === "financas") onFinancas?.();
        }}
        onAvancar={onAvancar}
      />

      <div style={{ padding: "16px 20px", display: "grid", gap: 16 }}>
        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        {!ligaSelecionada ? (
          <>
            <header>
              <h1 style={{ margin: 0, fontSize: 28 }}>🏆 Competições</h1>
              <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
                Acompanhe o desempenho do {nomeClube} nas principais competições.
              </p>
            </header>

            <div style={{ display: "grid", gap: 12 }}>
              {ligas.map((liga) => {
                const minha = meuResumo(liga, clubeId);
                return (
                  <button
                    key={liga.nome}
                    type="button"
                    disabled={ocupado}
                    onClick={() => setSelecionada(liga.nome)}
                    style={estiloCartaoLiga(false)}
                  >
                    <span
                      aria-hidden
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 72,
                        height: 72,
                        borderRadius: 10,
                        background: TEMA.painelClaro,
                        border: `1px solid ${TEMA.borda}`,
                        fontSize: 22,
                      }}
                    >
                      🏆
                    </span>
                    <span>
                      <strong style={{ display: "block", fontSize: 18 }}>{liga.nome}</strong>
                      <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>
                        {liga.copa
                          ? "Mata-mata · jogo único e ida e volta"
                          : "Pontos corridos · turno e returno"}
                      </span>
                    </span>
                    <span style={{ textAlign: "center" }}>
                      <span style={{ display: "block", color: TEMA.textoSecundario, fontSize: 12 }}>
                        Posição
                      </span>
                      <strong style={{ color: TEMA.destaque, fontSize: 24 }}>
                        {minha ? `${minha.posicao}º` : "—"}
                      </strong>
                    </span>
                    <span style={{ textAlign: "center" }}>
                      <span style={{ display: "block", color: TEMA.textoSecundario, fontSize: 12 }}>
                        Pts
                      </span>
                      <strong style={{ fontSize: 24 }}>{minha?.pontos ?? 0}</strong>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <header>
              <h1 style={{ margin: 0, fontSize: 28 }}>🏆 {ligaSelecionada.nome}</h1>
              <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
                {ligaSelecionada.copa
                  ? "Mata-mata"
                  : ligaSelecionada.secao === "grupos"
                    ? "Fase de grupos"
                    : ligaSelecionada.secao === "playoffs"
                      ? "Playoffs"
                      : ligaSelecionada.secao === "suico"
                        ? "Sistema suíço · tabela única"
                        : "Tabela de Classificação"}
              </p>
            </header>

            {ligaSelecionada.secao === "grupos" && (
              <SecaoDeGrupos liga={ligaSelecionada} nomesDosClubes={nomesDosClubes} />
            )}
            {ligaSelecionada.playoffs && ligaSelecionada.playoffs.length > 0 && (
              <SecaoDePlayoffs liga={ligaSelecionada} />
            )}

            {ligaSelecionada.copa ? (
              <div style={{ display: "grid", gap: 16 }}>
                {ligaSelecionada.copa.map((fase) => (
                  <section key={fase.nome} style={estiloCard}>
                    <h3 style={{ margin: "0 0 10px", fontSize: 17 }}>{fase.nome}</h3>
                    <div style={estiloListaRolavel}>
                      {fase.confrontos.map((confronto, indice) => (
                        <div
                          key={indice}
                          style={{
                            padding: "8px 0",
                            borderBottom: `1px solid ${TEMA.borda}`,
                          }}
                        >
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr auto 1fr",
                              alignItems: "center",
                            }}
                          >
                            <span style={{ textAlign: "right" }}>{confronto.mandante}</span>
                            <strong style={{ padding: "0 10px", color: TEMA.destaque }}>
                              {confronto.agregado ?? "x"}
                            </strong>
                            <span>{confronto.visitante}</span>
                          </div>
                          {confronto.jogos.map((jogo, j) => (
                            <div
                              key={j}
                              style={{
                                display: "grid",
                                gridTemplateColumns: "1fr auto 1fr",
                                fontSize: 12,
                                color: TEMA.textoSecundario,
                                padding: "2px 0",
                              }}
                            >
                              <span style={{ textAlign: "right" }}>
                                {jogo.mandante} {jogo.placar} {jogo.visitante}
                              </span>
                              <span />
                              <span>{jogo.data}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 300px",
                    gap: 16,
                    alignItems: "start",
                  }}
                >
                  <section style={estiloCard}>
                    <Tabela
                      liga={ligaSelecionada}
                      nomesDosClubes={nomesDosClubes}
                      clubeId={clubeId}
                    />
                  </section>

                  <aside style={estiloCard}>
                    <TabelaLateral liga={ligaSelecionada} />
                  </aside>
                </div>
              </>
            )}

            {!ligaSelecionada.copa && (
              <section style={estiloCard}>
                <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>📅 Resultados</h3>
                {ligaSelecionada.rodadas.length === 0 ? (
                  <p style={{ margin: 0, color: TEMA.textoSecundario }}>
                    Nenhuma partida jogada ainda.
                  </p>
                ) : (
                  <div style={estiloListaRolavel}>
                    {[...ligaSelecionada.rodadas].reverse().map(({ rodada, jogos }) => (
                      <div key={rodada} style={{ marginBottom: 12 }}>
                        <h4 style={{ fontSize: 15, margin: "0 0 6px" }}>Rodada {rodada}</h4>
                        {jogos.map((jogo) => (
                          <div
                            key={jogo.partidaId}
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 64px 1fr",
                              padding: "4px 0",
                              borderBottom: `1px solid ${TEMA.borda}`,
                            }}
                          >
                            <span style={{ textAlign: "right" }}>{jogo.mandante}</span>
                            <strong style={{ textAlign: "center" }}>
                              {jogo.golsMandante} x {jogo.golsVisitante}
                            </strong>
                            <span>{jogo.visitante}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}

        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => (ligaSelecionada ? setSelecionada(null) : onVoltar())}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: `1px solid ${TEMA.borda}`,
              background: "transparent",
              color: TEMA.texto,
              cursor: ocupado ? "wait" : "pointer",
            }}
          >
            ← {ligaSelecionada ? "Voltar às competições" : "Voltar"}
          </button>
          {ligaSelecionada && (
            <button
              type="button"
              disabled={ocupado}
              onClick={onVoltar}
              style={{ ...estiloBotaoDestaque, cursor: ocupado ? "wait" : "pointer" }}
            >
              📅 Ver Calendário {"›"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
