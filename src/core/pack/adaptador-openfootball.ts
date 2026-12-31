import { montarCodigoClube, normalizarSlug } from "./codigo-externo";

/**
 * Adaptador OpenFootball em *staging* (OF-2): lê os formatos da fonte
 * (Football.TXT e football.json) e o cadastro de clubes (`clubs`) e produz
 * estruturas intermediárias + relatório de reconciliação. Puro e sem rede:
 * nada disto toca o banco — a conversão para o contrato 8.1 acontece depois,
 * pelo orquestrador, com o relatório de divergências em mãos.
 * Ver `Documentação/INVENTARIO_OPENFOOTBALL.md`.
 */

export interface ClubeDaFonte {
  nome: string;
  cidade: string | null;
  estadioNome: string | null;
  anoFundacao: number | null;
  /** Grafias alternativas declaradas após `|` no arquivo da fonte. */
  variantes: string[];
}

export interface ParticipantesExtraidos {
  titulo: string | null;
  clubes: string[];
}

export interface ClubeReconciliado {
  /** Nome como aparece nos jogos da fonte. */
  nomeNosJogos: string;
  clube: ClubeDaFonte;
  /** Código externo derivado (`club:<pais>:<slug>`). */
  codigoClube: string;
}

export interface RelatorioDeReconciliacao {
  reconciliados: ClubeReconciliado[];
  /** Nomes nos jogos sem cadastro na fonte de clubes. */
  naoEncontrados: string[];
  /** Slugs que a fonte declara para mais de um clube (homônimos/duplicados). */
  duplicadosNaFonte: string[];
}

/**
 * Parseia o cadastro de clubes da fonte (`clubs`): uma linha por clube —
 * `Nome, ano, @ Estádio, Cidade` (campos opcionais) — seguida das variantes
 * em linhas `| variante | variante`. Cabeçalhos de seção (`= País`) e linhas
 * em branco são ignorados.
 */
export function extrairClubesDaFonte(texto: string): ClubeDaFonte[] {
  const clubes: ClubeDaFonte[] = [];
  for (const linhaBruta of texto.split(/\r?\n/)) {
    const linha = linhaBruta.trim();
    if (linha === "" || linha.startsWith("=") || linha.startsWith("#")) continue;

    if (linha.startsWith("|")) {
      const ultimo = clubes[clubes.length - 1];
      if (!ultimo) continue;
      for (const variante of linha.split("|").map((v) => v.trim())) {
        if (variante !== "") ultimo.variantes.push(variante);
      }
      continue;
    }

    const [nomeBruto, ...resto] = linha.split(",");
    const clube: ClubeDaFonte = {
      // Equipes satélite/B listadas sob o clube-mãe com marcador romano
      // (`ii) Real Sociedad B` no cadastro espanhol): o marcador não é nome.
      nome: nomeBruto!.trim().replace(/^[ivx]+\)\s*/i, ""),
      cidade: null,
      estadioNome: null,
      anoFundacao: null,
      variantes: [],
    };
    let depoisDoEstadio = false;
    for (const campoBruto of resto) {
      const campo = campoBruto.trim();
      if (campo === "") continue;
      if (campo.startsWith("@")) {
        clube.estadioNome = campo.slice(1).trim();
        depoisDoEstadio = true;
      } else if (/^\d{4}$/.test(campo)) {
        clube.anoFundacao = Number(campo);
      } else if (depoisDoEstadio) {
        clube.cidade = campo;
      } else if (clube.cidade === null) {
        // Sem ano nem estádio: o segundo campo é a cidade (ex.: Wimbledon).
        clube.cidade = campo;
      }
    }
    clubes.push(clube);
  }
  return clubes;
}

/**
 * Extrai os clubes participantes de um arquivo Football.TXT de temporada:
 * título do cabeçalho (`= …`) e os nomes das linhas de jogo
 * (`HH:MM  Mandante  v  Visitante  FT (HT)`), na ordem de aparição e sem
 * repetir. Rodadas remarcadas fora de ordem são ignoradas (só os nomes importam).
 */
