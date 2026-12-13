import { useState } from "react";
import { criarCena, type Cena } from "../../engine/cena";
import { simularPartida } from "../../engine/partida";
import type { EventoPartida, Lado, ResultadoPartida } from "../../engine/tipos-partida";
import type { EstiloJogador } from "../campo/PartidaCampo";
import { GoleiroExpulsoMenu, type EscolhaDoGoleiro } from "./GoleiroExpulsoMenu";
import type { TrocaDoIntervalo } from "./IntervaloMenu";
import { PainelPausa } from "./PainelPausa";
import { PartidaTela } from "./PartidaTela";
import { ResultadoTela } from "./ResultadoTela";

interface PartidaFluxoProps {
  cena: Cena;
  eventos: readonly EventoPartida[];
  estilos: ReadonlyMap<number, EstiloJogador>;
  nomes: ReadonlyMap<number, string>;
  nomesDosTimes: Record<Lado, string>;
  resultado: ResultadoPartida;
  onVoltar: () => void;
  /**
   * Chamado uma única vez quando a partida termina, antes de mostrar o resultado
   * (no app, grava o resultado no banco). Se lançar erro, o resultado não abre
   * e o jogador pode tentar de novo em "Ver resultado".
   */
  onTerminar?: (resultadoFinal: ResultadoPartida) => Promise<void>;
  /** Escalação inicial de cada lado (para as substituições do intervalo). */
  escalacoes?: Record<Lado, import("../../engine/tipos-partida").Escalacao>;
  /** Lado do treinador (único que pode substituir). Sem isto, não há menu. */
  ladoDoTreinador?: Lado;
  /** Seed oficial da partida (para re-simular com as trocas). */
  semente?: number;
  /** Tática do treinador (mantida nas re-simulações). */
  taticaDoTreinador?: import("../../engine/tatica").Tatica;
  /** Moral do elenco do treinador (mantida nas re-simulações). */
  moralDoTreinador?: ReadonlyMap<number, number>;
  /** Fadiga do elenco do treinador (mantida nas re-simulações). */
  fadigaDoTreinador?: ReadonlyMap<number, number>;
}

