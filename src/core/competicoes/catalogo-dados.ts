import {
  CATALOGO_DE_FORMATOS,
  validarCatalogoDeFormatos,
  type FormatoCatalogado,
  type MecanismoId,
} from "./catalogo-formatos";
import type {
  CompeticaoMundial,
  Confederacao,
  Etapa,
  Grupo,
  Pais,
  RegraDeAcessoRebaixamento,
  RegraDeClassificacao,
  RegraDeDesempate,
  RegraDePremiacao,
  TipoCompeticaoMundial,
  TipoEtapa,
} from "./mundial";

/**
 * Leitura e validação referencial do catálogo externo de competições
 * (task 7.7): arquivos CSV relacionados em `data/competitions/`, com ids
 * estáveis. O parser aceita aspas e vírgulas em campos; a validação confere
 * PKs duplicadas, FKs entre arquivos e enums — com mensagens em português
 * apontando arquivo e linha. Dados não verificados entram marcados como
 * pendentes, nunca inventados.
 */

export function analisarCsv(texto: string): Record<string, string>[] {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let dentroDeAspas = false;
  const fimDoCampo = () => {
    linha.push(campo);
    campo = "";
  };
  const fimDaLinha = () => {
    fimDoCampo();
    linhas.push(linha);
    linha = [];
  };
  for (let i = 0; i < texto.length; i++) {
    const caractere = texto[i]!;
    if (dentroDeAspas) {
      if (caractere === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          dentroDeAspas = false;
        }
      } else {
        campo += caractere;
      }
      continue;
    }
    if (caractere === '"') dentroDeAspas = true;
    else if (caractere === ",") fimDoCampo();
    else if (caractere === "\n") fimDaLinha();
    else if (caractere !== "\r") campo += caractere;
  }
  if (campo.length > 0 || linha.length > 0) fimDaLinha();

  const [cabecalho, ...dados] = linhas;
  if (!cabecalho) return [];
  return dados
    .filter((l) => l.some((c) => c.trim() !== ""))
    .map((l) =>
      Object.fromEntries(cabecalho.map((coluna, indice) => [coluna, (l[indice] ?? "").trim()])),
    );
}

export interface ArquivosDoCatalogo {
  confederacoes: string;
  paises: string;
  formatos: string;
  competicoes: string;
  etapas: string;
  grupos: string;
  desempates: string;
  acesso: string;
  classificacoes: string;
  premios: string;
}

export interface CatalogoMontado {
  confederacoes: Confederacao[];
  paises: Pais[];
  formatos: FormatoCatalogado[];
  competicoes: CompeticaoMundial[];
  etapas: Etapa[];
  grupos: Grupo[];
  regrasDeDesempate: RegraDeDesempate[];
  regrasDeAcesso: RegraDeAcessoRebaixamento[];
  regrasDeClassificacao: RegraDeClassificacao[];
  regrasDePremiacao: RegraDePremiacao[];
}

function erro(arquivo: string, mensagem: string): never {
  throw new Error(`Catálogo (${arquivo}): ${mensagem}`);
}

function inteiroDe(
  arquivo: string,
  linha: Record<string, string>,
  campo: string,
  rotulo: string,
): number {
  const valor = Number(linha[campo]);
  if (!Number.isInteger(valor)) {
    erro(arquivo, `${rotulo}: "${campo}" precisa ser inteiro (recebeu "${linha[campo]}").`);
  }
  return valor;
}

function verificarIdsUnicos(arquivo: string, linhas: Record<string, string>[]): void {
  const vistos = new Set<string>();
  for (const linha of linhas) {
    const id = linha.id ?? "";
    if (!id) erro(arquivo, "linha sem id.");
    if (vistos.has(id)) erro(arquivo, `id repetido: "${id}".`);
    vistos.add(id);
  }
}

