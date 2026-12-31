import { useEffect, useState, type ChangeEvent } from "react";
import { anoDaTemporadaEm, proximoEvento } from "./core/calendario/calendario-temporada";
import { sugerirEscalacao } from "./engine/assistente-escalacao";
import type { Jogador } from "./core/modelos/jogador";
import type { Partida } from "./core/modelos/partida";
import { validarPack } from "./core/pack/validar-pack";
import { classificacaoDaTemporada } from "./data/classificacao-da-temporada";
import { lesionadosDoClube, suspensosDoClube } from "./data/suspensoes";
import { fadigaDoElenco } from "./data/fadiga";
import { moralDoElenco } from "./data/moral";
import { getDb } from "./data/db";
import {
  artilhariaDaCarreira,
  assistenciasDaCarreira,
  titulosPorClube,
  type ArtilheiroDaCarreira,
  type AssistenteDaCarreira,
  type TitulosDoClube,
} from "./data/estatisticas-jogadores";
import {
  aceitarProposta,
  contrapropor,
  gerarPropostasDaJanela,
  listarPropostasPendentes,
  recusarProposta,
  somarMeses,
  sinalizarVenda,
  type PropostaParaMostrar,
} from "./data/servico-propostas";
import { clubeRepositorio } from "./data/repositorios/clube-repositorio";
import { jogadorRepositorio } from "./data/repositorios/jogador-repositorio";
import { criarInstrucaoJogadorRepositorio } from "./data/repositorios/instrucao-jogador-repositorio";
import {
  criarPatrocinioRepositorio,
  type ContratoPatrocinio,
} from "./data/repositorios/patrocinio-repositorio";
import { dispensarDaBase, listarBaseDoClube, promoverDaBase } from "./data/servico-base";
import { expandirEstadio } from "./data/servico-estadio";
import { criarEstadioRepositorio } from "./data/repositorios/estadio-repositorio";
import type { InstrucaoIndividual } from "./engine/instrucoes";
import {
  avancarCarreira,
  carregarCarreira,
  escalacaoDoTreinadorNoBanco,
  gravarPartidaDoTreinador,
  iniciarCarreira,
  partidaPendenteDaCarreira,
  repositoriosDoJogo,
  salvarEscalacaoDoTreinador,
  salvarTaticaDoTreinador,
  simularPartidaDoTreinador,
  taticaDoTreinadorNoBanco,
  trocarDeClubeDaCarreira,
  type Carreira,
} from "./data/servico-carreira";
import { TATICA_PADRAO, type Tatica } from "./engine/tatica";
import type { ResultadoDoAvanco } from "./data/servico-avanco";
import type { ResultadoDaVirada } from "./data/servico-virada";
import type { Escalacao } from "./engine/tipos-partida";
import packBrasil from "./packs/pack-brasil.json";
import packDesenvolvimento from "./packs/pack-desenvolvimento.json";
import packInglaterra from "./packs/pack-inglaterra-piloto.json";
import packAustria from "./packs/pack-austria-piloto.json";
import packEspanha from "./packs/pack-espanha-piloto.json";
import packAlemanha from "./packs/pack-alemanha-piloto.json";
import packFranca from "./packs/pack-franca-piloto.json";
import packItalia from "./packs/pack-italia-piloto.json";
import { analisarPack, type ResultadoAnaliseDePack } from "./data/analisar-pack";
import { type LigaParaMostrar, type ResumoCompeticao } from "./ui/competicoes/agrupar-resultados";
import { CompeticoesTela } from "./ui/competicoes/CompeticoesTela";
import { montarDetalheCopa, montarDetalheLiga } from "./ui/competicoes/montar-detalhe";
import { montarElenco, type GrupoDoElenco, type JogadorDoElenco } from "./ui/elenco/elenco";
import { montarDetalhe } from "./ui/elenco/detalhe-jogador";
import { DetalheJogadorTela } from "./ui/elenco/DetalheJogadorTela";
import { ElencoTela } from "./ui/elenco/ElencoTela";
import { EscalacaoTela } from "./ui/escalacao/EscalacaoTela";
import { BaseTela } from "./ui/base/BaseTela";
import { PartidaFluxo } from "./ui/partida/PartidaFluxo";
import { prepararPartida, type PartidaPronta } from "./ui/partida/preparar-partida";
import {
  TelaPrincipal,
  type ClubeParaAssumir,
  type LinhaResumoClassificacao,
} from "./ui/principal/TelaPrincipal";
import { SelecaoClube } from "./ui/selecao/SelecaoClube";
import { TelaInicial } from "./ui/selecao/TelaInicial";
import { saveRepositorio } from "./data/repositorios/save-repositorio";
import { mensagemAmigavelDeSave } from "./data/servico-jogo";
import type { InfoSlot } from "./core/modelos/save";
import { MercadoTela, type JogadorDoMercado } from "./ui/mercado/MercadoTela";
import { FinancasTela } from "./ui/financas/FinancasTela";
import { formatarMoeda, TEMA } from "./ui/tema";
import { financaDoJogo, type LancamentoFinanca } from "./data/repositorios/financa-repositorio";
import {
  fatorTempoDeContrato,
  salarioSugerido,
  valorDeMercado,
} from "./core/mercado/valor-jogador";
import {
  contratarJogadorLivre,
  assinarPreContrato,
  fecharContratacao,
  renovarContrato,
  valorAtualDoJogador,
  venderJogador,
} from "./data/servico-mercado";
import type { EntradaDeHistoricoContrato } from "./data/repositorios/contrato-repositorio";
import { contratoDoJogo } from "./data/repositorios/contrato-repositorio";
import { emprestarJogador } from "./data/servico-emprestimo";
import { janelaDeTransferenciasAberta } from "./core/calendario/calendario-temporada";

const validacao = validarPack(JSON.stringify(packBrasil));
const validacaoDesenvolvimento = validarPack(JSON.stringify(packDesenvolvimento));
const validacaoInglaterra = validarPack(JSON.stringify(packInglaterra));
const validacaoAustria = validarPack(JSON.stringify(packAustria));
const validacaoEspanha = validarPack(JSON.stringify(packEspanha));
const validacaoAlemanha = validarPack(JSON.stringify(packAlemanha));
const validacaoFranca = validarPack(JSON.stringify(packFranca));
const validacaoItalia = validarPack(JSON.stringify(packItalia));

type OrigemPack =
  | "brasil"
  | "desenvolvimento"
  | "inglaterra"
  | "austria"
  | "espanha"
  | "alemanha"
  | "franca"
  | "italia"
  | "arquivo";

