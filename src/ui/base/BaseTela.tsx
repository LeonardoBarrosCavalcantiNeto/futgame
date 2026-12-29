import { useState } from "react";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import { idadeNaData } from "../../core/mercado/valor-jogador";
import { formatarData } from "../principal/formatacao";
import {
  estiloBotaoDestaque,
  estiloBotaoSecundario,
  estiloCard,
  estiloListaRolavel,
  TEMA,
} from "../tema";
import { TopoNavegacao } from "../TopoNavegacao";

interface BaseTelaProps {
  nomeClube: string;
  nomeTreinador: string;
  dataJogo: string;
  base: Jogador[];
  ocupado: boolean;
  erro: string | null;
  podeAvancar: boolean;
  onAvancar: () => void;
  onInicio: () => void;
  onCompeticao: () => void;
  onMercado: () => void;
  onElenco: () => void;
  onEscalacao: () => void;
  onFinancas?: () => void;
  /** Promove o jovem ao elenco (contrato novo; teto 30 validado no serviço). */
  onPromover: (jogadorId: number) => void;
  /** Dispensa o jovem (após confirmação na própria linha). */
  onDispensar: (jogadorId: number) => void;
}

/**
 * Base do clube (9.18): jovens da temporada, separados do elenco. Promover
 * cria o contrato e leva ao elenco; dispensar apaga. Olheiros e detalhes de
 * geração ficam para o futuro (decisão do Leonardo).
 */
export function BaseTela({
  nomeClube,
  nomeTreinador,
  dataJogo,
  base,
  ocupado,
  erro,
  podeAvancar,
  onAvancar,
  onInicio,
  onCompeticao,
  onMercado,
  onElenco,
  onEscalacao,
  onFinancas,
  onPromover,
  onDispensar,
}: BaseTelaProps) {
  const ordenados = [...base].sort((a, b) => calcularOvr(b) - calcularOvr(a) || a.id - b.id);

  return (
    <div>
      <TopoNavegacao
        nomeClube={nomeClube}
        nomeTreinador={nomeTreinador}
        dataJogo={dataJogo}
        abaAtiva="base"
        ocupado={ocupado}
        podeAvancar={podeAvancar}
        onAba={(aba) => {
          if (aba === "inicio") onInicio();
          else if (aba === "competicao") onCompeticao();
          else if (aba === "mercado") onMercado();
          else if (aba === "elenco") onElenco();
          else if (aba === "escalacao") onEscalacao();
          else if (aba === "financas") onFinancas?.();
        }}
        onAvancar={onAvancar}
      />
      <div style={{ display: "grid", gap: 16, padding: "16px 20px" }}>
        <header>
          <h1 style={{ margin: 0, fontSize: 28 }}>Base</h1>
          <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
            Jovens formados no {nomeClube}. Promover leva ao elenco com contrato novo; a cada
            temporada chegam novos nomes.
          </p>
        </header>

        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        <section style={estiloCard}>
          {base.length === 0 ? (
            <p style={{ margin: 0, color: TEMA.textoSecundario }}>
              Nenhum jovem na base agora — novos jovens chegam na virada de temporada.
            </p>
          ) : (
            <div style={estiloListaRolavel}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "48px 1fr 70px 60px 70px 190px",
                  gap: 8,
                  padding: "6px 10px",
                  color: TEMA.textoSecundario,
                  fontSize: 13,
                  borderBottom: `1px solid ${TEMA.borda}`,
                }}
              >
                <span>Posição</span>
                <span>Jogador</span>
                <span style={{ textAlign: "right" }}>Idade</span>
                <span style={{ textAlign: "right" }}>OVR</span>
                <span style={{ textAlign: "right" }}>Pot.</span>
                <span style={{ textAlign: "right" }}>Ações</span>
              </div>
              {ordenados.map((jogador) => (
                <LinhaDaBase
                  key={jogador.id}
                  jogador={jogador}
                  dataJogo={dataJogo}
                  ocupado={ocupado}
                  onPromover={onPromover}
                  onDispensar={onDispensar}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function LinhaDaBase({
  jogador,
  dataJogo,
  ocupado,
  onPromover,
  onDispensar,
}: {
  jogador: Jogador;
  dataJogo: string;
  ocupado: boolean;
  onPromover: (jogadorId: number) => void;
  onDispensar: (jogadorId: number) => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "48px 1fr 70px 60px 70px 190px",
        gap: 8,
        alignItems: "center",
        padding: "7px 10px",
        borderBottom: `1px solid ${TEMA.borda}`,
      }}
    >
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
          {jogador.posicao}
        </span>
      </span>
      <span>
        <strong>{jogador.nome}</strong>{" "}
        <span style={{ color: TEMA.textoSecundario, fontSize: 12 }}>
          · {formatarData(jogador.dataNascimento)}
        </span>
      </span>
      <span style={{ textAlign: "right" }}>{idadeNaData(jogador.dataNascimento, dataJogo)}</span>
      <span style={{ textAlign: "right", color: TEMA.destaque, fontWeight: 800 }}>
        {calcularOvr(jogador)}
      </span>
      <span style={{ textAlign: "right" }}>{jogador.potencial}</span>
      <span style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => onPromover(jogador.id)}
          style={{
            ...estiloBotaoDestaque,
            padding: "5px 10px",
            fontSize: 13,
            cursor: ocupado ? "wait" : "pointer",
          }}
        >
          Promover
        </button>
        {confirmando ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              setConfirmando(false);
              onDispensar(jogador.id);
            }}
            style={{
              ...estiloBotaoSecundario,
              padding: "5px 10px",
              fontSize: 13,
              color: TEMA.erro,
              borderColor: TEMA.erro,
              cursor: ocupado ? "wait" : "pointer",
            }}
          >
            Confirmar
          </button>
        ) : (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => setConfirmando(true)}
            style={{
              ...estiloBotaoSecundario,
              padding: "5px 10px",
              fontSize: 13,
              cursor: ocupado ? "wait" : "pointer",
            }}
          >
            Dispensar
          </button>
        )}
      </span>
    </div>
  );
}