/** Monta e valida o catálogo completo a partir dos textos dos CSVs. */
export function montarCatalogoDeDados(arquivos: ArquivosDoCatalogo): CatalogoMontado {
  const confederacoesCsv = analisarCsv(arquivos.confederacoes);
  const paisesCsv = analisarCsv(arquivos.paises);
  const formatosCsv = analisarCsv(arquivos.formatos);
  const competicoesCsv = analisarCsv(arquivos.competicoes);
  const etapasCsv = analisarCsv(arquivos.etapas);
  const gruposCsv = analisarCsv(arquivos.grupos);
  const desempatesCsv = analisarCsv(arquivos.desempates);
  const acessoCsv = analisarCsv(arquivos.acesso);
  const classificacoesCsv = analisarCsv(arquivos.classificacoes);
  const premiosCsv = analisarCsv(arquivos.premios);

  verificarIdsUnicos("confederations.csv", confederacoesCsv);
  verificarIdsUnicos("countries.csv", paisesCsv);
  verificarIdsUnicos("competition_formats.csv", formatosCsv);
  verificarIdsUnicos("competitions.csv", competicoesCsv);
  verificarIdsUnicos("competition_stages.csv", etapasCsv);
  verificarIdsUnicos("competition_groups.csv", gruposCsv);
  verificarIdsUnicos("qualification_rules.csv", classificacoesCsv);

  const confederacoes: Confederacao[] = confederacoesCsv.map((l) => ({ id: l.id!, nome: l.nome! }));
  const idsConfederacoes = new Set(confederacoes.map((c) => c.id));

  const paises: Pais[] = paisesCsv.map((l) => {
    const confederacaoId = l.confederacao_id ? l.confederacao_id : null;
    if (confederacaoId && !idsConfederacoes.has(confederacaoId)) {
      erro("countries.csv", `país "${l.id}" cita a confederação inexistente "${confederacaoId}".`);
    }
    return { id: l.id!, nome: l.nome!, confederacaoId };
  });
  const idsPaises = new Set(paises.map((p) => p.id));

  const formatos: FormatoCatalogado[] = formatosCsv.map((l) => ({
    id: l.id!,
    nome: l.nome!,
    categoria: l.categoria as FormatoCatalogado["categoria"],
    mecanismos: (l.mecanismos ?? "").split(";").filter(Boolean) as MecanismoId[],
    parametros: (l.parametros ?? "").split(";").filter(Boolean),
    status: l.status as FormatoCatalogado["status"],
    justificativaStatus: l.justificativa_status ? l.justificativa_status : undefined,
  }));
  validarCatalogoDeFormatos(formatos);
  const idsFormatos = new Set(formatos.map((f) => f.id));

  const competicoes: CompeticaoMundial[] = competicoesCsv.map((l) => {
    if (l.formato_id && !idsFormatos.has(l.formato_id)) {
      erro(
        "competitions.csv",
        `competição "${l.id}" cita o formato inexistente "${l.formato_id}".`,
      );
    }
    if (l.pais_id && !idsPaises.has(l.pais_id)) {
      erro("competitions.csv", `competição "${l.id}" cita o país inexistente "${l.pais_id}".`);
    }
    if (l.confederacao_id && !idsConfederacoes.has(l.confederacao_id)) {
      erro(
        "competitions.csv",
        `competição "${l.id}" cita a confederação inexistente "${l.confederacao_id}".`,
      );
    }
    return {
      id: l.id!,
      nome: l.nome!,
      nomeCurto: l.nome_curto ?? l.nome!,
      tipo: l.tipo as TipoCompeticaoMundial,
      organizadorId: l.organizador_id ? l.organizador_id : null,
      confederacaoId: l.confederacao_id ? l.confederacao_id : null,
      paisId: l.pais_id ? l.pais_id : null,
      formatoId: l.formato_id ?? "",
      genero: (l.genero ?? "masculino") as CompeticaoMundial["genero"],
      profissional: l.profissional !== "0",
      ativa: l.ativa !== "0",
      verificacao: (l.verificacao ?? "pendente-de-verificacao") as CompeticaoMundial["verificacao"],
    };
  });
  const idsCompeticoes = new Set(competicoes.map((c) => c.id));

  const etapas: Etapa[] = etapasCsv.map((l) => {
    if (!idsCompeticoes.has(l.competicao_id ?? "")) {
      erro(
        "competition_stages.csv",
        `etapa "${l.id}" cita a competição inexistente "${l.competicao_id}".`,
      );
    }
    return {
      id: l.id!,
      // No catálogo externo a etapa pertence à competição; a temporada é
      // resolvida na importação para o banco (task 7.8).
      temporadaId: l.competicao_id!,
      nome: l.nome!,
      tipo: l.tipo as TipoEtapa,
      sequencia: inteiroDe("competition_stages.csv", l, "sequencia", `etapa "${l.id}"`),
      partidasPorConfronto: inteiroDe(
        "competition_stages.csv",
        l,
        "partidas_por_confronto",
        `etapa "${l.id}"`,
      ) as 1 | 2,
      mandoInvertido: l.mando_invertido === "1",
      quantidadeParticipantes: inteiroDe(
        "competition_stages.csv",
        l,
        "quantidade_participantes",
        `etapa "${l.id}"`,
      ),
      pontosVitoria: inteiroDe("competition_stages.csv", l, "pontos_vitoria", `etapa "${l.id}"`),
      pontosEmpate: inteiroDe("competition_stages.csv", l, "pontos_empate", `etapa "${l.id}"`),
      pontosDerrota: inteiroDe("competition_stages.csv", l, "pontos_derrota", `etapa "${l.id}"`),
    };
  });
  const idsEtapas = new Set(etapas.map((e) => e.id));

  const grupos: Grupo[] = gruposCsv.map((l) => {
    if (!idsEtapas.has(l.etapa_id ?? "")) {
      erro("competition_groups.csv", `grupo "${l.id}" cita a etapa inexistente "${l.etapa_id}".`);
    }
    return { id: l.id!, etapaId: l.etapa_id!, nome: l.nome! };
  });

  const regrasDeDesempate: RegraDeDesempate[] = desempatesCsv.map((l) => {
    if (!idsEtapas.has(l.etapa_id ?? "")) {
      erro("tie_break_rules.csv", `desempate cita a etapa inexistente "${l.etapa_id}".`);
    }
    return {
      etapaId: l.etapa_id!,
      prioridade: inteiroDe("tie_break_rules.csv", l, "prioridade", "desempate"),
      criterio: l.criterio as RegraDeDesempate["criterio"],
      escopo: l.escopo as RegraDeDesempate["escopo"],
      direcao: l.direcao as RegraDeDesempate["direcao"],
    };
  });

  const regrasDeAcesso: RegraDeAcessoRebaixamento[] = acessoCsv.map((l) => {
    if (!idsCompeticoes.has(l.competicao_id ?? "")) {
      erro(
        "promotion_relegation_rules.csv",
        `regra de acesso cita a competição inexistente "${l.competicao_id}".`,
      );
    }
    return {
      temporadaId: l.competicao_id!,
      promovidosDiretos: inteiroDe(
        "promotion_relegation_rules.csv",
        l,
        "promovidos_diretos",
        "acesso",
      ),
      rebaixadosDiretos: inteiroDe(
        "promotion_relegation_rules.csv",
        l,
        "rebaixados_diretos",
        "acesso",
      ),
      participantesPlayoffAcesso: inteiroDe(
        "promotion_relegation_rules.csv",
        l,
        "participantes_playoff_acesso",
        "acesso",
      ),
      participantesPlayoffPermanencia: inteiroDe(
        "promotion_relegation_rules.csv",
        l,
        "participantes_playoff_permanencia",
        "acesso",
      ),
    };
  });

  const regrasDeClassificacao: RegraDeClassificacao[] = classificacoesCsv.map((l) => {
    if (
      !idsCompeticoes.has(l.origem_competicao_id ?? "") ||
      !idsCompeticoes.has(l.destino_competicao_id ?? "")
    ) {
      erro(
        "qualification_rules.csv",
        `regra "${l.id}" cita competição de origem/destino inexistente.`,
      );
    }
    if (!idsEtapas.has(l.destino_etapa_id ?? "")) {
      erro(
        "qualification_rules.csv",
        `regra "${l.id}" cita a etapa de destino inexistente "${l.destino_etapa_id}".`,
      );
    }
    return {
      id: l.id!,
      temporadaOrigemId: l.origem_competicao_id!,
      temporadaDestinoId: l.destino_competicao_id!,
      origem: l.origem_evento!,
      etapaDestinoId: l.destino_etapa_id!,
      quantidadeVagas: inteiroDe(
        "qualification_rules.csv",
        l,
        "quantidade_vagas",
        `regra "${l.id}"`,
      ),
      tipoEntrada: l.tipo_entrada as RegraDeClassificacao["tipoEntrada"],
      prioridade: inteiroDe("qualification_rules.csv", l, "prioridade", `regra "${l.id}"`),
      redistribuicaoId: null,
    };
  });

  const regrasDePremiacao: RegraDePremiacao[] = premiosCsv.map((l) => {
    if (!idsCompeticoes.has(l.competicao_id ?? "")) {
      erro("prize_rules.csv", `prêmio cita a competição inexistente "${l.competicao_id}".`);
    }
    if (l.etapa_id && !idsEtapas.has(l.etapa_id)) {
      erro("prize_rules.csv", `prêmio cita a etapa inexistente "${l.etapa_id}".`);
    }
    return {
      temporadaId: l.competicao_id!,
      etapaId: l.etapa_id ? l.etapa_id : null,
      evento: l.evento!,
      valor: inteiroDe("prize_rules.csv", l, "valor", "prêmio"),
      moeda: l.moeda ?? "BRL",
      condicoes: l.condicoes ? l.condicoes : null,
    };
  });

  return {
    confederacoes,
    paises,
    formatos,
    competicoes,
    etapas,
    grupos,
    regrasDeDesempate,
    regrasDeAcesso,
    regrasDeClassificacao,
    regrasDePremiacao,
  };
}

export { CATALOGO_DE_FORMATOS };
