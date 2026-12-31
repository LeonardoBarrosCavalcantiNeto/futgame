import { z } from "zod";
import { CODIGO_CLUBE_REGEX, CODIGO_JOGADOR_REGEX } from "./codigo-externo";
import { manifestoPackSchema } from "./manifesto-pack";
import { LIMITE_MAXIMO_ELENCO, LIMITE_MINIMO_ELENCO } from "../mercado/limite-elenco";

const nota = z.number().int().min(0).max(99);
const cor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "a cor deve estar no formato #rrggbb");

const atributosLinha = z.strictObject({
  ritmo: nota,
  finalizacao: nota,
  passe: nota,
  drible: nota,
  defesa: nota,
  fisico: nota,
});

const atributosGoleiro = z.strictObject({
  elasticidade: nota,
  manejo: nota,
  chute: nota,
  reflexos: nota,
  velocidadeGol: nota,
  posicionamento: nota,
});

const jogadorSchema = z
  .strictObject({
    // Código externo estável (8.1a): identidade própria, sem clube/nacionalidade.
    codigo: z
      .string()
      .regex(CODIGO_JOGADOR_REGEX, "o código do jogador deve ter o formato player:<slug>")
      .optional(),
    // Origem (9.10): real = fonte verificada; gerado = procedural. Ausente em packs antigos.
    origem: z.enum(["real", "gerado"]).optional(),
    nome: z.string().min(1),
    dataNascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use o formato AAAA-MM-DD"),
    nacionalidade: z.string().min(1),
    posicao: z.enum(["GOL", "ZAG", "LD", "LE", "VOL", "MC", "MEI", "PON", "ATA"]),
    pe: z.enum(["D", "E", "A"]),
    potencial: nota,
    salario: z.number().int().min(0).optional(),
    fimContrato: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "use o formato AAAA-MM-DD")
      .optional(),
    atributos: z.union([atributosLinha, atributosGoleiro]),
  })
  .superRefine((jogador, ctx) => {
    const ehGoleiro = jogador.posicao === "GOL";
    const temAtributosGoleiro = "reflexos" in jogador.atributos;
    if (ehGoleiro !== temAtributosGoleiro) {
      ctx.addIssue({
        code: "custom",
        message: ehGoleiro
          ? "goleiro deve usar atributos de goleiro"
          : "jogador de linha deve usar atributos de linha",
        path: ["atributos"],
      });
    }
  });

const grupoSchema = z.strictObject({
  id: z.string().min(1),
  nome: z.string().min(1),
});

const etapaSchema = z.strictObject({
  id: z.string().min(1),
  nome: z.string().min(1),
  tipo: z.enum(["liga", "grupo", "mata-mata", "playoff", "final", "suico"]),
  sequencia: z.number().int().min(1),
  partidasPorConfronto: z.union([z.literal(1), z.literal(2)]),
  // Rodadas da etapa (suíço 8.4-4: pareamento progressivo não cabe em tabela
  // fixa; fase de liga de copa 8.4-6: calendário parcial declarado);
  // opcional — demais etapas derivam das rodadas do mecanismo.
  rodadas: z.number().int().min(1).optional(),
  // Play-in (8.4-7): nas eliminatórias de liga, quantos dos primeiros
  // colocados vão DIRETO à chave; os demais disputam o play-in em jogo
  // único. Opcional — ausente, todos vão direto (comportamento atual).
  diretos: z.number().int().min(0).optional(),
  mandoInvertido: z.boolean(),
  quantidadeParticipantes: z.number().int().min(2),
  pontosVitoria: z.number().int().min(0),
  pontosEmpate: z.number().int().min(0),
  pontosDerrota: z.number().int().min(0),
  grupos: z.array(grupoSchema).optional(),
});

const competicaoSchema = z.strictObject({
  nome: z.string().min(1),
  tipo: z.enum(["LIGA", "COPA", "ESTADUAL"]),
  nivel: z.number().int().min(1).nullable().optional(),
  // Campos do formato 2 (sistema mundial): opcionais para o formato 1 continuar válido.
  id: z.string().min(1).optional(),
  formatoId: z.string().min(1).optional(),
  paisId: z.string().min(1).nullable().optional(),
  confederacaoId: z.string().min(1).nullable().optional(),
  organizadorId: z.string().min(1).nullable().optional(),
  // Regulamento de acesso/rebaixamento da liga (8.3): congelado por temporada
  // na abertura; opcional — packs legados seguem no caminho fixo do código.
  sobem: z.number().int().min(0).optional(),
  descem: z.number().int().min(0).optional(),
  // Rodadas no meio de semana (9.60): N rodadas caem na quarta anterior em
  // vez do fim de semana — destrava divisões longas (Championship: 46).
  rodadasMeioSemana: z.number().int().min(0).optional(),
  // Estadual (9.27/9.28): nome da divisão de destino das vagas — a quantidade
  // é o `sobem` acima, pelo critério do RNF da federação (SP 4; 2º–9º 3;
  // demais 2 — `vagasDoEstadualPorFederacao` em core/competicoes/estadual).
  // O estadual é um campeonato (não uma divisão): clubes de qualquer divisão
  // podem jogar; a vaga vale só para os melhores colocados sem divisão.
  classificaPara: z.string().min(1).optional(),
  etapas: z.array(etapaSchema).optional(),
});