function App() {
  const [carreira, setCarreira] = useState<Carreira | null>(null);
  const [nomeClube, setNomeClube] = useState("");
  const [reputacaoDoClube, setReputacaoDoClube] = useState(50);
  const [nomesDosClubes, setNomesDosClubes] = useState<ReadonlyMap<number, string>>(new Map());
  const [partidaPendente, setPartidaPendente] = useState<Partida | null>(null);
  const [ultimoAvanco, setUltimoAvanco] = useState<ResultadoDoAvanco | null>(null);
  const [virada, setVirada] = useState<ResultadoDaVirada | null>(null);
  const [escalacao, setEscalacao] = useState<Escalacao | null>(null);
  const [tatica, setTatica] = useState<Tatica>({ ...TATICA_PADRAO });
  const [indisponiveis, setIndisponiveis] = useState<ReadonlySet<number>>(new Set());
  const [elencoDoClube, setElencoDoClube] = useState<Jogador[]>([]);
  const [baseJogadores, setBaseJogadores] = useState<Jogador[]>([]);
  const [resumosCompeticoes, setResumosCompeticoes] = useState<ResumoCompeticao[]>([]);
  const [detalhesCompeticoes, setDetalhesCompeticoes] = useState<
    ReadonlyMap<string, LigaParaMostrar>
  >(new Map());
  const [elenco, setElenco] = useState<GrupoDoElenco[]>([]);
  const [jogadorSelecionado, setJogadorSelecionado] = useState<JogadorDoElenco | null>(null);
  const [mercado, setMercado] = useState<JogadorDoMercado[]>([]);
  const [livres, setLivres] = useState<JogadorDoMercado[]>([]);
  const [historico, setHistorico] = useState<EntradaDeHistoricoContrato[]>([]);
  const [lancamentosFinancas, setLancamentosFinancas] = useState<LancamentoFinanca[]>([]);
  const [patrocinio, setPatrocinio] = useState<ContratoPatrocinio | null>(null);
  const [estadioDoClube, setEstadioDoClube] = useState<{
    nome: string;
    capacidade: number | null;
  } | null>(null);
  const [resumoClassificacao, setResumoClassificacao] = useState<LinhaResumoClassificacao[]>([]);
  const [artilhariaCarreira, setArtilhariaCarreira] = useState<ArtilheiroDaCarreira[]>([]);
  const [assistenciasCarreira, setAssistenciasCarreira] = useState<AssistenteDaCarreira[]>([]);
  const [titulosCarreira, setTitulosCarreira] = useState<TitulosDoClube[]>([]);
  const [clubesParaAssumir, setClubesParaAssumir] = useState<ClubeParaAssumir[]>([]);
  const [propostas, setPropostas] = useState<PropostaParaMostrar[]>([]);
  const [criteriosSugestao, setCriteriosSugestao] = useState<string[]>([]);
  const [instrucaoSelecionado, setInstrucaoSelecionado] = useState<InstrucaoIndividual | null>(
    null,
  );
  const [orcamento, setOrcamento] = useState(0);
  const [tela, setTela] = useState<
    | "principal"
    | "escalacao"
    | "competicoes"
    | "elenco"
    | "detalhe"
    | "mercado"
    | "financas"
    | "base"
  >("principal");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [partida, setPartida] = useState<PartidaPronta | null>(null);
  /** Slots salvos (null = ainda carregando); tela inicial enquanto não há carreira. */
  const [slots, setSlots] = useState<InfoSlot[] | null>(null);
  const [criandoNovo, setCriandoNovo] = useState(false);
  const [slotNovo, setSlotNovo] = useState(1);
  const [origemPack, setOrigemPack] = useState<OrigemPack>("brasil");
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [analiseArquivo, setAnaliseArquivo] = useState<ResultadoAnaliseDePack | null>(null);

  // Histórico de vínculos do jogador em detalhe (8.6): contratos inativos, ordenados.
  useEffect(() => {
    if (tela !== "detalhe" || !jogadorSelecionado) return;
    let ativo = true;
    contratoDoJogo
      .listarHistoricoDoJogador(jogadorSelecionado.jogador.id)
      .then((entradas) => {
        if (ativo) setHistorico(entradas);
      })
      .catch(() => {
        if (ativo) setHistorico([]);
      });
    return () => {
      ativo = false;
    };
  }, [tela, jogadorSelecionado]);

  useEffect(() => {
    let ativo = true;
    saveRepositorio
      .listarSlots()
      .then((lista) => {
        if (ativo) setSlots(lista);
      })
      .catch((e: unknown) => {
        if (ativo) {
          setSlots([]);
          setErro(mensagemAmigavelDeSave(e));
        }
      });
    return () => {
      ativo = false;
    };
  }, []);

  const estiloPagina = {
    position: "fixed",
    inset: 0,
    padding: 24,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    overflowY: "auto",
    background: TEMA.fundo,
    color: TEMA.texto,
  } as const;

  if (!validacao.ok) {
    return (
      <main style={estiloPagina}>
        <h1>Pack inválido</h1>
        <ul>
          {validacao.erros.map((mensagem) => (
            <li key={mensagem}>{mensagem}</li>
          ))}
        </ul>
      </main>
    );
  }

  const pack = validacao.pack;
  const packEmbutido =
    origemPack === "desenvolvimento" && validacaoDesenvolvimento.ok
      ? validacaoDesenvolvimento.pack
      : origemPack === "inglaterra" && validacaoInglaterra.ok
        ? validacaoInglaterra.pack
        : origemPack === "austria" && validacaoAustria.ok
          ? validacaoAustria.pack
          : origemPack === "espanha" && validacaoEspanha.ok
            ? validacaoEspanha.pack
            : origemPack === "alemanha" && validacaoAlemanha.ok
              ? validacaoAlemanha.pack
              : origemPack === "franca" && validacaoFranca.ok
                ? validacaoFranca.pack
                : origemPack === "italia" && validacaoItalia.ok
                  ? validacaoItalia.pack
                  : pack;
  const packNovoJogo =
    origemPack === "arquivo" ? (analiseArquivo?.ok ? analiseArquivo.pack : null) : packEmbutido;

  /** Recarrega os dados de tela derivados da carreira (nomes dos clubes e partida pendente). */
  async function atualizarExtras(daCarreira: Carreira) {
    const clubes = await clubeRepositorio.listar();
    const nomes = new Map(clubes.map((clube) => [clube.id, clube.nome]));
    setNomesDosClubes(nomes);
    setNomeClube(nomes.get(daCarreira.clubeId) ?? "");
    setReputacaoDoClube(clubes.find((clube) => clube.id === daCarreira.clubeId)?.reputacao ?? 50);
    setClubesParaAssumir(
      clubes
        .filter((clube) => clube.id !== daCarreira.clubeId)
        .map((clube) => ({ id: clube.id, nome: clube.nome, reputacao: clube.reputacao })),
    );
    setPartidaPendente(await partidaPendenteDaCarreira(daCarreira));

    // Resumo da classificação da minha liga (topo da tela principal).
    const temporadaDoClube = daCarreira.temporadas[0];
    if (temporadaDoClube) {
      const tabela = await classificacaoDaTemporada(
        repositoriosDoJogo.competicoes,
        repositoriosDoJogo.partidas,
        temporadaDoClube.competicao.id,
        temporadaDoClube.temporada.id,
        undefined,
        repositoriosDoJogo.participacoes,
      );
      setResumoClassificacao(
        tabela.slice(0, 8).map((linha) => ({
          posicao: linha.posicao,
          clubeNome: nomes.get(linha.clubeId) ?? `Clube ${linha.clubeId}`,
          pontos: linha.pontos,
          ehMeuClube: linha.clubeId === daCarreira.clubeId,
        })),
      );
    }

    // Recordes da carreira (9.12/9.13): agregados sob demanda dos eventos já gravados.
    const banco = await getDb();
    setArtilhariaCarreira(await artilhariaDaCarreira(async () => banco, 5));
    setAssistenciasCarreira(await assistenciasDaCarreira(async () => banco, 5));
    setTitulosCarreira(await titulosPorClube(async () => banco));
  }

  /** Aplica uma carreira recém-criada/carregada como a ativa no App. */
  async function aplicarCarreira(nova: Carreira) {
    setCarreira(nova);
    setUltimoAvanco(null);
    setVirada(null);
    setEscalacao(null);
    setJogadorSelecionado(null);
    setTela("principal");
    await atualizarExtras(nova);
  }

  async function recarregarSlots() {
    try {
      setSlots(await saveRepositorio.listarSlots());
    } catch (e) {
      setSlots([]);
      setErro(mensagemAmigavelDeSave(e));
    }
  }

  /** Continua a carreira salva do slot (tela inicial). */
  async function continuarSlot(slot: number) {
    setOcupado(true);
    setErro(null);
    try {
      await aplicarCarreira(await carregarCarreira(slot));
    } catch (e) {
      setErro(mensagemAmigavelDeSave(e));
      await recarregarSlots();
    } finally {
      setOcupado(false);
    }
  }

  /** Apaga todo o conteúdo do slot (com confirmação na tela inicial). */
  async function apagarSlotUI(slot: number) {
    setOcupado(true);
    setErro(null);
    try {
      await saveRepositorio.apagarSlot(slot);
      await recarregarSlots();
    } catch (e) {
      setErro(mensagemAmigavelDeSave(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Lê o arquivo .json escolhido e roda a análise por estágios (sem gravar nada). */
  async function escolherArquivoDoPack(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!arquivo) return;
    setNomeArquivo(arquivo.name);
    setErro(null);
    try {
      setAnaliseArquivo(await analisarPack(await arquivo.text()));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  }

  async function confirmar(nomeTreinador: string, nomeClubeEscolhido: string) {
    if (!packNovoJogo) {
      setErro("Escolha um pack válido antes de iniciar.");
      return;
    }
    setOcupado(true);
    setErro(null);
    try {
      const nova = await iniciarCarreira(slotNovo, packNovoJogo, nomeTreinador, nomeClubeEscolhido);
      setCriandoNovo(false);
      await aplicarCarreira(nova);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function avancar() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const { carreira: nova, avanco, virada: viradaDoAvanco } = await avancarCarreira(carreira);
      setCarreira(nova);
      setUltimoAvanco(avanco);
      setVirada(viradaDoAvanco ?? null);
      await atualizarExtras(nova);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Carrega a escalação salva do treinador (ou a automática) e o elenco, e abre a tela dela. */
  async function abrirEscalacao() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const elenco = await jogadorRepositorio.listarPorClube(carreira.clubeId);
      setElencoDoClube(elenco);
      setEscalacao(await escalacaoDoTreinadorNoBanco(carreira.clubeId, carreira));
      setTatica(await taticaDoTreinadorNoBanco(carreira.clubeId));
      const temporadaId = carreira.temporadas[0]?.temporada.id;
      if (temporadaId !== undefined) {
        const [suspensos, lesionados] = await Promise.all([
          suspensosDoClube(repositoriosDoJogo.partidas, temporadaId, carreira.clubeId),
          lesionadosDoClube(
            repositoriosDoJogo.partidas,
            temporadaId,
            carreira.clubeId,
            carreira.save.dataJogo,
          ),
        ]);
        setIndisponiveis(
          new Set([...suspensos.map((s) => s.jogadorId), ...lesionados.map((l) => l.jogadorId)]),
        );
      } else {
        setIndisponiveis(new Set());
      }
      setTela("escalacao");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Salva a escalação editada no banco e volta à tela principal. */
  async function salvarEscalacao() {
    if (!carreira || !escalacao) return;
    setOcupado(true);
    setErro(null);
    try {
      await salvarEscalacaoDoTreinador(escalacao);
      await salvarTaticaDoTreinador(carreira.clubeId, tatica);
      setTela("principal");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Lista leve de competições (8.7-2): sem partidas/artilharia — o detalhe de cada uma é montado sob demanda em carregarDetalheCompeticao. */
  async function abrirCompeticoes() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const resumos: ResumoCompeticao[] = carreira.temporadas.map(({ competicao }) => ({
        nome: competicao.nome,
        ehCopa: competicao.tipo === "COPA",
      }));
      // Copa do Brasil do ano (fora de `temporadas`, que só tem ligas):
      // o ano é o da temporada em curso NO MODELO da copa (9.50).
      const copa = (await repositoriosDoJogo.competicoes.listar()).find((c) => c.tipo === "COPA");
      const ano = anoDaTemporadaEm(carreira.save.dataJogo, copa?.modelo);
      if (copa && (await repositoriosDoJogo.temporadas.buscar(copa.id, ano))) {
        resumos.push({ nome: copa.nome, ehCopa: true });
      }
      setDetalhesCompeticoes(new Map());
      setResumosCompeticoes(resumos);
      setTela("competicoes");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Monta (ou reaproveita do cache da abertura) o detalhe da competição escolhida. */
  async function carregarDetalheCompeticao(nome: string) {
    if (!carreira || detalhesCompeticoes.has(nome)) return;
    setOcupado(true);
    setErro(null);
    try {
      const alvo = carreira.temporadas.find((t) => t.competicao.nome === nome);
      let detalhe: LigaParaMostrar;
      if (alvo) {
        detalhe = await montarDetalheLiga(
          repositoriosDoJogo,
          alvo.competicao,
          alvo.temporada,
          nomesDosClubes,
        );
      } else {
        const copa = (await repositoriosDoJogo.competicoes.listar()).find((c) => c.nome === nome);
        const ano = anoDaTemporadaEm(carreira.save.dataJogo, copa?.modelo);
        if (!copa) throw new Error(`Competição ${nome} não encontrada.`);
        const temporadaCopa = await repositoriosDoJogo.temporadas.buscar(copa.id, ano);
        if (!temporadaCopa) throw new Error(`Temporada da ${nome} não encontrada.`);
        detalhe = await montarDetalheCopa(repositoriosDoJogo, copa, temporadaCopa, nomesDosClubes);
      }
      setDetalhesCompeticoes((prev) => new Map(prev).set(nome, detalhe));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Carrega o elenco do banco, marca quem está na escalação e abre a tela de elenco. */
  /** Base do clube (9.18): jovens separados do elenco. */
  async function abrirBase() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      setBaseJogadores(await listarBaseDoClube(banco, carreira.clubeId));
      setTela("base");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function promoverDaBaseSelecionado(jogadorId: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await promoverDaBase(banco, carreira.clubeId, jogadorId, carreira.save.dataJogo);
      setBaseJogadores(await listarBaseDoClube(banco, carreira.clubeId));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function dispensarDaBaseSelecionado(jogadorId: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await dispensarDaBase(banco, jogadorId);
      setBaseJogadores(await listarBaseDoClube(banco, carreira.clubeId));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function abrirElenco() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const jogadores = await jogadorRepositorio.listarPorClube(carreira.clubeId);
      const atual = escalacao ?? (await escalacaoDoTreinadorNoBanco(carreira.clubeId, carreira));
      const idsNaEscalacao = new Set([
        ...atual.titulares.map((j) => j.id),
        ...atual.reservas.map((j) => j.id),
      ]);
      const temporadaId = carreira.temporadas[0]?.temporada.id;
      const suspensoesDoJogador = new Map(
        temporadaId !== undefined
          ? (
              await suspensosDoClube(repositoriosDoJogo.partidas, temporadaId, carreira.clubeId)
            ).map(
              (suspensao) =>
                [
                  suspensao.jogadorId,
                  { jogosRestantes: suspensao.jogosRestantes, motivo: suspensao.motivo },
                ] as const,
            )
          : [],
      );
      const lesoesDoJogador = new Map(
        temporadaId !== undefined
          ? (
              await lesionadosDoClube(
                repositoriosDoJogo.partidas,
                temporadaId,
                carreira.clubeId,
                carreira.save.dataJogo,
              )
            ).map(
              (lesao) =>
                [
                  lesao.jogadorId,
                  {
                    gravidade: lesao.gravidade,
                    voltaEm: lesao.voltaEm,
                    diasRestantes: lesao.diasRestantes,
                  },
                ] as const,
            )
          : [],
      );
      const fadigasDoJogador =
        temporadaId !== undefined
          ? await fadigaDoElenco(repositoriosDoJogo.partidas, temporadaId, carreira.clubeId)
          : new Map<number, number>();
      setElenco(
        montarElenco(
          jogadores,
          carreira.save.dataJogo,
          idsNaEscalacao,
          suspensoesDoJogador,
          lesoesDoJogador,
          fadigasDoJogador,
        ),
      );
      setTela("elenco");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Carrega os lançamentos financeiros do clube e abre a tela de finanças. */
  async function abrirFinancas() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const clubes = await clubeRepositorio.listar();
      setOrcamento(clubes.find((c) => c.id === carreira.clubeId)?.orcamentoTransferencias ?? 0);
      const banco = await getDb();
      setLancamentosFinancas(await financaDoJogo.listarDoClube(carreira.clubeId));
      setPatrocinio(
        await criarPatrocinioRepositorio(async () => banco).buscarDoClube(carreira.clubeId, banco),
      );
      const estadioIdDoClube = clubes.find((c) => c.id === carreira.clubeId)?.estadioId ?? null;
      const estadio = estadioIdDoClube
        ? await criarEstadioRepositorio(async () => banco).buscarPorId(estadioIdDoClube, banco)
        : null;
      setEstadioDoClube(estadio ? { nome: estadio.nome, capacidade: estadio.capacidade } : null);
      setTela("financas");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Monta a lista do mercado (jogadores de outros clubes com valor) e abre a tela. */
  async function abrirMercado() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const clubes = await clubeRepositorio.listar();
      setOrcamento(clubes.find((c) => c.id === carreira.clubeId)?.orcamentoTransferencias ?? 0);
      const lista: JogadorDoMercado[] = [];
      for (const clube of clubes) {
        if (clube.id === carreira.clubeId) continue;
        const elenco = await jogadorRepositorio.listarPorClube(clube.id, banco);
        for (const jogador of elenco) {
          lista.push({
            jogador,
            clubeNome: clube.nome,
            clubeId: clube.id,
            // Valor com o fator de tempo de contrato (9.44): fim de vínculo
            // próximo barateia o jogador na lista do mercado.
            valor: Math.round(
              valorDeMercado(jogador, clube.reputacao, carreira.save.dataJogo) *
                fatorTempoDeContrato(jogador.contrato?.dataFim ?? null, carreira.save.dataJogo),
            ),
            salarioAtual: jogador.contrato?.salario ?? 0,
            preContratavel:
              jogador.contrato !== null &&
              jogador.contrato.dataFim <= somarMeses(carreira.save.dataJogo, 6),
          });
        }
      }
      setMercado(lista);
      // Livres do mercado (8.6): custo = salário sugerido; valor de referência
      // do próprio jogador com reputação neutra (não há clube vendedor).
      const livresDoBanco = await jogadorRepositorio.listarLivres(banco);
      setLivres(
        livresDoBanco.map((jogador) => ({
          jogador,
          clubeNome: "Sem clube",
          clubeId: -1,
          valor: valorDeMercado(jogador, 50, carreira.save.dataJogo),
          salarioAtual: 0,
        })),
      );
      // Propostas da CPU desta janela (9.14): gerar é idempotente por jogador/janela.
      await gerarPropostasDaJanela(banco, carreira.clubeId, carreira.save.dataJogo);
      setPropostas(await listarPropostasPendentes(banco, carreira.clubeId, carreira.save.dataJogo));
      setTela("mercado");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Fecha a contratação do jogador no valor proposto (salário sugerido pelo valor). */
  async function contratarJogador(jogadorId: number, valor: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const atual = await valorAtualDoJogador(banco, jogadorId, carreira.save.dataJogo);
      if (!atual) throw new Error("Jogador não está disponível no mercado.");
      const salario = salarioSugerido(valor);
      const fimContrato = `${anoDaTemporadaEm(carreira.save.dataJogo, carreira.temporadas[0]?.competicao.modelo) + 2}-12-31`;
      await fecharContratacao(banco, carreira.temporadas, {
        jogadorId,
        clubeCompradorId: carreira.clubeId,
        valor,
        salario,
        dataInicio: carreira.save.dataJogo,
        dataFim: fimContrato,
      });
      await abrirMercado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Contrata um jogador livre do mercado: sem custo de transferência, só salário. */
  async function contratarLivre(jogadorId: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const livre = livres.find((l) => l.jogador.id === jogadorId);
      if (!livre) throw new Error("Jogador livre não encontrado.");
      await contratarJogadorLivre(banco, carreira.temporadas, {
        jogadorId,
        clubeId: carreira.clubeId,
        valor: 0,
        salario: salarioSugerido(livre.valor),
        dataInicio: carreira.save.dataJogo,
        dataFim: `${anoDaTemporadaEm(carreira.save.dataJogo, carreira.temporadas[0]?.competicao.modelo) + 2}-12-31`,
      });
      await abrirMercado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Renova o contrato do jogador selecionado no próprio clube (8.6). */
  async function renovarSelecionado(dados: { salario: number; dataFim: string }) {
    if (!carreira || !jogadorSelecionado) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await renovarContrato(banco, {
        jogadorId: jogadorSelecionado.jogador.id,
        salario: dados.salario,
        dataFim: dados.dataFim,
        dataAtual: carreira.save.dataJogo,
      });
      setEscalacao(null);
      setJogadorSelecionado(null);
      setTela("elenco");
      await abrirElenco();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Instrução individual do jogador no detalhe (9.17). */
  async function carregarInstrucao(jogadorId: number) {
    const banco = await getDb();
    setInstrucaoSelecionado(
      await criarInstrucaoJogadorRepositorio(async () => banco).buscarDoJogador(jogadorId, banco),
    );
  }

  async function definirInstrucao(instrucao: InstrucaoIndividual | null) {
    if (!carreira || !jogadorSelecionado) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await criarInstrucaoJogadorRepositorio(async () => banco).definir(
        jogadorSelecionado.jogador.id,
        instrucao,
        banco,
      );
      setInstrucaoSelecionado(instrucao);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Aplica a sugestão do assistente de escalação (9.16) e guarda os critérios. */
  async function aplicarSugestaoDeEscalacao() {
    if (!carreira || !escalacao) return;
    setOcupado(true);
    setErro(null);
    try {
      const temporadaId = carreira.temporadas[0]?.temporada.id;
      const fadiga = new Map<number, number>();
      if (temporadaId !== undefined) {
        const medida = await fadigaDoElenco(
          repositoriosDoJogo.partidas,
          temporadaId,
          carreira.clubeId,
        );
        for (const [jogadorId, valor] of medida) fadiga.set(jogadorId, valor);
      }
      const sugestao = sugerirEscalacao(
        elencoDoClube,
        fadiga,
        indisponiveis,
        escalacao.formacao,
        carreira.clubeId,
      );
      setEscalacao(sugestao.escalacao);
      setCriteriosSugestao(sugestao.criterios);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Troca o clube do treinador (9.21) e recarrega a carreira do clube novo. */
  async function trocarClube(novoClubeId: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      await aplicarCarreira(await trocarDeClubeDaCarreira(carreira, novoClubeId));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Amplia o estádio do clube (9.20): custo do caixa, capacidade sobe. */
  async function ampliarEstadioDoClube(lugaresNovos: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await expandirEstadio(banco, carreira.clubeId, lugaresNovos, carreira.save.dataJogo);
      await abrirFinancas();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Aceita a proposta da CPU executando transferência/empréstimo (9.14). */
  async function aceitarPropostaDoMercado(propostaId: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await aceitarProposta(banco, carreira.temporadas, propostaId, carreira.save.dataJogo);
      await abrirMercado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Contrapropõe valor maior à proposta da CPU (9.24) e devolve a resposta em texto. */
  async function contraproporDoMercado(propostaId: number, valor: number): Promise<string> {
    if (!carreira) return "";
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const resultado = await contrapropor(banco, propostaId, valor, carreira.save.dataJogo);
      const proposta = propostas.find((p) => p.id === propostaId);
      await abrirMercado();
      const alvo =
        proposta?.tipo === "EMPRESTIMO"
          ? `a opção de compra por ${proposta?.jogadorNome ?? "o jogador"}`
          : `${proposta?.jogadorNome ?? "o jogador"}`;
      return resultado.aceita
        ? `${proposta?.clubeProponenteNome ?? "O clube"} aceitou ${formatarMoeda(valor)} em ${alvo} — aceite a proposta para fechar.`
        : `${proposta?.clubeProponenteNome ?? "O clube"} recusou ${formatarMoeda(valor)} e manteve a proposta original.`;
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      return "";
    } finally {
      setOcupado(false);
    }
  }

  /** Recusa a proposta da CPU (9.14). */
  async function recusarPropostaDoMercado(propostaId: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await recusarProposta(banco, propostaId);
      await abrirMercado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Sinaliza/dessinaliza o jogador do detalhe para vender (9.14). */
  async function sinalizarSelecionado(sinalizado: boolean) {
    if (!carreira || !jogadorSelecionado) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      await sinalizarVenda(banco, jogadorSelecionado.jogador.id, sinalizado);
      setEscalacao(null);
      setJogadorSelecionado(null);
      setTela("elenco");
      await abrirElenco();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Assina pré-contrato com o jogador do mercado (assume no fim do contrato atual, 9.15). */
  async function preContratarDoMercado(jogadorId: number) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const atual = await valorAtualDoJogador(banco, jogadorId, carreira.save.dataJogo);
      if (!atual) throw new Error("Jogador não está disponível no mercado.");
      await assinarPreContrato(banco, {
        jogadorId,
        clubeId: carreira.clubeId,
        salario: salarioSugerido(atual.valor),
        dataAtual: carreira.save.dataJogo,
      });
      await abrirMercado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Empresta um jogador do mercado para o meu clube (salário sugerido pelo valor). */
  async function emprestarDoMercado(dados: {
    jogadorId: number;
    meses: 6 | 12 | 24;
    opcaoDeCompra: boolean;
    valorOpcao: number | null;
  }) {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const atual = await valorAtualDoJogador(banco, dados.jogadorId, carreira.save.dataJogo);
      if (!atual) throw new Error("Jogador não está disponível no mercado.");
      await emprestarJogador(banco, carreira.temporadas, {
        jogadorId: dados.jogadorId,
        clubeOrigemId: atual.clubeId,
        clubeDestinoId: carreira.clubeId,
        meses: dados.meses,
        opcaoDeCompra: dados.opcaoDeCompra,
        valorOpcao: dados.valorOpcao,
        salario: salarioSugerido(atual.valor),
        dataInicio: carreira.save.dataJogo,
      });
      await abrirMercado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Empresta o jogador selecionado para a CPU (maior orçamento). */
  async function emprestarSelecionado(dados: {
    meses: 6 | 12 | 24;
    opcaoDeCompra: boolean;
    valorOpcao: number | null;
  }) {
    if (!carreira || !jogadorSelecionado) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const clubes = await clubeRepositorio.listar();
      const destino = clubes
        .filter((c) => c.id !== carreira.clubeId)
        .sort((a, b) => b.orcamentoTransferencias - a.orcamentoTransferencias)[0];
      if (!destino) throw new Error("Nenhum clube para emprestar.");
      const valor = dados.valorOpcao ?? detalheValorMercado(jogadorSelecionado.jogador);
      await emprestarJogador(banco, carreira.temporadas, {
        jogadorId: jogadorSelecionado.jogador.id,
        clubeOrigemId: carreira.clubeId,
        clubeDestinoId: destino.id,
        meses: dados.meses,
        opcaoDeCompra: dados.opcaoDeCompra,
        valorOpcao: dados.valorOpcao,
        salario: salarioSugerido(dados.valorOpcao ?? valor),
        dataInicio: carreira.save.dataJogo,
      });
      setEscalacao(null);
      setJogadorSelecionado(null);
      setTela("elenco");
      await abrirElenco();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  function detalheValorMercado(jogador: Jogador): number {
    return valorDeMercado(jogador, reputacaoDoClube, carreira?.save.dataJogo ?? "2027-01-01");
  }

  /** Vende o jogador selecionado para a CPU pelo valor de mercado atual. */
  async function venderSelecionado() {
    if (!carreira || !jogadorSelecionado) return;
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const valor = jogadorSelecionado.jogador
        ? ((await valorAtualDoJogador(banco, jogadorSelecionado.jogador.id, carreira.save.dataJogo))
            ?.valor ?? 0)
        : 0;
      if (valor <= 0) throw new Error("Jogador sem valor de mercado.");
      await venderJogador(banco, carreira.temporadas, {
        jogadorId: jogadorSelecionado.jogador.id,
        clubeVendedorId: carreira.clubeId,
        valor,
        salario: salarioSugerido(valor),
        dataInicio: carreira.save.dataJogo,
        dataFim: `${anoDaTemporadaEm(carreira.save.dataJogo, carreira.temporadas[0]?.competicao.modelo) + 2}-12-31`,
      });
      setEscalacao(null);
      setJogadorSelecionado(null);
      setTela("elenco");
      await abrirElenco();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function jogar() {
    if (!carreira) return;
    if (!partidaPendente) {
      setErro("Não há partida do seu clube para jogar agora. Avance o calendário.");
      return;
    }
    setOcupado(true);
    setErro(null);
    try {
      const banco = await getDb();
      const escalacaoAtual =
        escalacao ?? (await escalacaoDoTreinadorNoBanco(carreira.clubeId, carreira));
      const temporadaId = carreira.temporadas[0]?.temporada.id;
      const moral =
        temporadaId !== undefined
          ? await moralDoElenco(repositoriosDoJogo.partidas, temporadaId, carreira.clubeId, [
              ...escalacaoAtual.titulares,
              ...escalacaoAtual.reservas,
            ])
          : undefined;
      const fadiga =
        temporadaId !== undefined
          ? await fadigaDoElenco(repositoriosDoJogo.partidas, temporadaId, carreira.clubeId)
          : undefined;
      const instrucoes = await criarInstrucaoJogadorRepositorio(async () => banco).listarDoClube(
        carreira.clubeId,
        banco,
      );
      setPartida(
        await prepararPartida(partidaPendente, escalacaoAtual, tatica, moral, fadiga, instrucoes),
      );
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Atalho dev: simula a partida pendente sem encenação 2D e grava o resultado. */
  async function simularRapido() {
    if (!carreira || !partidaPendente) return;
    setOcupado(true);
    setErro(null);
    try {
      const escalacaoAtual =
        escalacao ?? (await escalacaoDoTreinadorNoBanco(carreira.clubeId, carreira));
      await simularPartidaDoTreinador(partidaPendente, escalacaoAtual, carreira, tatica);
      setTela("principal");
      await atualizarExtras(carreira);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Grava a partida do treinador no banco assim que ela termina (antes do resultado abrir). */
  async function gravarAoTerminar(
    resultadoFinal: import("./engine/tipos-partida").ResultadoPartida,
  ) {
    if (!carreira || !partida) return;
    await gravarPartidaDoTreinador(partida.partida, resultadoFinal, partida.semente);
    await atualizarExtras(carreira);
  }

  async function voltarDaPartida() {
    setPartida(null);
    setTela("principal");
    if (carreira) {
      try {
        await atualizarExtras(carreira);
      } catch (e) {
        setErro(e instanceof Error ? e.message : String(e));
      }
    }
  }

  const calendario = carreira?.temporadas[0]?.calendario;
  const proximo = carreira && calendario ? proximoEvento(calendario, carreira.save.dataJogo) : null;
  const competicaoDaPendente = partidaPendente
    ? (carreira?.temporadas.find((t) => t.temporada.id === partidaPendente.temporadaId)?.competicao
        .nome ?? null)
    : null;

  return (
    <main style={estiloPagina}>
      {carreira ? (
        partida ? (
          <PartidaFluxo
            key={partida.semente}
            cena={partida.cena}
            eventos={partida.eventos}
            estilos={partida.estilos}
            nomes={partida.nomes}
            nomesDosTimes={partida.nomesDosTimes}
            resultado={partida.resultado}
            escalacoes={partida.escalacoes}
            ladoDoTreinador={partida.ladoDoTreinador}
            semente={partida.semente}
            taticaDoTreinador={partida.taticaDoTreinador}
            instrucoesDoTreinador={partida.instrucoesDoTreinador}
            moralDoTreinador={partida.moralDoTreinador}
            fadigaDoTreinador={partida.fadigaDoTreinador}
            onTerminar={gravarAoTerminar}
            onVoltar={() => {
              void voltarDaPartida();
            }}
          />
        ) : tela === "escalacao" && escalacao ? (
          <EscalacaoTela
            nomeTreinador={carreira.save.nomeTreinador}
            nomeClube={nomeClube}
            dataJogo={carreira.save.dataJogo}
            podeAvancar={proximo !== null && !partidaPendente}
            onAvancar={() => {
              void avancar();
            }}
            onInicio={() => setTela("principal")}
            onCompeticao={() => {
              void abrirCompeticoes();
            }}
            onMercado={() => {
              void abrirMercado();
            }}
            onElenco={() => {
              void abrirElenco();
            }}
            onFinancas={() => {
              void abrirFinancas();
            }}
            onBase={() => {
              void abrirBase();
            }}
            escalacao={escalacao}
            elenco={elencoDoClube}
            ocupado={ocupado}
            erro={erro}
            onJogar={() => {
              void jogar();
            }}
            onVoltar={() => setTela("principal")}
            onEscalacaoChange={(nova) => setEscalacao(nova)}
            tatica={tatica}
            onTaticaChange={(nova) => setTatica(nova)}
            indisponiveis={indisponiveis}
            onAplicarSugestao={() => {
              void aplicarSugestaoDeEscalacao();
            }}
            criteriosSugestao={criteriosSugestao}
            onSalvar={() => {
              void salvarEscalacao();
            }}
          />
        ) : tela === "base" ? (
          <BaseTela
            nomeClube={nomeClube}
            nomeTreinador={carreira.save.nomeTreinador}
            dataJogo={carreira.save.dataJogo}
            base={baseJogadores}
            ocupado={ocupado}
            erro={erro}
            podeAvancar={proximo !== null && !partidaPendente}
            onAvancar={() => {
              void avancar();
            }}
            onInicio={() => setTela("principal")}
            onCompeticao={() => {
              void abrirCompeticoes();
            }}
            onMercado={() => {
              void abrirMercado();
            }}
            onElenco={() => {
              void abrirElenco();
            }}
            onEscalacao={() => {
              void abrirEscalacao();
            }}
            onFinancas={() => {
              void abrirFinancas();
            }}
            onPromover={(jogadorId) => {
              void promoverDaBaseSelecionado(jogadorId);
            }}
            onDispensar={(jogadorId) => {
              void dispensarDaBaseSelecionado(jogadorId);
            }}
          />
        ) : tela === "competicoes" ? (
          <CompeticoesTela
            resumos={resumosCompeticoes}
            detalhes={detalhesCompeticoes}
            onSelecionar={(nome) => {
              void carregarDetalheCompeticao(nome);
            }}
            nomesDosClubes={nomesDosClubes}
            nomeClube={nomeClube}
            nomeTreinador={carreira.save.nomeTreinador}
            dataJogo={carreira.save.dataJogo}
            clubeId={carreira.clubeId}
            ocupado={ocupado}
            erro={erro}
            podeAvancar={proximo !== null && !partidaPendente}
            onVoltar={() => setTela("principal")}
            onAvancar={() => {
              void avancar();
            }}
            onInicio={() => setTela("principal")}
            onMercado={() => {
              void abrirMercado();
            }}
            onElenco={() => {
              void abrirElenco();
            }}
            onEscalacao={() => {
              void abrirEscalacao();
            }}
            onFinancas={() => {
              void abrirFinancas();
            }}
            onBase={() => {
              void abrirBase();
            }}
          />
        ) : tela === "financas" ? (
          <FinancasTela
            lancamentos={lancamentosFinancas}
            patrocinio={patrocinio}
            estadioNome={estadioDoClube?.nome ?? null}
            estadioCapacidade={estadioDoClube?.capacidade ?? null}
            onAmpliarEstadio={(lugaresNovos) => {
              void ampliarEstadioDoClube(lugaresNovos);
            }}
            nomeClube={nomeClube}
            nomeTreinador={carreira.save.nomeTreinador}
            dataJogo={carreira.save.dataJogo}
            orcamentoTransferencias={orcamento}
            ocupado={ocupado}
            erro={erro}
            podeAvancar={proximo !== null && !partidaPendente}
            onAvancar={() => {
              void avancar();
            }}
            onInicio={() => setTela("principal")}
            onCompeticao={() => {
              void abrirCompeticoes();
            }}
            onMercado={() => {
              void abrirMercado();
            }}
            onElenco={() => {
              void abrirElenco();
            }}
            onEscalacao={() => {
              void abrirEscalacao();
            }}
            onBase={() => {
              void abrirBase();
            }}
          />
        ) : tela === "elenco" ? (
          <ElencoTela
            nomeClube={nomeClube}
            nomeTreinador={carreira.save.nomeTreinador}
            dataJogo={carreira.save.dataJogo}
            podeAvancar={proximo !== null && !partidaPendente}
            onAvancar={() => {
              void avancar();
            }}
            onInicio={() => setTela("principal")}
            onCompeticao={() => {
              void abrirCompeticoes();
            }}
            onMercado={() => {
              void abrirMercado();
            }}
            onEscalacao={() => {
              void abrirEscalacao();
            }}
            onFinancas={() => {
              void abrirFinancas();
            }}
            onBase={() => {
              void abrirBase();
            }}
            grupos={elenco}
            ocupado={ocupado}
            erro={erro}
            onVoltar={() => setTela("principal")}
            onSelecionar={(item) => {
              setJogadorSelecionado(item);
              setTela("detalhe");
              void carregarInstrucao(item.jogador.id);
            }}
          />
        ) : tela === "mercado" ? (
          <MercadoTela
            jogadores={mercado}
            livres={livres}
            nomeClube={nomeClube}
            nomeTreinador={carreira.save.nomeTreinador}
            dataJogo={carreira.save.dataJogo}
            podeAvancar={proximo !== null && !partidaPendente}
            onAvancar={() => {
              void avancar();
            }}
            onInicio={() => setTela("principal")}
            onCompeticao={() => {
              void abrirCompeticoes();
            }}
            onElenco={() => {
              void abrirElenco();
            }}
            onEscalacao={() => {
              void abrirEscalacao();
            }}
            onFinancas={() => {
              void abrirFinancas();
            }}
            onBase={() => {
              void abrirBase();
            }}
            orcamento={orcamento}
            janelaAberta={janelaDeTransferenciasAberta(
              carreira.temporadas[0]!.calendario,
              carreira.save.dataJogo,
            )}
            ocupado={ocupado}
            erro={erro}
            onVoltar={() => setTela("principal")}
            onContratar={(jogadorId, valor) => {
              void contratarJogador(jogadorId, valor);
            }}
            onContratarLivre={(jogadorId) => {
              void contratarLivre(jogadorId);
            }}
            onEmprestar={(dados) => {
              void emprestarDoMercado(dados);
            }}
            propostas={propostas}
            onAceitarProposta={(propostaId) => {
              void aceitarPropostaDoMercado(propostaId);
            }}
            onRecusarProposta={(propostaId) => {
              void recusarPropostaDoMercado(propostaId);
            }}
            onContrapropor={contraproporDoMercado}
            onPreContratar={(jogadorId) => {
              void preContratarDoMercado(jogadorId);
            }}
          />
        ) : tela === "detalhe" && jogadorSelecionado ? (
          <DetalheJogadorTela
            jogador={jogadorSelecionado.jogador}
            detalhe={montarDetalhe(
              jogadorSelecionado.jogador,
              carreira.save.dataJogo,
              jogadorSelecionado.suspensao,
              jogadorSelecionado.lesao,
              jogadorSelecionado.fadiga,
              reputacaoDoClube,
            )}
            naEscalacao={jogadorSelecionado.naEscalacao}
            nomeClube={nomeClube}
            nomeTreinador={carreira.save.nomeTreinador}
            dataJogo={carreira.save.dataJogo}
            podeAvancar={proximo !== null && !partidaPendente}
            onAvancar={() => {
              void avancar();
            }}
            onInicio={() => setTela("principal")}
            onCompeticao={() => {
              void abrirCompeticoes();
            }}
            onMercado={() => {
              void abrirMercado();
            }}
            onEscalacao={() => {
              void abrirEscalacao();
            }}
            onFinancas={() => {
              void abrirFinancas();
            }}
            onBase={() => {
              void abrirBase();
            }}
            ocupado={ocupado}
            erro={erro}
            onVoltar={() => setTela("elenco")}
            onVender={() => {
              void venderSelecionado();
            }}
            onEmprestar={(dados) => {
              void emprestarSelecionado(dados);
            }}
            historico={historico}
            onRenovar={(dados) => {
              void renovarSelecionado(dados);
            }}
            onSinalizarVenda={(sinalizado) => {
              void sinalizarSelecionado(sinalizado);
            }}
            instrucao={instrucaoSelecionado}
            onInstrucao={(instrucao) => {
              void definirInstrucao(instrucao);
            }}
          />
        ) : (
          <TelaPrincipal
            nomeTreinador={carreira.save.nomeTreinador}
            nomeClube={nomeClube}
            dataJogo={carreira.save.dataJogo}
            proximoEvento={proximo}
            partidaPendente={partidaPendente}
            competicaoDaPendente={competicaoDaPendente}
            ultimoAvanco={ultimoAvanco}
            virada={virada}
            nomesDosClubes={nomesDosClubes}
            ocupado={ocupado}
            erro={erro}
            onAvancar={() => {
              void avancar();
            }}
            onJogarPartida={() => {
              void abrirEscalacao();
            }}
            onSimularRapido={() => {
              void simularRapido();
            }}
            onVerEscalacao={() => {
              void abrirEscalacao();
            }}
            onVerCompeticoes={() => {
              void abrirCompeticoes();
            }}
            onVerElenco={() => {
              void abrirElenco();
            }}
            onVerMercado={() => {
              void abrirMercado();
            }}
            onVerFinancas={() => {
              void abrirFinancas();
            }}
            resumoClassificacao={resumoClassificacao}
            artilhariaCarreira={artilhariaCarreira}
            assistenciasCarreira={assistenciasCarreira}
            titulosCarreira={titulosCarreira}
            clubesParaAssumir={clubesParaAssumir}
            onTrocarClube={(clubeId) => {
              void trocarClube(clubeId);
            }}
          />
        )
      ) : criandoNovo ? (
        <>
          <section style={{ display: "grid", gap: 10, maxWidth: 760, margin: "0 auto 16px" }}>
            <label style={{ display: "grid", gap: 6, maxWidth: 420 }}>
              <span style={{ color: TEMA.textoSecundario, fontSize: 13 }}>Pack</span>
              <select
                value={origemPack}
                disabled={ocupado}
                onChange={(e) => setOrigemPack(e.target.value as OrigemPack)}
                style={{
                  padding: "10px 12px",
                  fontSize: 16,
                  borderRadius: 8,
                  border: `1px solid ${TEMA.borda}`,
                  background: TEMA.painelClaro,
                  color: TEMA.texto,
                }}
              >
                <option value="brasil">Brasil (embutido)</option>
                <option value="desenvolvimento">Desenvolvimento (embutido)</option>
                <option value="inglaterra">Inglaterra (piloto OpenFootball, embutido)</option>
                <option value="austria">Áustria (piloto OpenFootball, embutido)</option>
                <option value="espanha">Espanha (piloto OpenFootball, embutido)</option>
                <option value="alemanha">Alemanha (piloto OpenFootball, embutido)</option>
                <option value="franca">França (piloto OpenFootball, embutido)</option>
                <option value="italia">Itália (piloto OpenFootball, embutido)</option>
                <option value="arquivo">Arquivo do disco (.json)…</option>
              </select>
            </label>

            {origemPack === "arquivo" && (
              <div style={{ display: "grid", gap: 8 }}>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={ocupado}
                  onChange={(e) => {
                    void escolherArquivoDoPack(e);
                  }}
                />
                {nomeArquivo && (
                  <p style={{ margin: 0, color: TEMA.textoSecundario, fontSize: 14 }}>
                    Arquivo: {nomeArquivo}
                  </p>
                )}
                {analiseArquivo?.ok && (
                  <p style={{ margin: 0, color: TEMA.textoSecundario, fontSize: 14 }}>
                    {analiseArquivo.nome}
                    {analiseArquivo.versao ? ` · v${analiseArquivo.versao}` : ""} ·{" "}
                    {analiseArquivo.competicoes.join(", ")} · {analiseArquivo.clubes} clubes ·{" "}
                    {analiseArquivo.jogadores} jogadores
                  </p>
                )}
                {analiseArquivo && !analiseArquivo.ok && (
                  <div>
                    <p style={{ margin: "0 0 4px", color: TEMA.erro, fontSize: 14 }}>
                      Pack recusado no estágio {analiseArquivo.estagio}:
                    </p>
                    <ul style={{ margin: 0, paddingLeft: 18, color: TEMA.erro, fontSize: 14 }}>
                      {analiseArquivo.detalhes.map((detalhe, i) => (
                        <li key={i}>
                          {detalhe.arquivo}
                          {detalhe.campo ? ` (${detalhe.campo})` : ""}
                          {detalhe.linha ? ` · linha ${detalhe.linha}` : ""}: {detalhe.mensagem}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          {packNovoJogo ? (
            <SelecaoClube
              pack={packNovoJogo}
              ocupado={ocupado}
              erro={erro}
              slot={slotNovo}
              onVoltar={() => setCriandoNovo(false)}
              onConfirmar={(treinador, clube) => {
                void confirmar(treinador, clube);
              }}
            />
          ) : (
            <p style={{ textAlign: "center", color: TEMA.textoSecundario }}>
              Escolha um arquivo de pack válido para selecionar o clube.
            </p>
          )}
        </>
      ) : slots === null ? (
        <p style={{ color: TEMA.textoSecundario }}>Carregando saves...</p>
      ) : (
        <TelaInicial
          slots={slots}
          ocupado={ocupado}
          erro={erro}
          onContinuar={(slot) => {
            void continuarSlot(slot);
          }}
          onNovoJogo={(slot) => {
            setSlotNovo(slot);
            setErro(null);
            setCriandoNovo(true);
          }}
          onApagar={(slot) => {
            void apagarSlotUI(slot);
          }}
          onRecarregar={() => {
            void recarregarSlots();
          }}
        />
      )}
    </main>
  );
}

export default App;
