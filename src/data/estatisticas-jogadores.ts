import type { EventoGravado } from "../core/modelos/resultado-partida";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";

export interface EstatisticaJogador {
  jogadorId: number;
  clubeId: number;
  /** Nome do jogador no banco (null se o jogador não existe mais). */
  nome: string | null;
  gols: number;
  amarelos: number;
  vermelhos: number;
}

interface LinhaNome {
  id: number;
  nome: string;
}

const TIPOS: { campo: "gols" | "amarelos" | "vermelhos"; tipo: EventoGravado["tipo"] }[] = [
  { campo: "gols", tipo: "GOL" },
  { campo: "amarelos", tipo: "CARTAO_AMARELO" },
  { campo: "vermelhos", tipo: "CARTAO_VERMELHO" },
];

/**
 * Estatísticas da temporada por jogador (gols e cartões), a partir dos eventos gravados
 * das partidas. Quem tem nome vem primeiro; desempate por nome e depois por id.
 */
export async function estatisticasDosJogadores(
  partidas: PartidaRepositorio,
  obterBanco: () => Promise<import("./banco").Banco>,
  temporadaId: number,
): Promise<EstatisticaJogador[]> {
  const porJogador = new Map<number, EstatisticaJogador>();
  const obter = (jogadorId: number, clubeId: number): EstatisticaJogador => {
    const existente = porJogador.get(jogadorId);
    if (existente) return existente;
    const novo: EstatisticaJogador = {
      jogadorId,
      clubeId,
      nome: null,
      gols: 0,
      amarelos: 0,
      vermelhos: 0,
    };
    porJogador.set(jogadorId, novo);
    return novo;
  };

  for (const { campo, tipo } of TIPOS) {
    const contagens = await partidas.contarEventosPorJogador(temporadaId, tipo);
    for (const contagem of contagens) {
      obter(contagem.jogadorId, contagem.clubeId)[campo] += contagem.quantidade;
    }
  }

  const banco = await obterBanco();
  const nomes = await banco.select<LinhaNome[]>("SELECT id, nome FROM jogadores");
  const nomePorId = new Map(nomes.map((linha) => [linha.id, linha.nome] as const));
  for (const estatistica of porJogador.values()) {
    estatistica.nome = nomePorId.get(estatistica.jogadorId) ?? null;
  }

  return [...porJogador.values()].sort((a, b) => {
    if (a.nome === null && b.nome !== null) return 1;
    if (a.nome !== null && b.nome === null) return -1;
    if (a.nome !== null && b.nome !== null) {
      const porNome = a.nome.localeCompare(b.nome, "pt-BR");
      if (porNome !== 0) return porNome;
    }
    return a.jogadorId - b.jogadorId;
  });
}

export interface ArtilheiroDaCarreira {
  jogadorId: number;
  nome: string;
  gols: number;
}

/**
 * Recordes da carreira (9.12): maiores artilheiros somando todas as temporadas
 * já jogadas no save, a partir dos eventos de gol persistidos. Consulta
 * agregada sob demanda — nenhuma tela carrega o histórico inteiro.
 * Assistências ficam para quando esse tipo de evento for persistido.
 */
export async function artilhariaDaCarreira(
  obterBanco: () => Promise<import("./banco").Banco>,
  limite = 20,
): Promise<ArtilheiroDaCarreira[]> {
  const banco = await obterBanco();
  const linhas = await banco.select<{ jogador_id: number; nome: string; gols: number }[]>(
    `SELECT e.jogador_id, j.nome, COUNT(*) AS gols
     FROM eventos_partida e
     JOIN jogadores j ON j.id = e.jogador_id
     WHERE e.tipo = 'GOL' AND e.jogador_id IS NOT NULL
     GROUP BY e.jogador_id
     ORDER BY gols DESC, j.nome ASC
     LIMIT $1`,
    [limite],
  );
  return linhas.map((linha) => ({
    jogadorId: linha.jogador_id,
    nome: linha.nome,
    gols: linha.gols,
  }));
}

export interface TitulosDoClube {
  clubeId: number;
  nome: string;
  titulos: number;
  ultimoTituloAno: number;
}

/** Ranking de títulos da carreira por clube (tabela `titulos`, só campeões). */
export async function titulosPorClube(
  obterBanco: () => Promise<import("./banco").Banco>,
): Promise<TitulosDoClube[]> {
  const banco = await obterBanco();
  const linhas = await banco.select<
    {
      clube_id: number;
      nome: string;
      titulos: number;
      ultimo_titulo_ano: number;
    }[]
  >(
    `SELECT t.clube_id, c.nome, COUNT(*) AS titulos, MAX(temp.ano) AS ultimo_titulo_ano
     FROM titulos t
     JOIN clubes c ON c.id = t.clube_id
     JOIN temporadas temp ON temp.id = t.temporada_id
     GROUP BY t.clube_id
     ORDER BY titulos DESC, c.nome ASC`,
  );
  return linhas.map((linha) => ({
    clubeId: linha.clube_id,
    nome: linha.nome,
    titulos: linha.titulos,
    ultimoTituloAno: linha.ultimo_titulo_ano,
  }));
}

/**
 * Artilharia da temporada: só quem fez gol, do mais artilheiro ao menos.
 * Empate no número de gols: nome (sem nome por último) e depois id.
 */
export async function artilhariaDaTemporada(
  partidas: PartidaRepositorio,
  obterBanco: () => Promise<import("./banco").Banco>,
  temporadaId: number,
): Promise<EstatisticaJogador[]> {
  const todas = await estatisticasDosJogadores(partidas, obterBanco, temporadaId);
  return todas
    .filter((estatistica) => estatistica.gols > 0)
    .sort((a, b) => {
      if (b.gols !== a.gols) return b.gols - a.gols;
      if (a.nome === null && b.nome !== null) return 1;
      if (a.nome !== null && b.nome === null) return -1;
      if (a.nome !== null && b.nome !== null) {
        const porNome = a.nome.localeCompare(b.nome, "pt-BR");
        if (porNome !== 0) return porNome;
      }
      return a.jogadorId - b.jogadorId;
    });
}
