import { useState } from "react";
import type { InfoSlot } from "../../core/modelos/save";
import { formatarData } from "../principal/formatacao";
import { estiloBotaoDestaque, estiloBotaoSecundario, estiloCard, TEMA } from "../tema";

interface TelaInicialProps {
  slots: readonly InfoSlot[];
  ocupado: boolean;
  erro: string | null;
  onContinuar: (slot: number) => void;
  onNovoJogo: (slot: number) => void;
  onApagar: (slot: number) => void;
  onRecarregar?: () => void;
}

/** Tela inicial: continuar uma carreira salva ou começar uma nova em um dos slots. */
export function TelaInicial({
  slots,
  ocupado,
  erro,
  onContinuar,
  onNovoJogo,
  onApagar,
  onRecarregar,
}: TelaInicialProps) {
  const [confirmandoApagar, setConfirmandoApagar] = useState<number | null>(null);

  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 760, margin: "0 auto" }}>
      <header>
        <h1 style={{ margin: 0, fontSize: 30 }}>🏆 Futgame</h1>
        <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
          Continue sua carreira ou comece uma nova.
        </p>
      </header>

      {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

      {slots.length === 0 && onRecarregar && (
        <button
          type="button"
          disabled={ocupado}
          onClick={onRecarregar}
          style={{
            ...estiloBotaoSecundario,
            justifySelf: "start",
            cursor: ocupado ? "wait" : "pointer",
          }}
        >
          ↻ Tentar de novo
        </button>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {slots.map(({ slot, save, erro: erroDoSlot }) => (
          <section
            key={slot}
            style={{ ...estiloCard, display: "flex", alignItems: "center", gap: 14 }}
          >
            <strong
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                background: TEMA.painelClaro,
                border: `1px solid ${save || erroDoSlot ? (erroDoSlot ? TEMA.erro : TEMA.destaque) : TEMA.borda}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                color: erroDoSlot ? TEMA.erro : save ? TEMA.destaque : TEMA.textoSecundario,
                flexShrink: 0,
              }}
            >
              {slot}
            </strong>

            <div style={{ flex: 1 }}>
              <strong>Slot {slot}</strong>
              {erroDoSlot ? (
                <p style={{ margin: "3px 0 0", color: TEMA.erro, fontSize: 14 }}>⚠️ {erroDoSlot}</p>
              ) : save ? (
                <p style={{ margin: "3px 0 0", color: TEMA.textoSecundario, fontSize: 14 }}>
                  {save.nomeTreinador} · {formatarData(save.dataJogo)}
                </p>
              ) : (
                <p style={{ margin: "3px 0 0", color: TEMA.textoSecundario, fontSize: 14 }}>
                  Slot vazio
                </p>
              )}
            </div>

            {erroDoSlot || save ? (
              <>
                {save && (
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => onContinuar(slot)}
                    style={{ ...estiloBotaoDestaque, cursor: ocupado ? "wait" : "pointer" }}
                  >
                    Continuar ›
                  </button>
                )}
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => {
                    if (confirmandoApagar === slot) {
                      setConfirmandoApagar(null);
                      onApagar(slot);
                    } else {
                      setConfirmandoApagar(slot);
                    }
                  }}
                  style={{
                    ...estiloBotaoSecundario,
                    color: TEMA.erro,
                    borderColor: TEMA.erro,
                    background:
                      confirmandoApagar === slot ? "rgba(248,113,113,0.15)" : "transparent",
                    cursor: ocupado ? "wait" : "pointer",
                  }}
                >
                  {confirmandoApagar === slot ? "Confirmar apagar" : "Apagar"}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => onNovoJogo(slot)}
                style={{ ...estiloBotaoDestaque, cursor: ocupado ? "wait" : "pointer" }}
              >
                Novo jogo ›
              </button>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