export function extrairParticipantesDoTxt(texto: string): ParticipantesExtraidos {
  let titulo: string | null = null;
  const vistos = new Set<string>();
  const clubes: string[] = [];
  for (const linhaBruta of texto.split(/\r?\n/)) {
    const linha = linhaBruta.trim();
    if (linha.startsWith("=") && titulo === null) {
      titulo = linha.slice(1).trim() || null;
      continue;
    }
    // Linha de jogo: hora opcional, Mandante "v" Visitante, placar opcional.
    const jogo = linha.match(/^(?:\d{1,2}:\d{2}\s+)?(.+?)\s+v\s+(.+?)(?:\s{2,}\d+-\d+.*)?$/);
    if (!jogo) continue;
    for (const lado of [jogo[1]!, jogo[2]!]) {
      const nome = lado.trim();
      const slug = normalizarSlug(nome);
      if (nome !== "" && slug !== "" && !vistos.has(slug)) {
        vistos.add(slug);
        clubes.push(nome);
      }
    }
  }
  return { titulo, clubes };
}

/**
 * Extrai os participantes de um JSON do `football.json`
 * (`{name, matches: [{team1, team2, …}]}`), na ordem de aparição e sem repetir.
 * Lança erro se a estrutura não for a esperada (fronteira de confiança).
 */
export function extrairParticipantesDoJson(bruto: unknown): ParticipantesExtraidos {
  if (bruto === null || typeof bruto !== "object" || !("matches" in bruto)) {
    throw new Error("JSON do football.json sem a lista matches[].");
  }
  const matches = (bruto as { matches: unknown }).matches;
  if (!Array.isArray(matches)) {
    throw new Error("JSON do football.json sem a lista matches[].");
  }
  const tituloBruto = (bruto as { name?: unknown }).name;
  const titulo =
    typeof tituloBruto === "string" && tituloBruto.trim() !== "" ? tituloBruto.trim() : null;

  const vistos = new Set<string>();
  const clubes: string[] = [];
  for (const partida of matches) {
    if (partida === null || typeof partida !== "object") continue;
    for (const lado of ["team1", "team2"] as const) {
      const nome = (partida as Record<string, unknown>)[lado];
      if (typeof nome !== "string") continue;
      const slug = normalizarSlug(nome);
      if (nome.trim() !== "" && slug !== "" && !vistos.has(slug)) {
        vistos.add(slug);
        clubes.push(nome.trim());
      }
    }
  }
  return { titulo, clubes };
}

/**
 * Reconcilia os nomes que aparecem nos jogos com o cadastro de clubes da
 * fonte, por slug normalizado do nome e das variantes. A fonte não traz id
 * estável: o código externo é derivado do nome canônico do cadastro.
 * Primeiro cadastro vence; slug repetido na fonte vai para `duplicadosNaFonte`.
 */
export function reconciliarParticipantes(
  nomesDosJogos: readonly string[],
  clubesDaFonte: readonly ClubeDaFonte[],
  paisId: string,
): RelatorioDeReconciliacao {
  const porSlug = new Map<string, ClubeDaFonte>();
  const duplicados = new Set<string>();
  for (const clube of clubesDaFonte) {
    for (const nome of [clube.nome, ...clube.variantes]) {
      const slug = normalizarSlug(nome);
      if (slug === "") continue;
      const existente = porSlug.get(slug);
      if (existente && existente !== clube) duplicados.add(slug);
      else porSlug.set(slug, clube);
    }
  }

  const reconciliados: ClubeReconciliado[] = [];
  const naoEncontrados: string[] = [];
  const vistos = new Set<string>();
  for (const nomeNosJogos of nomesDosJogos) {
    const slug = normalizarSlug(nomeNosJogos);
    if (slug === "" || vistos.has(slug)) continue;
    vistos.add(slug);
    const clube = porSlug.get(slug);
    if (clube) {
      reconciliados.push({
        nomeNosJogos,
        clube,
        codigoClube: montarCodigoClube(paisId, clube.nome),
      });
    } else {
      naoEncontrados.push(nomeNosJogos);
    }
  }

  return { reconciliados, naoEncontrados, duplicadosNaFonte: [...duplicados].sort() };
}