const confederacaoSchema = z.strictObject({
  id: z.string().min(1),
  nome: z.string().min(1),
});

const paisSchema = z.strictObject({
  id: z.string().min(1),
  nome: z.string().min(1),
  confederacaoId: z.string().min(1).nullable().optional(),
  // Modelo de temporada do país (9.48): declarado aqui, persistido por
  // competição na importação. Ausente = `ano-civil` (packs atuais intactos).
  modelo: z.enum(["ano-civil", "europeia"]).optional(),
});

const estadioSchema = z.strictObject({
  nome: z.string().min(1),
  cidade: z.string().min(1).optional(),
  capacidade: z.number().int().min(0).optional(),
});

const clubeSchema = z.strictObject({
  // Código externo estável (8.1a): `club:<pais>:<slug>`, imune a renomeação.
  codigo: z
    .string()
    .regex(CODIGO_CLUBE_REGEX, "o código do clube deve ter o formato club:<pais>:<slug>")
    .optional(),
  nome: z.string().min(1),
  sigla: z.string().min(2).max(4),
  corPrimaria: cor,
  corSecundaria: cor,
  reputacao: z.number().int().min(0).max(100),
  // Opcional desde a 8.2A: clube sem competição definida é representável.
  competicao: z.string().min(1).optional(),
  // Identidade permanente (8.2A): país (id da lista de países do pack), cidade e estádio.
  paisId: z.string().min(1).optional(),
  cidade: z.string().min(1).optional(),
  estadio: estadioSchema.optional(),
  // Grupo fixo na etapa regular da sua competição (9.6): opcional - sem
  // declaração, a abertura sorteia. Tudo-ou-nada por competição (validado abaixo).
  grupo: z.string().min(1).optional(),
  // Inscrição no estadual (9.40): nome de uma competição ESTADUAL do pack.
  // O atalho `competicao` é a DIVISÃO do clube (vínculo único); o estadual é
  // um campeonato paralelo e precisa do próprio vínculo, declarado aqui.
  estadual: z.string().min(1).optional(),
  jogadores: z
    .array(jogadorSchema)
    .min(LIMITE_MINIMO_ELENCO, `o elenco precisa de pelo menos ${LIMITE_MINIMO_ELENCO} jogadores`)
    .max(LIMITE_MAXIMO_ELENCO, `o elenco pode ter no máximo ${LIMITE_MAXIMO_ELENCO} jogadores`),
});

