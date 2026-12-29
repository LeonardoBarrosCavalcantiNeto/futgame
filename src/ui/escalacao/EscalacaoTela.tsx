import type { Jogador } from "../../core/modelos/jogador";
import { calcularOvr } from "../../core/ovr/calcular-ovr";
import type { Escalacao } from "../../engine/tipos-partida";
import {
  estiloBotaoDestaque,
  estiloBotaoSecundario,
  estiloCard,
  estiloListaRolavel,
  TEMA,
} from "../tema";
import { TopoNavegacao } from "../TopoNavegacao";
import { EscalacaoEditor } from "./EscalacaoEditor";

interface EscalacaoTelaProps {
  nomeTreinador: string;
  nomeClube: string;
  dataJogo: string;
  podeAvancar: boolean;
  onAvancar: () => void;
  onInicio: () => void;
  onCompeticao: () => void;
  onMercado: () => void;
  onElenco: () => void;
  onFinancas?: () => void;
  onBase?: () => void;
  escalacao: Escalacao;
  /** Elenco completo do clube (para montar a escalação em outra formação). */
  elenco: Jogador[];
  ocupado: boolean;
  erro: string | null;
  onJogar: () => void;
  /** Se presente, mostra um botão para voltar à tela anterior. */
  onVoltar?: () => void;
  /** Chamado a cada troca no editor (o App guarda a escalação em edição). */
  onEscalacaoChange?: (escalacao: Escalacao) => void;
  /** Se presente, mostra o botão Salvar (grava no banco e volta à principal). */
  onSalvar?: () => void;
  /** Tática atual (mentalidade/linhas), editável no editor. */
  tatica?: import("../../engine/tatica").Tatica;
  onTaticaChange?: (tatica: import("../../engine/tatica").Tatica) => void;
  /** Jogadores indisponíveis agora (suspensos/lesionados), marcados no editor. */
  indisponiveis?: ReadonlySet<number>;
  /** Aplica a sugestão do assistente de escalação (9.16). */
  onAplicarSugestao?: () => void;
  /** Critérios da última sugestão aplicada (explicação do assistente). */
  criteriosSugestao?: readonly string[];
}

function Linha({ numero, jogador }: { numero: number; jogador: Jogador }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "32px 48px 1fr 48px",
        gap: 8,
        padding: "6px 10px",
        borderBottom: `1px solid ${TEMA.borda}`,
      }}
    >
      <span style={{ color: TEMA.textoSecundario }}>{numero}</span>
      <strong>{jogador.posicao}</strong>
      <span>{jogador.nome}</span>
      <span style={{ textAlign: "right", color: TEMA.destaque, fontWeight: 700 }}>
        {calcularOvr(jogador)}
      </span>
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
    <section style={estiloCard}>
      <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{titulo}</h2>
      <div style={estiloListaRolavel}>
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
  dataJogo,
  podeAvancar,
  onAvancar,
  onInicio,
  onCompeticao,
  onMercado,
  onElenco,
  onFinancas,
  onBase,
  escalacao,
  elenco,
  ocupado,
  erro,
  onJogar,
  onVoltar,
  onEscalacaoChange,
  onSalvar,
  tatica,
  onTaticaChange,
  indisponiveis,
  onAplicarSugestao,
  criteriosSugestao,
}: EscalacaoTelaProps) {
  return (
    <div>
      <TopoNavegacao
        nomeClube={nomeClube}
        nomeTreinador={nomeTreinador}
        dataJogo={dataJogo}
        abaAtiva="escalacao"
        ocupado={ocupado}
        podeAvancar={podeAvancar}
        onAba={(aba) => {
          if (aba === "inicio") onInicio();
          else if (aba === "competicao") onCompeticao();
          else if (aba === "mercado") onMercado();
          else if (aba === "elenco") onElenco();
          else if (aba === "financas") onFinancas?.();
          else if (aba === "base") onBase?.();
        }}
        onAvancar={onAvancar}
      />
      <div style={{ display: "grid", gap: 14, padding: "16px 20px" }}>
        <header>
          <h1 style={{ margin: 0, fontSize: 28 }}>
            Escalação{" "}
            <span
              style={{
                fontSize: 15,
                background: TEMA.painelClaro,
                border: `1px solid ${TEMA.borda}`,
                borderRadius: 6,
                padding: "2px 9px",
                verticalAlign: "middle",
              }}
            >
              {escalacao.formacao}
            </span>
          </h1>
          <p style={{ margin: "4px 0 0", color: TEMA.textoSecundario }}>
            Confira a escalação do {nomeClube} para a partida · Técnico: {nomeTreinador}
          </p>
        </header>

        {erro && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erro}</p>}

        {onAplicarSugestao && (
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={ocupado}
              onClick={onAplicarSugestao}
              style={{ ...estiloBotaoSecundario, cursor: ocupado ? "wait" : "pointer" }}
            >
              Sugerir escalação (assistente)
            </button>
            {criteriosSugestao && criteriosSugestao.length > 0 && (
              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  color: TEMA.textoSecundario,
                  fontSize: 13,
                }}
              >
                {criteriosSugestao.map((criterio) => (
                  <li key={criterio}>{criterio}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {onSalvar ? (
          <EscalacaoEditor
            elenco={elenco}
            escalacao={escalacao}
            ocupado={ocupado}
            onChange={(nova) => onEscalacaoChange?.(nova)}
            onSalvar={onSalvar}
            onJogar={onJogar}
            tatica={tatica}
            onTaticaChange={onTaticaChange}
            indisponiveis={indisponiveis}
          />
        ) : (
          <>
            <Bloco titulo="Titulares" jogadores={escalacao.titulares} primeiroNumero={1} />
            <Bloco titulo="Reservas" jogadores={escalacao.reservas} primeiroNumero={12} />
          </>
        )}

        {!onSalvar && (
          <button
            type="button"
            disabled={ocupado}
            onClick={onJogar}
            style={{ ...estiloBotaoDestaque, cursor: ocupado ? "wait" : "pointer" }}
          >
            {ocupado ? "Preparando partida..." : "Jogar partida ›"}
          </button>
        )}

        {onVoltar && (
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
        )}
      </div>
    </div>
  );
}
