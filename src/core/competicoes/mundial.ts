/**
 * Modelos puros do sistema mundial de competições (Marco 7, task 7.1).
 *
 * Desenho derivado do modelo recomendado em
 * `Documentação/documentacao_competicoes_futebol_profissional.md` (§8):
 * competição separada da temporada, etapas com tipos e configurações
 * próprias, regras de classificação/desempate/acesso/premiação como dados.
 * Os ids são estáveis (strings do catálogo externo, task 7.7); o mapeamento
 * para os ids numéricos do banco atual é camada de `data` (task 7.8).
 * Nada aqui conhece nome de campeonato: só estrutura e regulamento.
 */

export type StatusVerificacao =
  "verificado" | "nao-publicado" | "nao-se-aplica" | "pendente-de-verificacao";

export interface Confederacao {
  id: string;
  nome: string;
}

export interface Pais {
  id: string;
  nome: string;
  confederacaoId: string | null;
}

export type TipoCompeticaoMundial =
  "liga" | "copa" | "supercopa" | "continental" | "intercontinental";

export interface CompeticaoMundial {
  id: string;
  nome: string;
  nomeCurto: string;
  tipo: TipoCompeticaoMundial;
  /** Organizador (federação/liga/confederação), por id do catálogo. */
  organizadorId: string | null;
  confederacaoId: string | null;
  paisId: string | null;
  /** Identificador do formato no catálogo (task 7.2), ex.: "round_robin". */
  formatoId: string;
  genero: "masculino" | "feminino" | "misto";
  profissional: boolean;
  ativa: boolean;
  verificacao: StatusVerificacao;
}

export type StatusTemporadaMundial = "planejada" | "ativa" | "concluida";

/** Temporada de uma competição, com datas/exigências próprias (pode cruzar anos). */
export interface TemporadaMundial {
  id: string;
  competicaoId: string;
  /** Ex.: "2026" (ano civil) ou "2026/27" (cruzando anos). */
  nome: string;
  dataInicio: string;
  dataFim: string;
  status: StatusTemporadaMundial;
  fonteRegulamentoUrl: string | null;
  versaoRegulamentoData: string | null;
}

export type TipoEtapa = "liga" | "grupo" | "mata-mata" | "playoff" | "final";

/** Etapa de uma competição numa temporada: formato e regras próprios. */
export interface Etapa {
  id: string;
  /** Temporada à qual a etapa pertence. */
  temporadaId: string;
  nome: string;
  tipo: TipoEtapa;
  /** Ordem de execução dentro da competição (1 = primeira). */
  sequencia: number;
  /** Partidas por confronto (1 = jogo único, 2 = ida e volta). */
  partidasPorConfronto: 1 | 2;
  /** Mandos invertidos entre ida e volta (ou mando sorteado/fixo na organização). */
  mandoInvertido: boolean;
  quantidadeParticipantes: number;
  pontosVitoria: number;
  pontosEmpate: number;
  pontosDerrota: number;
}

/** Grupo de uma etapa (fase de grupos, conferência, chave regional...). */
export interface Grupo {
  id: string;
  etapaId: string;
  nome: string;
}

/**
 * Participação de um clube numa competição/temporada: é o registro que
 * substitui o vínculo único `clubes.competicao_id` quando o clube disputa
 * várias competições ao mesmo tempo (liga + copa + continental).
 */
export interface Participacao {
  clubeId: string;
  competicaoTemporadaId: string;
  /** Etapa de entrada do clube. */
  etapaId: string;
  /** Grupo inicial, quando a etapa de entrada é em grupos. */
  grupoId: string | null;
}

export type TipoEntradaNaCompeticao = "direta" | "preliminar";