/** Mostra a partida e, quando o jogador pedir, a tela de resultado. */
export function PartidaFluxo({
  cena: cenaInicial,
  eventos: eventosIniciais,
  resultado: resultadoInicial,
  onVoltar,
  onTerminar,
  escalacoes,
  ladoDoTreinador,
  semente,
  taticaDoTreinador,
  moralDoTreinador,
  fadigaDoTreinador,
  ...resto
}: PartidaFluxoProps) {
  const [verResultado, setVerResultado] = useState(false);
  const [erroAoTerminar, setErroAoTerminar] = useState<string | null>(null);
  const [terminou, setTerminou] = useState(false);

  const [cena, setCena] = useState(cenaInicial);
  const [eventos, setEventos] = useState<readonly EventoPartida[]>(eventosIniciais);
  const [resultado, setResultado] = useState(resultadoInicial);
  const [tempoInicialMs, setTempoInicialMs] = useState(0);
  const [intervaloJaFeito] = useState(false);
  const [erroDoMenu, setErroDoMenu] = useState<string | null>(null);
  const [escolhaDoGoleiro, setEscolhaDoGoleiro] = useState<EscolhaDoGoleiro | null>(null);
  const [taticaCorrente, setTaticaCorrente] = useState(taticaDoTreinador);
  const [escalacoesCorrentes, setEscalacoesCorrentes] = useState<Record<
    Lado,
    import("../../engine/tipos-partida").Escalacao
  > | null>(null);
  const escalacoesVigentes = escalacoesCorrentes ?? escalacoes;
  const trocasFeitas = eventos.filter((e) => e.tipo === "SUBSTITUICAO").length;

  // O vermelho do goleiro do treinador (primeiro, se houver) pausa o jogo na hora.
  const goleiroDoTreinadorId =
    escalacoes && ladoDoTreinador ? escalacoes[ladoDoTreinador].titulares[0]?.id : undefined;
  const vermelhoDoGoleiro = goleiroDoTreinadorId
    ? eventos.find(
        (evento) => evento.tipo === "CARTAO_VERMELHO" && evento.jogadorId === goleiroDoTreinadorId,
      )
    : undefined;
  const mostrarMenuDoGoleiro =
    vermelhoDoGoleiro !== undefined && escolhaDoGoleiro === null && !verResultado;

  async function aoTerminar() {
    if (onTerminar && !terminou) {
      try {
        await onTerminar(resultado);
        setTerminou(true);
        setErroAoTerminar(null);
      } catch (e) {
        setErroAoTerminar(e instanceof Error ? e.message : String(e));
        return;
      }
    }
    setVerResultado(true);
  }

  function aplicarEscolhaDoGoleiro(escolha: EscolhaDoGoleiro) {
    if (!escalacoes || !ladoDoTreinador || semente === undefined) return;
    setErroDoMenu(null);
    try {
      const novoResultado = simularPartida(
        escalacoes.CASA,
        escalacoes.FORA,
        semente,
        {},
        {
          [ladoDoTreinador]: escolha,
        } as {
          CASA?: EscolhaDoGoleiro;
          FORA?: EscolhaDoGoleiro;
        },
        taticaDoTreinador ? { [ladoDoTreinador]: taticaDoTreinador } : {},
        false,
        moralDoTreinador ? { [ladoDoTreinador]: moralDoTreinador } : {},
        fadigaDoTreinador ? { [ladoDoTreinador]: fadigaDoTreinador } : {},
      );
      const novaCena = criarCena(
        novoResultado,
        escalacoes,
        semente,
        taticaDoTreinador ? { [ladoDoTreinador]: taticaDoTreinador } : undefined,
      );
      setResultado(novoResultado);
      setEventos(novoResultado.eventos);
      setCena(novaCena);
      setEscolhaDoGoleiro(escolha);
      if (vermelhoDoGoleiro) {
        setTempoInicialMs(novaCena.inicioDoTickMs(vermelhoDoGoleiro.tick + 1));
      }
    } catch (e) {
      setErroDoMenu(e instanceof Error ? e.message : String(e));
    }
  }

  // Tática/formação aplicam NA HORA (sem confirmar): re-simula a partir do tick atual.
  function aplicarTaticaImediata(
    tatica: import("../../engine/tatica").Tatica,
    novaEscalacao: import("../../engine/tipos-partida").Escalacao,
    tickAtual: number,
  ) {
    if (!escalacoes || !ladoDoTreinador || semente === undefined) return;
    setErroDoMenu(null);
    try {
      const escalacoesNovas = {
        ...escalacoes,
        [ladoDoTreinador]: novaEscalacao,
      } as Record<Lado, import("../../engine/tipos-partida").Escalacao>;
      setEscalacoesCorrentes(escalacoesNovas);
      const novoResultado = simularPartida(
        escalacoesNovas.CASA,
        escalacoesNovas.FORA,
        semente,
        {},
        {},
        { [ladoDoTreinador]: tatica },
        false,
        moralDoTreinador ? { [ladoDoTreinador]: moralDoTreinador } : {},
        fadigaDoTreinador ? { [ladoDoTreinador]: fadigaDoTreinador } : {},
      );
      const novaCena = criarCena(novoResultado, escalacoesNovas, semente, {
        [ladoDoTreinador]: tatica,
      });
      setResultado(novoResultado);
      setEventos(novoResultado.eventos);
      setCena(novaCena);
      setTaticaCorrente(tatica);
      setTempoInicialMs(novaCena.inicioDoTickMs(tickAtual));
    } catch (e) {
      setErroDoMenu(e instanceof Error ? e.message : String(e));
    }
  }

  function confirmarPausa(trocas: TrocaDoIntervalo[], tickAtual: number) {
    if (!escalacoes || !ladoDoTreinador || semente === undefined) return;
    setErroDoMenu(null);
    try {
      const base = escalacoesCorrentes ?? escalacoes;
      const tatica = taticaCorrente ?? taticaDoTreinador;
      const novoResultado = simularPartida(
        base.CASA,
        base.FORA,
        semente,
        {
          [ladoDoTreinador]: trocas,
          tick: 0, // 0 = entra em vigor na próxima parada (falta/gol/escanteio/lateral/intervalo)
        } as { CASA?: TrocaDoIntervalo[]; FORA?: TrocaDoIntervalo[]; tick?: number },
        {},
        tatica ? { [ladoDoTreinador]: tatica } : {},
        false,
        moralDoTreinador ? { [ladoDoTreinador]: moralDoTreinador } : {},
        fadigaDoTreinador ? { [ladoDoTreinador]: fadigaDoTreinador } : {},
      );
      const novaCena = criarCena(
        novoResultado,
        base,
        semente,
        tatica ? { [ladoDoTreinador]: tatica } : undefined,
      );
      setResultado(novoResultado);
      setEventos(novoResultado.eventos);
      setCena(novaCena);
      setTempoInicialMs(novaCena.inicioDoTickMs(tickAtual));
    } catch (e) {
      setErroDoMenu(e instanceof Error ? e.message : String(e));
    }
  }

  if (verResultado) {
    return (
      <ResultadoTela
        resultado={resultado}
        nomesDosTimes={resto.nomesDosTimes}
        onVoltar={onVoltar}
      />
    );
  }

  const menuDoGoleiro =
    mostrarMenuDoGoleiro && escalacoesVigentes && ladoDoTreinador ? (
      <GoleiroExpulsoMenu
        escalacao={escalacoesVigentes[ladoDoTreinador]}
        ocupado={false}
        onEscolher={aplicarEscolhaDoGoleiro}
      />
    ) : undefined;

  function renderPainel(tickAtual: number, bolaParada: boolean, fechar: () => void) {
    if (!escalacoesVigentes || !ladoDoTreinador) return null;
    return (
      <div style={{ display: "grid", gap: 8 }}>
        {erroDoMenu && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erroDoMenu}</p>}
        <PainelPausa
          escalacao={escalacoesVigentes[ladoDoTreinador]}
          tatica={
            taticaCorrente ?? taticaDoTreinador ?? { mentalidade: "equilibrada", linhas: "normais" }
          }
          trocasFeitas={trocasFeitas}
          ocupado={false}
          bolaParada={bolaParada}
          onTaticaChange={(tatica, escalacaoNova) =>
            aplicarTaticaImediata(tatica, escalacaoNova, tickAtual)
          }
          onConfirmarSubstituicoes={(trocas) => {
            confirmarPausa(trocas, tickAtual);
            fechar();
          }}
          onFechar={fechar}
          fadigaPorJogador={fadigaDoTreinador}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        flex: 1,
        minHeight: 0,
        height: "100%",
      }}
    >
      {erroAoTerminar && (
        <p style={{ color: "#f87171", margin: 0 }}>
          Erro ao gravar a partida: {erroAoTerminar} Clique em "Ver resultado" para tentar de novo.
        </p>
      )}
      <PartidaTela
        {...resto}
        cena={cena}
        eventos={eventos}
        tempoInicialMs={tempoInicialMs}
        intervaloJaFeito={intervaloJaFeito}
        menuDoIntervalo={undefined}
        menuDoGoleiroExpulso={menuDoGoleiro}
        tickDoVermelhoDoGoleiro={vermelhoDoGoleiro?.tick}
        painelDaPausa={
          escalacoesVigentes && ladoDoTreinador
            ? (tickAtual, bolaParada, fechar) => renderPainel(tickAtual, bolaParada, fechar)
            : undefined
        }
        onFim={() => {
          void aoTerminar();
        }}
      />
    </div>
  );
}