export const packSchema = z
  .strictObject({
    formato: z.union([z.literal(1), z.literal(2)]),
    // Manifesto do pack (8.1a): opcional — packs formato 1/2 antigos seguem válidos.
    manifesto: manifestoPackSchema.optional(),
    nome: z.string().min(1),
    autor: z.string().optional(),
    confederacoes: z.array(confederacaoSchema).optional(),
    paises: z.array(paisSchema).optional(),
    competicoes: z.array(competicaoSchema).min(1),
    clubes: z.array(clubeSchema).min(1),
  })
  .superRefine((pack, ctx) => {
    const nomes = new Set(pack.competicoes.map((c) => c.nome));
    const idsDePais = new Set((pack.paises ?? []).map((p) => p.id));
    const idsDeConfederacoes = new Set((pack.confederacoes ?? []).map((c) => c.id));
    // Referências FK do banco validadas aqui: sem isto, país/confederação
    // pendurada só explode no INSERT (FOREIGN KEY 787) no meio da criação.
    (pack.paises ?? []).forEach((pais, i) => {
      if (pais.confederacaoId != null && !idsDeConfederacoes.has(pais.confederacaoId)) {
        ctx.addIssue({
          code: "custom",
          message: `confederação "${pais.confederacaoId}" não existe na lista de confederações do pack`,
          path: ["paises", i, "confederacaoId"],
        });
      }
    });
    pack.competicoes.forEach((competicao, i) => {
      if (competicao.paisId != null && !idsDePais.has(competicao.paisId)) {
        ctx.addIssue({
          code: "custom",
          message: `país "${competicao.paisId}" não existe na lista de países do pack`,
          path: ["competicoes", i, "paisId"],
        });
      }
      if (competicao.confederacaoId != null && !idsDeConfederacoes.has(competicao.confederacaoId)) {
        ctx.addIssue({
          code: "custom",
          message: `confederação "${competicao.confederacaoId}" não existe na lista de confederações do pack`,
          path: ["competicoes", i, "confederacaoId"],
        });
      }
      if (competicao.classificaPara != null) {
        const destino = pack.competicoes.find((c) => c.nome === competicao.classificaPara);
        if (!destino) {
          ctx.addIssue({
            code: "custom",
            message: `a competição de destino "${competicao.classificaPara}" não existe na lista de competições do pack`,
            path: ["competicoes", i, "classificaPara"],
          });
        } else if (destino.tipo !== "LIGA" || destino.nome === competicao.nome) {
          ctx.addIssue({
            code: "custom",
            message: `classificaPara precisa ser outra liga do pack (recebeu "${destino.nome}", tipo ${destino.tipo})`,
            path: ["competicoes", i, "classificaPara"],
          });
        }
      }
    });
    pack.clubes.forEach((clube, i) => {
      if (clube.competicao !== undefined && !nomes.has(clube.competicao)) {
        ctx.addIssue({
          code: "custom",
          message: `competição "${clube.competicao}" não existe na lista de competições`,
          path: ["clubes", i, "competicao"],
        });
      }
      if (clube.paisId !== undefined && !idsDePais.has(clube.paisId)) {
        ctx.addIssue({
          code: "custom",
          message: `país "${clube.paisId}" não existe na lista de países do pack`,
          path: ["clubes", i, "paisId"],
        });
      }
      if (clube.estadual !== undefined) {
        const estadual = pack.competicoes.find(
          (c) => c.nome === clube.estadual && c.tipo === "ESTADUAL",
        );
        if (!estadual) {
          ctx.addIssue({
            code: "custom",
            message: `estadual "${clube.estadual}" não existe entre as competições ESTADUAL do pack`,
            path: ["clubes", i, "estadual"],
          });
        }
      }
      if (clube.estadio !== undefined && clube.paisId === undefined) {
        ctx.addIssue({
          code: "custom",
          message:
            "clube com estádio precisa declarar o país (paisId) — o código do estádio tem namespace do país",
          path: ["clubes", i, "estadio"],
        });
      }
    });

    // Grupos fixos (9.6): tudo-ou-nada por competição e o grupo precisa
    // existir na primeira etapa com grupos — sem declaração, a abertura sorteia.
    const etapaComGruposPorCompeticao = new Map<string, Set<string>>();
    for (const competicao of pack.competicoes) {
      const etapaComGrupos = [...(competicao.etapas ?? [])]
        .sort((a, b) => a.sequencia - b.sequencia)
        .find((etapa) => etapa.grupos !== undefined);
      etapaComGruposPorCompeticao.set(
        competicao.nome,
        new Set(etapaComGrupos?.grupos?.map((g) => g.id) ?? []),
      );
    }
    const clubesPorCompeticao = new Map<string | undefined, number[]>();
    pack.clubes.forEach((clube, i) => {
      const indices = clubesPorCompeticao.get(clube.competicao) ?? [];
      indices.push(i);
      clubesPorCompeticao.set(clube.competicao, indices);
    });
    for (const [competicao, indices] of clubesPorCompeticao) {
      const idsValidos =
        competicao !== undefined ? etapaComGruposPorCompeticao.get(competicao) : undefined;
      const comGrupo = indices.filter((i) => pack.clubes[i]!.grupo !== undefined);
      const semGrupo = indices.filter((i) => pack.clubes[i]!.grupo === undefined);
      if (comGrupo.length === 0) continue;
      if (semGrupo.length > 0) {
        ctx.addIssue({
          code: "custom",
          message: `competição "${competicao}" tem grupos fixos em ${comGrupo.length} clubes mas ${semGrupo.length} sem declaração — grupos fixos são tudo-ou-nada`,
          path: ["clubes", semGrupo[0]!, "grupo"],
        });
      }
      if (!idsValidos || idsValidos.size === 0) {
        ctx.addIssue({
          code: "custom",
          message: `competição "${competicao}" não declara grupos numa etapa para os grupos fixos dos clubes`,
          path: ["clubes", comGrupo[0]!, "grupo"],
        });
        continue;
      }
      for (const i of comGrupo) {
        const grupo = pack.clubes[i]!.grupo!;
        if (!idsValidos.has(grupo)) {
          ctx.addIssue({
            code: "custom",
            message: `grupo fixo "${grupo}" não existe nos grupos da competição "${competicao}"`,
            path: ["clubes", i, "grupo"],
          });
        }
      }
    }

    const codigosDeClube = new Map<string, number>();
    pack.clubes.forEach((clube, i) => {
      if (!clube.codigo) return;
      const repetido = codigosDeClube.get(clube.codigo);
      if (repetido !== undefined) {
        ctx.addIssue({
          code: "custom",
          message: `código externo "${clube.codigo}" repetido nos clubes ${repetido} e ${i}`,
          path: ["clubes", i, "codigo"],
        });
      } else {
        codigosDeClube.set(clube.codigo, i);
      }
    });
    const codigosDeJogador = new Set<string>();
    pack.clubes.forEach((clube, i) => {
      clube.jogadores.forEach((jogador, j) => {
        if (!jogador.codigo) return;
        if (codigosDeJogador.has(jogador.codigo)) {
          ctx.addIssue({
            code: "custom",
            message: `código externo de jogador "${jogador.codigo}" repetido`,
            path: ["clubes", i, "jogadores", j, "codigo"],
          });
        } else {
          codigosDeJogador.add(jogador.codigo);
        }
      });
    });
  });

export type Pack = z.infer<typeof packSchema>;
