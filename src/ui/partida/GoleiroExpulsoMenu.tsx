import { useState } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import type { Escalacao } from "../../engine/tipos-partida";
import { estiloBotaoSecundario, TEMA } from "../tema";

export interface EscolhaDoGoleiro {
  jogadorId: number;
  /** Só se o escolhido é o reserva: quem sai para dar lugar a ele. */
  sacrificouId?: number;
}

interface GoleiroExpulsoMenuProps {
  escalacao: Escalacao;
  ocupado: boolean;
  onEscolher: (escolha: EscolhaDoGoleiro) => void;
}

function Linha({
  jogador,
  rotulo,
  onClick,
}: {
  jogador: Jogador;
  rotulo: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "grid",
        gridTemplateColumns: "48px 1fr 48px 1fr",
        gap: 8,
        padding: "8px 10px",
        borderBottom: `1px solid ${TEMA.borda}`,
        borderTop: "none",
        borderLeft: "none",
        borderRight: "none",
        background: "transparent",
        color: TEMA.texto,
        font: "inherit",
        textAlign: "left",
        width: "100%",
        boxSizing: "border-box",
        cursor: "pointer",
      }}
    >
      <strong>{jogador.posicao}</strong>
      <span>{jogador.nome}</span>
      <span style={{ textAlign: "right" }}>{calcularOvr(jogador)}</span>
      <span style={{ color: TEMA.textoSecundario }}>{rotulo}</span>
    </button>
  );
}

/**
 * Menu na expulsão do seu goleiro: escolha quem vai para o gol.
 * - Jogador de linha já em campo: ele troca de vaga (time com 10).
 * - Goleiro reserva: ele entra e um titular de linha sai (escolha quem sacrificar).
 * Confirmar re-simula a partida com a escolha e retoma do lance.
 */
export function GoleiroExpulsoMenu({ escalacao, ocupado, onEscolher }: GoleiroExpulsoMenuProps) {
  const [reservaEscolhido, setReservaEscolhido] = useState<number | null>(null);

  const goleiroReserva = escalacao.reservas.find((jogador) => jogador.posicao === "GOL");

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <h2 style={{ margin: 0, fontSize: 18 }}>Quem vai para o gol?</h2>

      {goleiroReserva && reservaEscolhido === null && (
        <div>
          <strong>Goleiro reserva:</strong>
          <div
            style={{
              border: `1px solid ${TEMA.borda}`,
              borderRadius: 8,
              marginTop: 6,
              background: TEMA.fundo,
            }}
          >
            <Linha
              jogador={goleiroReserva}
              rotulo="Entra no gol (sacrifique um titular)"
              onClick={() => setReservaEscolhido(goleiroReserva.id)}
            />
          </div>
        </div>
      )}

      {reservaEscolhido !== null && (
        <div>
          <strong>Quem sai para o reserva entrar?</strong>
          <div
            style={{
              border: `1px solid ${TEMA.borda}`,
              borderRadius: 8,
              marginTop: 6,
              background: TEMA.fundo,
            }}
          >
            {escalacao.titulares
              .filter((jogador) => jogador.posicao !== "GOL")
              .map((jogador) => (
                <Linha
                  key={jogador.id}
                  jogador={jogador}
                  rotulo="Sai para o reserva"
                  onClick={() =>
                    onEscolher({ jogadorId: reservaEscolhido, sacrificouId: jogador.id })
                  }
                />
              ))}
          </div>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => setReservaEscolhido(null)}
            style={{ ...estiloBotaoSecundario, marginTop: 8, cursor: ocupado ? "wait" : "pointer" }}
          >
            Voltar
          </button>
        </div>
      )}

      {reservaEscolhido === null && (
        <div>
          <strong>Jogador de linha já em campo:</strong>
          <div
            style={{
              border: `1px solid ${TEMA.borda}`,
              borderRadius: 8,
              marginTop: 6,
              background: TEMA.fundo,
            }}
          >
            {escalacao.titulares
              .filter((jogador) => jogador.posicao !== "GOL")
              .map((jogador) => (
                <Linha
                  key={jogador.id}
                  jogador={jogador}
                  rotulo="Vai para o gol"
                  onClick={() => onEscolher({ jogadorId: jogador.id })}
                />
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
