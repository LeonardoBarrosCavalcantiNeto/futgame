import type { CSSProperties } from "react";
import type { EventoCalendario } from "../../core/calendario/calendario-temporada";
import type { Partida } from "../../core/modelos/partida";
import type { ResultadoDoAvanco } from "../../data/servico-avanco";
import type { ResultadoDaVirada } from "../../data/servico-virada";
import { descreverEvento, formatarData } from "./formatacao";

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
}

const estiloBotao: CSSProperties = {
  padding: "10px 16px",
  fontSize: 16,
  border: "1px solid #334155",
  borderRadius: 6,
  background: "#1e293b",
  color: "#e5e7eb",
  cursor: "pointer",
};

const estiloBotaoPrincipal: CSSProperties = { ...estiloBotao, background: "#2563eb" };

const estiloSecao: CSSProperties = {
  border: "1px solid #4b5563",
  borderRadius: 8,
  padding: "12px 16px",
};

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
}: TelaPrincipalProps) {
  const nomeClubeDe = (id: number) => nomesDosClubes.get(id) ?? `Clube ${id}`;
  const rodadaAvancada = ultimoAvanco?.evento.tipo === "RODADA" ? ultimoAvanco : null;

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 16 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28 }}>{nomeClube}</h1>
        <p style={{ margin: "4px 0 0", opacity: 0.8 }}>
          Treinador: {nomeTreinador} · {formatarData(dataJogo)}
        </p>
      </header>

      {virada && (
        <p
          style={{
            margin: 0,
            padding: "10px 14px",
            border: "1px solid #2563eb",
            borderRadius: 8,
            background: "#1e3a5f",
          }}
        >
          A temporada de {virada.anoAnterior} acabou e já começou {virada.anoNovo}:{" "}
          {virada.movimentacoes.length > 0
            ? `${virada.movimentacoes.length} clubes mudaram de divisão (veja em Competições).`
            : "nenhum clube mudou de divisão."}
        </p>
      )}

      <section style={estiloSecao}>
        <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Próximo compromisso</h2>
        {partidaPendente ? (
          <p style={{ margin: 0 }}>
            Jogue a partida do seu clube antes de avançar:{" "}
            <strong>
              {nomeClubeDe(partidaPendente.mandanteId)} x {nomeClubeDe(partidaPendente.visitanteId)}
            </strong>{" "}
            · {competicaoDaPendente ?? "Liga"} · Rodada {partidaPendente.rodada} ·{" "}
            {formatarData(partidaPendente.data)}
          </p>
        ) : proximoEvento ? (
          <p style={{ margin: 0 }}>
            {descreverEvento(proximoEvento)} · {formatarData(proximoEvento.data)}
          </p>
        ) : (
          <p style={{ margin: 0 }}>A temporada acabou.</p>
        )}
      </section>

      <section style={estiloSecao}>
        <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Últimos resultados</h2>
        {!rodadaAvancada || rodadaAvancada.rodadas.length === 0 ? (
          <p style={{ margin: 0, opacity: 0.8 }}>Nenhuma rodada jogada ainda.</p>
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
                    borderBottom: "1px solid #374151",
                  }}
                >
                  <span style={{ textAlign: "right" }}>{nomeClubeDe(resumo.mandanteId)}</span>
                  <strong style={{ textAlign: "center" }}>
                    {resumo.golsMandante} x {resumo.golsVisitante}
                  </strong>
                  <span>{nomeClubeDe(resumo.visitanteId)}</span>
                </div>
              ))}
            </div>
          ))
        )}
      </section>

      {erro && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erro}</p>}

      <div style={{ display: "flex", gap: 8 }}>
        {partidaPendente ? (
          <>
            <button
              type="button"
              disabled={ocupado}
              onClick={onJogarPartida}
              style={{ ...estiloBotaoPrincipal, cursor: ocupado ? "wait" : "pointer" }}
            >
              {ocupado ? "Preparando..." : "Jogar partida"}
            </button>
            {onSimularRapido && (
              <button
                type="button"
                disabled={ocupado}
                onClick={onSimularRapido}
                style={{ ...estiloBotao, cursor: ocupado ? "wait" : "pointer" }}
                title="Simula esta partida sem assistir (atalho para testar a virada)"
              >
                Simular rápido
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            disabled={ocupado || proximoEvento === null}
            onClick={onAvancar}
            style={{
              ...estiloBotaoPrincipal,
              cursor: ocupado || proximoEvento === null ? "not-allowed" : "pointer",
              opacity: proximoEvento === null ? 0.5 : 1,
            }}
          >
            {ocupado ? "Avançando..." : "Avançar"}
          </button>
        )}
        <button
          type="button"
          disabled={ocupado}
          onClick={onVerEscalacao}
          style={{ ...estiloBotao, cursor: ocupado ? "wait" : "pointer" }}
        >
          Ver escalação
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={onVerCompeticoes}
          style={{ ...estiloBotao, cursor: ocupado ? "wait" : "pointer" }}
        >
          Ver competições
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={onVerElenco}
          style={{ ...estiloBotao, cursor: ocupado ? "wait" : "pointer" }}
        >
          Ver elenco
        </button>
        {onVerMercado && (
          <button
            type="button"
            disabled={ocupado}
            onClick={onVerMercado}
            style={{ ...estiloBotao, cursor: ocupado ? "wait" : "pointer" }}
          >
            Mercado
          </button>
        )}
      </div>
    </div>
  );
}
