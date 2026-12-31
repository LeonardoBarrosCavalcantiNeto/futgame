import { useState } from "react";
import { criarCena, type Cena } from "../../engine/cena";
import { simularPartida } from "../../engine/partida";
import type { EventoPartida, Lado, ResultadoPartida } from "../../engine/tipos-partida";
import type { EstiloJogador } from "../campo/PartidaCampo";
import { GoleiroExpulsoMenu, type EscolhaDoGoleiro } from "./GoleiroExpulsoMenu";
import { MenuPausa, type GolDoPlacar } from "./MenuPausa";
import { TEMA } from "../tema";
import type { TrocaDoIntervalo } from "./PainelPausa";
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
  /** Instruções individuais do treinador (mantidas nas re-simulações, 9.17). */
  instrucoesDoTreinador?: ReadonlyMap<
    number,
    import("../../engine/instrucoes").InstrucaoIndividual
  >;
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
  instrucoesDoTreinador,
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
  const [intervaloJaFeito, setIntervaloJaFeito] = useState(false);
  /** Jogador lesionado já atendido (menu de substituição visto/tratado). */
  const [lesaoTratadaId, setLesaoTratadaId] = useState<number | null>(null);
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

  // Lesão de jogador do treinador (primeira ainda não atendida): pausa com o
  // mesmo painel de substituição, com aviso no topo.
  const idsDoTreinador =
    escalacoesVigentes && ladoDoTreinador
      ? new Set(
          [
            ...escalacoesVigentes[ladoDoTreinador].titulares,
            ...escalacoesVigentes[ladoDoTreinador].reservas,
          ].map((jogador) => jogador.id),
        )
      : new Set<number>();
  const eventoLesao = ladoDoTreinador
    ? eventos.find(
        (evento) =>
          evento.tipo === "LESAO" &&
          evento.time === ladoDoTreinador &&
          evento.jogadorId !== null &&
          idsDoTreinador.has(evento.jogadorId) &&
          evento.jogadorId !== lesaoTratadaId,
      )
    : undefined;
  const mostrarMenuDaLesao = eventoLesao !== undefined && !verResultado && !mostrarMenuDoGoleiro;

  /** Placar/gols/cartões até um tick (para a casca do menu). */
  function dadosDoPlacar(tickAtual: number) {
    const ateAgora = eventos.filter((evento) => evento.tick <= tickAtual);
    const gols: GolDoPlacar[] = ateAgora
      .filter((evento) => evento.tipo === "GOL")
      .map((evento) => ({
        lado: evento.time,
        autor:
          evento.jogadorId !== null ? (resto.nomes.get(evento.jogadorId) ?? "Jogador") : "Jogador",
        minuto: evento.minuto,
      }));
    const cartoes = {
      CASA: {
        amarelos: ateAgora.filter((e) => e.time === "CASA" && e.tipo === "CARTAO_AMARELO").length,
        vermelhos: ateAgora.filter((e) => e.time === "CASA" && e.tipo === "CARTAO_VERMELHO").length,
      },
      FORA: {
        amarelos: ateAgora.filter((e) => e.time === "FORA" && e.tipo === "CARTAO_AMARELO").length,
        vermelhos: ateAgora.filter((e) => e.time === "FORA" && e.tipo === "CARTAO_VERMELHO").length,
      },
    };
    const ultimoMinuto = ateAgora.length > 0 ? ateAgora[ateAgora.length - 1].minuto : 0;
    return {
      gols,
      cartoes,
      placar: {
        casa: gols.filter((gol) => gol.lado === "CASA").length,
        fora: gols.filter((gol) => gol.lado === "FORA").length,
      },
      tempoRotulo: `${ultimoMinuto <= 45 ? "1º tempo" : "2º tempo"} · ${ultimoMinuto}'`,
    };
  }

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
        instrucoesDoTreinador,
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
      const novaCena = criarCena(
        novoResultado,
        escalacoesNovas,
        semente,
        { [ladoDoTreinador]: tatica },
        instrucoesDoTreinador,
      );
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
        instrucoesDoTreinador,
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

  function painelDeSubstituicao(
    tickAtual: number,
    bolaParada: boolean,
    fechar: () => void,
    aoSair?: () => void,
  ) {
    if (!escalacoesVigentes || !ladoDoTreinador) return null;
    return (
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
          aoSair?.();
          fechar();
        }}
        onFechar={() => {
          aoSair?.();
          fechar();
        }}
        fadigaPorJogador={fadigaDoTreinador}
      />
    );
  }

  const menuDoGoleiro =
    mostrarMenuDoGoleiro && escalacoesVigentes && ladoDoTreinador && vermelhoDoGoleiro ? (
      <MenuPausa
        titulo="Goleiro expulso!"
        aviso="Seu goleiro foi expulso! Escolha quem vai para o gol."
        nomesDosTimes={resto.nomesDosTimes}
        {...dadosDoPlacar(vermelhoDoGoleiro.tick)}
        conteudoDireto={
          <GoleiroExpulsoMenu
            escalacao={escalacoesVigentes[ladoDoTreinador]}
            ocupado={false}
            onEscolher={aplicarEscolhaDoGoleiro}
          />
        }
      />
    ) : undefined;

  const menuDaLesao =
    mostrarMenuDaLesao && escalacoesVigentes && ladoDoTreinador && eventoLesao ? (
      <MenuPausa
        titulo="Jogador lesionado!"
        aviso={`${resto.nomes.get(eventoLesao.jogadorId ?? -1) ?? "Seu jogador"} se lesionou! Faça a substituição.`}
        nomesDosTimes={resto.nomesDosTimes}
        {...dadosDoPlacar(eventoLesao.tick)}
        conteudoDireto={painelDeSubstituicao(eventoLesao.tick, true, () =>
          setLesaoTratadaId(eventoLesao.jogadorId),
        )}
      />
    ) : undefined;

  function renderPainel(
    tickAtual: number,
    bolaParada: boolean,
    fechar: () => void,
    origem: "pausa" | "intervalo",
  ) {
    if (!escalacoesVigentes || !ladoDoTreinador) return null;
    // Ao sair do intervalo, retomar a reprodução no meio-tempo já marcado feito
    // (senão o relógio do campo reinicia a partida do zero).
    const aoSair =
      origem === "intervalo"
        ? () => {
            setTempoInicialMs(cena.inicioDoTickMs(tickAtual));
            setIntervaloJaFeito(true);
          }
        : undefined;
    return (
      <div style={{ display: "grid", gap: 8 }}>
        {erroDoMenu && <p style={{ color: TEMA.erro, margin: 0 }}>Erro: {erroDoMenu}</p>}
        <MenuPausa
          titulo={origem === "intervalo" ? "Intervalo" : "Partida Pausada"}
          nomesDosTimes={resto.nomesDosTimes}
          {...dadosDoPlacar(tickAtual)}
          onContinuar={() => {
            aoSair?.();
            fechar();
          }}
        >
          {painelDeSubstituicao(tickAtual, bolaParada, fechar, aoSair)}
        </MenuPausa>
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
        <p style={{ color: TEMA.erro, margin: 0 }}>
          Erro ao gravar a partida: {erroAoTerminar} Clique em "Ver resultado" para tentar de novo.
        </p>
      )}
      <PartidaTela
        {...resto}
        cena={cena}
        eventos={eventos}
        tempoInicialMs={tempoInicialMs}
        intervaloJaFeito={intervaloJaFeito}
        menuDoIntervalo={
          escalacoesVigentes && ladoDoTreinador ? <span style={{ display: "none" }} /> : undefined
        }
        menuDoGoleiroExpulso={menuDoGoleiro ?? menuDaLesao}
        tickDoVermelhoDoGoleiro={vermelhoDoGoleiro?.tick ?? eventoLesao?.tick}
        painelDaPausa={
          escalacoesVigentes && ladoDoTreinador
            ? (tickAtual, bolaParada, fechar, origem) =>
                renderPainel(tickAtual, bolaParada, fechar, origem)
            : undefined
        }
        onFim={() => {
          void aoTerminar();
        }}
      />
    </div>
  );
}
