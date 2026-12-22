import { useEffect, useState } from "react";
import { proximoEvento } from "./core/calendario/calendario-temporada";
import type { Jogador } from "./core/modelos/jogador";
import type { Partida } from "./core/modelos/partida";
import { validarPack } from "./core/pack/validar-pack";
import { classificacaoDaTemporada, clubeIdsDaTemporada } from "./data/classificacao-da-temporada";
import { configuracaoDePlayoffs } from "./data/servico-temporada";
import { lesionadosDoClube, suspensosDoClube } from "./data/suspensoes";
import { fadigaDoElenco } from "./data/fadiga";
import { moralDoElenco } from "./data/moral";
import { artilhariaDaTemporada, estatisticasDosJogadores } from "./data/estatisticas-jogadores";
import { getDb } from "./data/db";
import { clubeRepositorio } from "./data/repositorios/clube-repositorio";
import { jogadorRepositorio } from "./data/repositorios/jogador-repositorio";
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
  type Carreira,
} from "./data/servico-carreira";
import { TATICA_PADRAO, type Tatica } from "./engine/tatica";
import type { ResultadoDoAvanco } from "./data/servico-avanco";
import type { ResultadoDaVirada } from "./data/servico-virada";
import type { Escalacao } from "./engine/tipos-partida";
import packDesenvolvimento from "./packs/pack-desenvolvimento.json";
import {
  agruparResultados,
  montarChaveDaCopa,
  montarGruposParaMostrar,
  montarPlayoffsParaMostrar,
  secaoDaCompeticao,
  type LigaParaMostrar,
} from "./ui/competicoes/agrupar-resultados";
import { sortearGrupos } from "./core/competicoes/grupos";
import { CompeticoesTela } from "./ui/competicoes/CompeticoesTela";
import { montarElenco, type GrupoDoElenco, type JogadorDoElenco } from "./ui/elenco/elenco";
import { montarDetalhe } from "./ui/elenco/detalhe-jogador";
import { DetalheJogadorTela } from "./ui/elenco/DetalheJogadorTela";
import { ElencoTela } from "./ui/elenco/ElencoTela";
import { EscalacaoTela } from "./ui/escalacao/EscalacaoTela";
import { PartidaFluxo } from "./ui/partida/PartidaFluxo";
import { prepararPartida, type PartidaPronta } from "./ui/partida/preparar-partida";
import { TelaPrincipal, type LinhaResumoClassificacao } from "./ui/principal/TelaPrincipal";
import { SelecaoClube } from "./ui/selecao/SelecaoClube";
import { TelaInicial } from "./ui/selecao/TelaInicial";
import { saveRepositorio } from "./data/repositorios/save-repositorio";
import { mensagemAmigavelDeSave } from "./data/servico-jogo";
import type { InfoSlot } from "./core/modelos/save";
import { MercadoTela, type JogadorDoMercado } from "./ui/mercado/MercadoTela";
import { FinancasTela } from "./ui/financas/FinancasTela";
import { TEMA } from "./ui/tema";
import { financaDoJogo, type LancamentoFinanca } from "./data/repositorios/financa-repositorio";
import { valorDeMercado, salarioSugerido } from "./core/mercado/valor-jogador";
import {
  contratarJogadorLivre,
  fecharContratacao,
  renovarContrato,
  valorAtualDoJogador,
  venderJogador,
} from "./data/servico-mercado";
import type { EntradaDeHistoricoContrato } from "./data/repositorios/contrato-repositorio";
import { contratoDoJogo } from "./data/repositorios/contrato-repositorio";
import { emprestarJogador } from "./data/servico-emprestimo";
import { janelaDeTransferenciasAberta } from "./core/calendario/calendario-temporada";

