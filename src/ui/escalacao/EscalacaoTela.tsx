import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import type { Escalacao } from "../../engine/tipos-partida";

interface EscalacaoTelaProps {
  nomeTreinador: string;
  nomeClube: string;
  escalacao: Escalacao;
  ocupado: boolean;
  erro: string | null;
  onJogar: () => void;
  /** Se presente, mostra um botão para voltar à tela anterior. */
  onVoltar?: () => void;
}

function Linha({ numero, jogador }: { numero: number; jogador: Jogador }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "32px 48px 1fr 48px",
        gap: 8,
        padding: "6px 10px",
        borderBottom: "1px solid #374151",
      }}
    >
      <span>{numero}</span>
      <strong>{jogador.posicao}</strong>
      <span>{jogador.nome}</span>
      <span style={{ textAlign: "right" }}>{calcularOvr(jogador)}</span>
    </div>
  );
}

function Bloco({
  titulo,
  jogadores,
  primeiroNumero,
}: {
  titulo: string;
  jogadores: Jogador[];
  primeiroNumero: number;
}) {
  return (
    <section>
      <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{titulo}</h2>
      <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "32px 48px 1fr 48px",
            gap: 8,
            padding: "6px 10px",
            borderBottom: "1px solid #4b5563",
            opacity: 0.7,
            fontSize: 13,
          }}
        >
          <span>Nº</span>
          <span>Pos</span>
          <span>Nome</span>
          <span style={{ textAlign: "right" }}>OVR</span>
        </div>
        {jogadores.map((jogador, i) => (
          <Linha key={jogador.id} numero={primeiroNumero + i} jogador={jogador} />
        ))}
      </div>
    </section>
  );
}

export function EscalacaoTela({
  nomeTreinador,
  nomeClube,
  escalacao,
  ocupado,
  erro,
  onJogar,
  onVoltar,
}: EscalacaoTelaProps) {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 16 }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 28 }}>{nomeClube}</h1>
        <p style={{ margin: "4px 0 0", opacity: 0.8 }}>
          Treinador: {nomeTreinador} · Formação {escalacao.formacao}
        </p>
      </header>
      <Bloco titulo="Titulares" jogadores={escalacao.titulares} primeiroNumero={1} />
      <Bloco titulo="Reservas" jogadores={escalacao.reservas} primeiroNumero={12} />
      {erro && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erro}</p>}
      <button
        type="button"
        disabled={ocupado}
        onClick={onJogar}
        style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
      >
        {ocupado ? "Preparando partida..." : "Jogar partida"}
      </button>
      {onVoltar && (
        <button
          type="button"
          disabled={ocupado}
          onClick={onVoltar}
          style={{ padding: "10px 16px", fontSize: 16, cursor: ocupado ? "wait" : "pointer" }}
        >
          Voltar
        </button>
      )}
    </div>
  );
}