/** Origem → destino de vagas entre competições/etapas (classificação continental etc.). */
export interface RegraDeClassificacao {
  id: string;
  temporadaOrigemId: string;
  temporadaDestinoId: string;
  /** Posição ("1", "2") ou evento ("campeao", "vice-campeao") na origem. */
  origem: string;
  etapaDestinoId: string;
  quantidadeVagas: number;
  tipoEntrada: TipoEntradaNaCompeticao;
  /** Ordem de resolução quando um clube conquista a mesma vaga por dois caminhos. */
  prioridade: number;
  /** Id da regra de redistribuição quando a vaga é absorvida por caminho mais prioritário. */
  redistribuicaoId: string | null;
}

/** Promoção/rebaixamento configuráveis (diretos e por playoff), sem quantidades fixas. */
export interface RegraDeAcessoRebaixamento {
  temporadaId: string;
  promovidosDiretos: number;
  rebaixadosDiretos: number;
  /** Participantes do playoff de acesso (0 = sem playoff). */
  participantesPlayoffAcesso: number;
  /** Participantes do playoff de permanência/rebaixamento (0 = sem playoff). */
  participantesPlayoffPermanencia: number;
}

export type CriterioDeDesempate =
  | "pontos"
  | "vitorias"
  | "saldo-gols"
  | "gols-marcados"
  | "gols-fora"
  | "confronto-direto"
  | "cartoes-vermelhos"
  | "cartoes-amarelos"
  | "coeficiente"
  | "sorteio";

/** Desempates são listas ordenadas por prioridade — nunca reduzidos a saldo. */
export interface RegraDeDesempate {
  etapaId: string;
  prioridade: number;
  criterio: CriterioDeDesempate;
  escopo: "geral" | "confronto-direto";
  direcao: "desc" | "asc";
}

/** Premiação por posição/evento e, quando aplicável, por etapa alcançada. */
export interface RegraDePremiacao {
  temporadaId: string;
  etapaId: string | null;
  /** Ex.: "campeao", "vice-campeao", "1", "fase-grupos". */
  evento: string;
  valor: number;
  moeda: string;
  condicoes: string | null;
}

/** A temporada cruza o ano civil? (ex.: europeia 2026/27). */
export function temporadaCruzaAnos(temporada: TemporadaMundial): boolean {
  return temporada.dataInicio.slice(0, 4) !== temporada.dataFim.slice(0, 4);
}

/** Etapas de uma temporada em ordem de execução. */
export function etapasEmOrdem(etapas: readonly Etapa[]): Etapa[] {
  return [...etapas].sort((a, b) => a.sequencia - b.sequencia);
}

/**
 * Valida a estrutura de etapas de uma temporada: ids únicos e sequências
 * únicas a partir de 1. Erros em português, no padrão dos outros validadores.
 */
export function validarEtapas(etapas: readonly Etapa[]): void {
  const ids = new Set<string>();
  const sequencias = new Set<number>();
  for (const etapa of etapas) {
    if (ids.has(etapa.id)) throw new Error(`Etapa repetida: "${etapa.id}".`);
    ids.add(etapa.id);
    if (!Number.isInteger(etapa.sequencia) || etapa.sequencia < 1) {
      throw new Error(`Sequência inválida na etapa "${etapa.nome}" (use inteiros a partir de 1).`);
    }
    if (sequencias.has(etapa.sequencia)) {
      throw new Error(
        `Duas etapas com sequência ${etapa.sequencia} na mesma temporada (conferir "${etapa.nome}").`,
      );
    }
    sequencias.add(etapa.sequencia);
    if (etapa.quantidadeParticipantes < 2) {
      throw new Error(`A etapa "${etapa.nome}" precisa de ao menos 2 participantes.`);
    }
    if (etapa.partidasPorConfronto !== 1 && etapa.partidasPorConfronto !== 2) {
      throw new Error(`A etapa "${etapa.nome}" precisa de 1 ou 2 partidas por confronto.`);
    }
  }
}

/** Desempates de uma etapa em ordem de aplicação. */
export function desempatesEmOrdem(regras: readonly RegraDeDesempate[]): RegraDeDesempate[] {
  return [...regras].sort((a, b) => a.prioridade - b.prioridade);
}
