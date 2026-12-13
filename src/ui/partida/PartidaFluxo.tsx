import { useState } from "react";
import { criarCena, type Cena } from "../../engine/cena";
import { simularPartida } from "../../engine/partida";
import type { EventoPartida, Lado, ResultadoPartida } from "../../engine/tipos-partida";
import { TICKS_POR_PARTIDA } from "../../engine/tipos-partida";
import type { EstiloJogador } from "../campo/PartidaCampo";
import { GoleiroExpulsoMenu, type EscolhaDoGoleiro } from "./GoleiroExpulsoMenu";
import { IntervaloMenu, type TrocaDoIntervalo } from "./IntervaloMenu";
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
  ...resto
}: PartidaFluxoProps) {
  const [verResultado, setVerResultado] = useState(false);
  const [erroAoTerminar, setErroAoTerminar] = useState<string | null>(null);
  const [terminou, setTerminou] = useState(false);

  const [cena, setCena] = useState(cenaInicial);
  const [eventos, setEventos] = useState<readonly EventoPartida[]>(eventosIniciais);
  const [resultado, setResultado] = useState(resultadoInicial);
  const [tempoInicialMs, setTempoInicialMs] = useState(0);
  const [intervaloJaFeito, setIntervaloJaFeito] = useState(false);
  const [erroDoMenu, setErroDoMenu] = useState<string | null>(null);
  const [escolhaDoGoleiro, setEscolhaDoGoleiro] = useState<EscolhaDoGoleiro | null>(null);
  const [taticaCorrente, setTaticaCorrente] = useState(taticaDoTreinador);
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

  function confirmarPausa(
    trocas: TrocaDoIntervalo[],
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
      const novoResultado = simularPartida(
        escalacoesNovas.CASA,
        escalacoesNovas.FORA,
        semente,
        {
          [ladoDoTreinador]: trocas,
          tick: tickAtual,
        } as { CASA?: TrocaDoIntervalo[]; FORA?: TrocaDoIntervalo[]; tick?: number },
        {},
        { [ladoDoTreinador]: tatica },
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

  function confirmarSubstituicoes(trocas: TrocaDoIntervalo[]) {
    if (!escalacoes || !ladoDoTreinador || semente === undefined) return;
    setErroDoMenu(null);
    try {
      const novoResultado = simularPartida(
        escalacoes.CASA,
        escalacoes.FORA,
        semente,
        {
          [ladoDoTreinador]: trocas,
        } as { CASA?: TrocaDoIntervalo[]; FORA?: TrocaDoIntervalo[] },
        {},
        taticaDoTreinador ? { [ladoDoTreinador]: taticaDoTreinador } : {},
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
      setTempoInicialMs(novaCena.inicioDoTickMs(TICKS_POR_PARTIDA / 2));
      setIntervaloJaFeito(true);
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

  const menu =
    escalacoes && ladoDoTreinador ? (
      <div style={{ display: "grid", gap: 8 }}>
        {erroDoMenu && <p style={{ color: "#f87171", margin: 0 }}>Erro: {erroDoMenu}</p>}
        <IntervaloMenu
          escalacao={escalacoes[ladoDoTreinador]}
          ocupado={false}
          onConfirmar={confirmarSubstituicoes}
        />
      </div>
    ) : undefined;

  const menuDoGoleiro =
    mostrarMenuDoGoleiro && escalacoes && ladoDoTreinador ? (
      <GoleiroExpulsoMenu
        escalacao={escalacoes[ladoDoTreinador]}
        ocupado={false}
        onEscolher={aplicarEscolhaDoGoleiro}
      />
    ) : undefined;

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
        menuDoIntervalo={!mostrarMenuDoGoleiro ? menu : undefined}
        menuDoGoleiroExpulso={menuDoGoleiro}
        tickDoVermelhoDoGoleiro={vermelhoDoGoleiro?.tick}
        painelDaPausa={
          escalacoes && ladoDoTreinador
            ? (tickAtual, fechar) => (
                <PainelPausa
                  escalacao={escalacoes[ladoDoTreinador]}
                  tatica={
                    taticaCorrente ??
                    taticaDoTreinador ?? { mentalidade: "equilibrada", linhas: "normais" }
                  }
                  trocasFeitas={trocasFeitas}
                  ocupado={false}
                  onConfirmar={(trocas, tatica, novaEscalacao) => {
                    confirmarPausa(trocas, tatica, novaEscalacao, tickAtual);
                    fechar();
                  }}
                  onFechar={fechar}
                />
              )
            : undefined
        }
        onFim={() => {
          void aoTerminar();
        }}
      />
    </div>
  );
}
