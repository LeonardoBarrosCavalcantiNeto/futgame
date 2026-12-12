import { useMemo, useState } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import type { Escalacao } from "../../engine/tipos-partida";

export interface TrocaDoIntervalo {
  saiuId: number;
  entrouId: number;
}

interface IntervaloMenuProps {
  escalacao: Escalacao;
  /** Máximo de trocas (3). */
  maximo?: number;
  ocupado: boolean;
  onConfirmar: (trocas: TrocaDoIntervalo[]) => void;
}

function LinhaEscolhivel({
  jogador,
  marcado,
  desabilitado,
  onClick,
}: {
  jogador: Jogador;
  marcado: boolean;
  desabilitado?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={desabilitado}
      onClick={onClick}
      style={{
        display: "grid",
        gridTemplateColumns: "48px 1fr 48px",
        gap: 8,
        padding: "6px 10px",
        borderBottom: "1px solid #374151",
        borderTop: "none",
        borderLeft: "none",
        borderRight: "none",
        background: marcado ? "#1e3a5f" : "transparent",
        color: "inherit",
        font: "inherit",
        textAlign: "left",
        width: "100%",
        boxSizing: "border-box",
        cursor: desabilitado ? "not-allowed" : "pointer",
        opacity: desabilitado ? 0.5 : 1,
      }}
    >
      <strong>{jogador.posicao}</strong>
      <span>{jogador.nome}</span>
      <span style={{ textAlign: "right" }}>{calcularOvr(jogador)}</span>
    </button>
  );
}

/**
 * Menu do intervalo: monte até `maximo` trocas (quem sai ↔ quem entra) e confirme.
 * Confirmar é irreversível: a partida é re-simulada com as trocas e o resultado
 * gravado é o dessa simulação.
 */
export function IntervaloMenu({ escalacao, maximo = 3, ocupado, onConfirmar }: IntervaloMenuProps) {
  const [trocas, setTrocas] = useState<TrocaDoIntervalo[]>([]);
  const [saiuSelecionado, setSaiuSelecionado] = useState<number | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  const saiuIds = useMemo(() => new Set(trocas.map((troca) => troca.saiuId)), [trocas]);
  const entrouIds = useMemo(() => new Set(trocas.map((troca) => troca.entrouId)), [trocas]);
  const noLimite = trocas.length >= maximo;

  function aoClicarTitular(jogador: Jogador) {
    setSaiuSelecionado((atual) => (atual === jogador.id ? null : jogador.id));
  }

  function aoClicarReserva(jogador: Jogador) {
    if (saiuSelecionado === null || noLimite) return;
    const quemSai = escalacao.titulares.find((titular) => titular.id === saiuSelecionado);
    if (!quemSai) return;
    if (jogador.posicao === "GOL" || quemSai.posicao === "GOL") {
      if (jogador.posicao !== quemSai.posicao) return;
    }
    setTrocas((atual) => [...atual, { saiuId: saiuSelecionado, entrouId: jogador.id }]);
    setSaiuSelecionado(null);
  }

  function removerUltima() {
    setTrocas((atual) => atual.slice(0, -1));
  }

  function confirmar() {
    setConfirmando(true);
    onConfirmar(trocas);
  }

  const nomeDe = (id: number) =>
    [...escalacao.titulares, ...escalacao.reservas].find((jogador) => jogador.id === id)?.nome ??
    `Jogador ${id}`;

  return (
    <div
      style={{
        border: "1px solid #2563eb",
        borderRadius: 8,
        padding: "12px 16px",
        background: "#0f172a",
        display: "grid",
        gap: 12,
      }}
    >
      <h2 style={{ margin: 0, fontSize: 20 }}>Intervalo — substituições</h2>
      <p style={{ margin: 0, opacity: 0.85 }}>
        Clique num titular e depois num reserva para trocar (máx. {maximo}). Confirmar é
        irreversível: o segundo tempo é jogado com o time novo.
      </p>

      {trocas.length > 0 && (
        <div>
          <strong>
            Trocas montadas ({trocas.length}/{maximo}):
          </strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {trocas.map((troca) => (
              <li key={`${troca.saiuId}-${troca.entrouId}`}>
                Sai {nomeDe(troca.saiuId)} → entra {nomeDe(troca.entrouId)}
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={ocupado || confirmando}
            onClick={removerUltima}
            style={{ marginTop: 8, padding: "6px 12px", cursor: ocupado ? "wait" : "pointer" }}
          >
            Desfazer última troca
          </button>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <section>
          <h3 style={{ fontSize: 16, margin: "0 0 8px" }}>Em campo (clique em quem sai)</h3>
          <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
            {escalacao.titulares.map((jogador) => (
              <LinhaEscolhivel
                key={jogador.id}
                jogador={jogador}
                marcado={saiuSelecionado === jogador.id}
                desabilitado={saiuIds.has(jogador.id) || ocupado || confirmando}
                onClick={() => aoClicarTitular(jogador)}
              />
            ))}
          </div>
        </section>

        <section>
          <h3 style={{ fontSize: 16, margin: "0 0 8px" }}>Banco (clique em quem entra)</h3>
          <div style={{ border: "1px solid #4b5563", borderRadius: 8 }}>
            {escalacao.reservas.length === 0 ? (
              <p style={{ margin: 0, padding: "8px 10px", opacity: 0.8 }}>Sem reservas.</p>
            ) : (
              escalacao.reservas.map((jogador) => (
                <LinhaEscolhivel
                  key={jogador.id}
                  jogador={jogador}
                  marcado={false}
                  desabilitado={
                    entrouIds.has(jogador.id) ||
                    saiuSelecionado === null ||
                    noLimite ||
                    ocupado ||
                    confirmando
                  }
                  onClick={() => aoClicarReserva(jogador)}
                />
              ))
            )}
          </div>
        </section>
      </div>

      <button
        type="button"
        disabled={ocupado || confirmando}
        onClick={confirmar}
        style={{
          padding: "10px 16px",
          fontSize: 16,
          background: "#2563eb",
          color: "#e5e7eb",
          border: "1px solid #2563eb",
          borderRadius: 6,
          cursor: ocupado || confirmando ? "wait" : "pointer",
        }}
      >
        {confirmando ? "Confirmando..." : "Confirmar e voltar ao jogo"}
      </button>
    </div>
  );
}
