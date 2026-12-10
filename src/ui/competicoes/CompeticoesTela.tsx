import type { CSSProperties } from "react";
import type { LigaParaMostrar } from "./agrupar-resultados";

interface CompeticoesTelaProps {
  ligas: LigaParaMostrar[];
  nomesDosClubes: ReadonlyMap<number, string>;
  /** Clube do treinador, destacado na tabela. */
  clubeId: number;
  ocupado: boolean;
  erro: string | null;
  onVoltar: () => void;
}

const estiloSecao: CSSProperties = {
  border: "1px solid #4b5563",
  borderRadius: 8,
  padding: "12px 16px",
};

const estiloColunasTabela = "32px 1fr 36px 32px 32px 32px 32px 40px 40px 48px";

function Tabela({
  liga,
  nomesDosClubes,
  clubeId,
}: { liga: LigaParaMostrar } & Pick<CompeticoesTelaProps, "nomesDosClubes" | "clubeId">) {
  return (
    <div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: estiloColunasTabela,
          gap: 4,
          padding: "6px 8px",
          fontSize: 13,
          opacity: 0.8,
          borderBottom: "1px solid #4b5563",
        }}
      >
        <span>#</span>
        <span>Clube</span>
        <span style={{ textAlign: "right" }}>P</span>
        <span style={{ textAlign: "right" }}>J</span>
        <span style={{ textAlign: "right" }}>V</span>
        <span style={{ textAlign: "right" }}>E</span>
        <span style={{ textAlign: "right" }}>D</span>
        <span style={{ textAlign: "right" }}>GP</span>
        <span style={{ textAlign: "right" }}>GC</span>
        <span style={{ textAlign: "right" }}>SG</span>
      </div>
      {liga.classificacao.map((linha) => (
        <div
          key={linha.clubeId}
          style={{
            display: "grid",
            gridTemplateColumns: estiloColunasTabela,
            gap: 4,
            padding: "5px 8px",
            borderBottom: "1px solid #374151",
            fontWeight: linha.clubeId === clubeId ? 700 : 400,
            background: linha.clubeId === clubeId ? "#1e3a5f" : "transparent",
          }}
        >
          <span>{linha.posicao}</span>
          <span>{nomesDosClubes.get(linha.clubeId) ?? `Clube ${linha.clubeId}`}</span>
          <strong style={{ textAlign: "right" }}>{linha.pontos}</strong>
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
      ))}
    </div>
  );
}

export function CompeticoesTela({
  ligas,
  nomesDosClubes,
  clubeId,
  ocupado,
  erro,
  onVoltar,
}: CompeticoesTelaProps) {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 16 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28 }}>Competições</h1>
      </header>

      {erro && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erro}</p>}

      {ligas.map((liga) => (
        <section key={liga.nome} style={estiloSecao}>
          <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>{liga.nome}</h2>
          <Tabela liga={liga} nomesDosClubes={nomesDosClubes} clubeId={clubeId} />

          <h3 style={{ fontSize: 16, margin: "18px 0 8px" }}>Artilharia</h3>
          {liga.artilharia.length === 0 ? (
            <p style={{ margin: 0, opacity: 0.8 }}>Nenhum gol marcado ainda nesta liga.</p>
          ) : (
            <div>
              {liga.artilharia.map((artilheiro, indice) => (
                <div
                  key={`${artilheiro.nome}-${artilheiro.clube}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "32px 1fr auto",
                    gap: 8,
                    padding: "4px 0",
                    borderBottom: "1px solid #374151",
                  }}
                >
                  <span>{indice + 1}º</span>
                  <span>
                    {artilheiro.nome} ({artilheiro.clube})
                  </span>
                  <strong>{artilheiro.gols}</strong>
                </div>
              ))}
            </div>
          )}

          <h3 style={{ fontSize: 16, margin: "18px 0 8px" }}>Cartões</h3>
          {liga.cartoes.length === 0 ? (
            <p style={{ margin: 0, opacity: 0.8 }}>Nenhum cartão ainda nesta liga.</p>
          ) : (
            <div>
              {liga.cartoes.map((cartonado) => (
                <div
                  key={`${cartonado.nome}-${cartonado.clube}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr auto auto",
                    gap: 8,
                    padding: "4px 0",
                    borderBottom: "1px solid #374151",
                  }}
                >
                  <span>
                    {cartonado.nome} ({cartonado.clube})
                  </span>
                  <span style={{ color: "#facc15" }}>{cartonado.amarelos}×🟨</span>
                  <span style={{ color: "#f87171" }}>{cartonado.vermelhos}×🟥</span>
                </div>
              ))}
            </div>
          )}

          <h3 style={{ fontSize: 16, margin: "18px 0 8px" }}>Resultados</h3>
          {liga.rodadas.length === 0 ? (
            <p style={{ margin: 0, opacity: 0.8 }}>Nenhuma partida jogada ainda nesta liga.</p>
          ) : (
            [...liga.rodadas].reverse().map(({ rodada, jogos }) => (
              <div key={rodada} style={{ marginBottom: 12 }}>
                <h4 style={{ fontSize: 15, margin: "0 0 6px" }}>Rodada {rodada}</h4>
                {jogos.map((jogo) => (
                  <div
                    key={jogo.partidaId}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 64px 1fr",
                      padding: "4px 0",
                      borderBottom: "1px solid #374151",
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
            ))
          )}
        </section>
      ))}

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