const validacao = validarPack(JSON.stringify(packDesenvolvimento));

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
  const [ligas, setLigas] = useState<LigaParaMostrar[]>([]);
  const [elenco, setElenco] = useState<GrupoDoElenco[]>([]);
  const [jogadorSelecionado, setJogadorSelecionado] = useState<JogadorDoElenco | null>(null);
  const [mercado, setMercado] = useState<JogadorDoMercado[]>([]);
  const [livres, setLivres] = useState<JogadorDoMercado[]>([]);
  const [historico, setHistorico] = useState<EntradaDeHistoricoContrato[]>([]);
  const [lancamentosFinancas, setLancamentosFinancas] = useState<LancamentoFinanca[]>([]);
  const [resumoClassificacao, setResumoClassificacao] = useState<LinhaResumoClassificacao[]>([]);
  const [orcamento, setOrcamento] = useState(0);
  const [tela, setTela] = useState<
    "principal" | "escalacao" | "competicoes" | "elenco" | "detalhe" | "mercado" | "financas"
  >("principal");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [partida, setPartida] = useState<PartidaPronta | null>(null);
  /** Slots salvos (null = ainda carregando); tela inicial enquanto não há carreira. */
  const [slots, setSlots] = useState<InfoSlot[] | null>(null);
  const [criandoNovo, setCriandoNovo] = useState(false);
  const [slotNovo, setSlotNovo] = useState(1);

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

  /** Recarrega os dados de tela derivados da carreira (nomes dos clubes e partida pendente). */
  async function atualizarExtras(daCarreira: Carreira) {
    const clubes = await clubeRepositorio.listar();
    const nomes = new Map(clubes.map((clube) => [clube.id, clube.nome]));
    setNomesDosClubes(nomes);
    setNomeClube(nomes.get(daCarreira.clubeId) ?? "");
    setReputacaoDoClube(clubes.find((clube) => clube.id === daCarreira.clubeId)?.reputacao ?? 50);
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

  async function confirmar(nomeTreinador: string, nomeClubeEscolhido: string) {
    setOcupado(true);
    setErro(null);
    try {
      const nova = await iniciarCarreira(slotNovo, pack, nomeTreinador, nomeClubeEscolhido);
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

  /** Monta tabela e resultados de cada liga do banco e abre a tela de competições. */
  async function abrirCompeticoes() {
    if (!carreira) return;
    setOcupado(true);
    setErro(null);
    try {
      const montadas: LigaParaMostrar[] = [];
      for (const { competicao, temporada } of carreira.temporadas) {
        const partidas = await repositoriosDoJogo.partidas.listarDaTemporada(temporada.id);
        const artilharia = await artilhariaDaTemporada(
          repositoriosDoJogo.partidas,
          getDb,
          temporada.id,
        );
        const estatisticas = await estatisticasDosJogadores(
          repositoriosDoJogo.partidas,
          getDb,
          temporada.id,
        );
        const secao = secaoDaCompeticao(competicao.tipo, competicao.formatoId);
        // Eliminatória pós-liga (8.4-2/8.4-3): a tabela é a da fase regular e
        // a chave são só as rodadas eliminatórias geradas (rodada >
        // rodadasRegular) — vale para playoffs de liga e mata-mata pós-grupos.
        const clubesDaLiga = await clubeIdsDaTemporada(
          repositoriosDoJogo.competicoes,
          repositoriosDoJogo.participacoes,
          competicao.id,
          temporada.id,
        );
        const playoffsConfig =
          secao === "playoffs" || secao === "grupos"
            ? configuracaoDePlayoffs(competicao, clubesDaLiga.length)
            : null;
        const classificacao = await classificacaoDaTemporada(
          repositoriosDoJogo.competicoes,
          repositoriosDoJogo.partidas,
          competicao.id,
          temporada.id,
          playoffsConfig?.rodadasRegular,
          repositoriosDoJogo.participacoes,
        );
        // Grupos persistidos na abertura (8.4), lidos do banco — nunca
        // reconstituídos por seed. Saves anteriores à abertura por formato
        // (sem grupos gravados) caem no sorteio legado como fallback.
        const gruposPersistidos =
          secao === "grupos"
            ? await repositoriosDoJogo.participacoes.listarGrupos(temporada.id)
            : [];
        const clubesDaLigaParaGrupos =
          secao === "grupos" && gruposPersistidos.length === 0 ? clubesDaLiga : [];
        montadas.push({
          nome: competicao.nome,
          classificacao: competicao.tipo === "COPA" && secao !== "suico" ? [] : classificacao,
          rodadas: agruparResultados(partidas, nomesDosClubes),
          secao,
          grupos:
            secao === "grupos"
              ? montarGruposParaMostrar(
                  partidas,
                  gruposPersistidos.length > 0
                    ? gruposPersistidos.map((grupo) => ({ nome: grupo.nome, clubes: grupo.clubes }))
                    : sortearGrupos(clubesDaLigaParaGrupos, 4, temporada.id).map((clubes, i) => ({
                        nome: `Grupo ${String.fromCharCode(65 + i)}`,
                        clubes,
                      })),
                  nomesDosClubes,
                )
              : undefined,
          playoffs:
            playoffsConfig !== null || secao === "playoffs"
              ? montarPlayoffsParaMostrar(
                  playoffsConfig
                    ? partidas.filter((p) => p.rodada > playoffsConfig.rodadasRegular)
                    : partidas,
                  nomesDosClubes,
                  playoffsConfig?.partidasPorConfronto ?? 1,
                  playoffsConfig?.rodadasDoPlayIn ?? 0,
                )
              : undefined,
          copa:
            competicao.tipo === "COPA" ? montarChaveDaCopa(partidas, nomesDosClubes) : undefined,
          artilharia: artilharia.map((e) => ({
            nome: e.nome ?? `Jogador ${e.jogadorId}`,
            clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
            gols: e.gols,
          })),
          cartoes: estatisticas
            .filter((e) => e.amarelos > 0 || e.vermelhos > 0)
            .sort(
              (a, b) =>
                b.vermelhos - a.vermelhos || b.amarelos - a.amarelos || a.jogadorId - b.jogadorId,
            )
            .map((e) => ({
              nome: e.nome ?? `Jogador ${e.jogadorId}`,
              clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
              amarelos: e.amarelos,
              vermelhos: e.vermelhos,
            })),
        });
      }
      // Copa do Brasil do ano (fora de `temporadas`, que só tem ligas).
      const ano = Number(carreira.save.dataJogo.slice(0, 4));
      const copa = (await repositoriosDoJogo.competicoes.listar()).find((c) => c.tipo === "COPA");
      if (copa) {
        const temporadaCopa = await repositoriosDoJogo.temporadas.buscar(copa.id, ano);
        if (temporadaCopa) {
          const partidasCopa = await repositoriosDoJogo.partidas.listarDaTemporada(
            temporadaCopa.id,
          );
          const artilhariaCopa = await artilhariaDaTemporada(
            repositoriosDoJogo.partidas,
            getDb,
            temporadaCopa.id,
          );
          const estatisticasCopa = await estatisticasDosJogadores(
            repositoriosDoJogo.partidas,
            getDb,
            temporadaCopa.id,
          );
          montadas.push({
            nome: copa.nome,
            classificacao: [],
            secao: secaoDaCompeticao(copa.tipo, copa.formatoId),
            rodadas: agruparResultados(partidasCopa, nomesDosClubes),
            artilharia: artilhariaCopa.map((e) => ({
              nome: e.nome ?? `Jogador ${e.jogadorId}`,
              clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
              gols: e.gols,
            })),
            cartoes: estatisticasCopa
              .filter((e) => e.amarelos > 0 || e.vermelhos > 0)
              .map((e) => ({
                nome: e.nome ?? `Jogador ${e.jogadorId}`,
                clube: nomesDosClubes.get(e.clubeId) ?? `Clube ${e.clubeId}`,
                amarelos: e.amarelos,
                vermelhos: e.vermelhos,
              })),
            copa: montarChaveDaCopa(partidasCopa, nomesDosClubes),
          });
        }
      }

      setLigas(montadas);
      setTela("competicoes");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Carrega o elenco do banco, marca quem está na escalação e abre a tela de elenco. */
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
      setLancamentosFinancas(await financaDoJogo.listarDoClube(carreira.clubeId));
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
            valor: valorDeMercado(jogador, clube.reputacao, carreira.save.dataJogo),
            salarioAtual: jogador.contrato?.salario ?? 0,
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
      const fimContrato = `${Number(carreira.save.dataJogo.slice(0, 4)) + 2}-12-31`;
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
        dataFim: `${Number(carreira.save.dataJogo.slice(0, 4)) + 2}-12-31`,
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
        dataFim: `${Number(carreira.save.dataJogo.slice(0, 4)) + 2}-12-31`,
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
      setPartida(await prepararPartida(partidaPendente, escalacaoAtual, tatica, moral, fadiga));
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
            onSalvar={() => {
              void salvarEscalacao();
            }}
          />
        ) : tela === "competicoes" ? (
          <CompeticoesTela
            ligas={ligas}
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
          />
        ) : tela === "financas" ? (
          <FinancasTela
            lancamentos={lancamentosFinancas}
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
            grupos={elenco}
            ocupado={ocupado}
            erro={erro}
            onVoltar={() => setTela("principal")}
            onSelecionar={(item) => {
              setJogadorSelecionado(item);
              setTela("detalhe");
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
          />
        )
      ) : criandoNovo ? (
        <SelecaoClube
          pack={pack}
          ocupado={ocupado}
          erro={erro}
          slot={slotNovo}
          onVoltar={() => setCriandoNovo(false)}
          onConfirmar={(treinador, clube) => {
            void confirmar(treinador, clube);
          }}
        />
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
