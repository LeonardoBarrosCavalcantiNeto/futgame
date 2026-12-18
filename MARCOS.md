# MARCOS.md — futgame (brassfoot 2)

Registro vivo de marcos, tarefas e decisões. Atualizar ao fechar cada passo.
Convenções e estado técnico detalhado: `AGENTS.md`.

## Instruções de trabalho (resumo)

- Toda mensagem começa com: `Marco X : Passo Y/Z - "Tarefa a ser realizada"`.
- "ok" do Leonardo = testes passaram e commit feito → próximo passo.
- Ao final de cada passo: bloco 1 (verificação) e, só se limpo, bloco 2 (commit). Quem commita é o Leonardo.
- Passos pequenos, um de cada vez; arquivo novo = conteúdo completo; arquivo existente = De/Para com trecho exato.

## Modelo e subagentes

- **Modelo principal atual**: NVIDIA `nvidia/z-ai/glm-5.3-flash` (gratuito) — assumiu em 18/12/2026, durante o Marco 8 (8.1a).
- **Ordem de reserva (revisada em 18/12/2026, com análise dos catálogos do dia):** 1) OpenCode Zen `opencode/muse-ember-1.1-free` (1M ctx; **a rota `meta/muse-ember-1.1:free` saiu do OpenRouter em 17/12/2026 — não usar mais**); 2) NVIDIA `nvidia/nemotron-3-ultra-550b-a55b` (1M ctx, o mais forte dos gratuitos — para passos pesados); 3) NVIDIA `moonshotai/kimi-k3.1-pro` (1M ctx, atual agente `general`); 4) OpenCode Zen `opencode/deepseek-v4.1-flash-free` (200k ctx, zero-retention); 5) OpenCode Zen `opencode/subq-savant-1.4-free` (4M ctx, beta — só para auditorias/sessões gigantes, não como motor). **Descartados para o projeto:** modelos sem tool calling (`stepfun-ai/step-5-preview`, `minimaxai/minimax-m3.1-flash`), `jev-1.13` (decision model), `openrouter/free` (roteio aleatório, não reproduzível) e o tier `:free` do OpenRouter como motor principal (50 req/dia); Gemini API grátis como último recurso (20–500 req/dia; Flash-Lite 500/dia só para microtarefas). Free some sem aviso (410) — revisar a lista no fim de cada marco.
- Quem assumir deve reler `MARCOS.md` + `AGENTS.md` antes de continuar e seguir as instruções de trabalho acima, sem mudar modelo por conta própria no meio de um passo.
- **Subagentes**: `explore` (busca rápida no código), `general` (pesquisa/plano), `revisor` (revisar mudanças sem editar). Ao delegar, passar contexto completo (sessões novas não herdam esta conversa). O limite da NVIDIA (40 req/min) é **por conta** — evitar dois subagentes NVIDIA paralelos pesados; distribuir papéis entre provedores (como o `opencode.jsonc` já faz).

## Marco 0 — Fundação ✅

- [x] Estrutura Tauri 2 + React 19 + TS + Vite, ESLint/Prettier/husky/commitlint
- [x] Expulsão no motor (em-campo, força com penalidade, cena tira o expulso)
- [x] Validação de packs (Zod), gerador de pack de desenvolvimento

## Marco 1 — Jogável ✅

- [x] Carreira mínima: escolher clube, escalação automática, partida 2D, resultado
- [x] Pack mínimo (2 clubes) + pack de desenvolvimento (40 clubes fictícios, Série A/B com 20)

## Marco 2 — Liga completa ✅ (13 passos)

- [x] Round-robin turno/returno, classificação com desempates
- [x] Calendário da temporada (rodadas aos domingos, janelas, fim em 31/dez)
- [x] Simulação rápida (mesma seed da 2D), persistência (SQLite por slot, migrações 001–003)
- [x] `iniciarTemporada`, `jogarRodada`, `avancar`, fachada `servico-carreira`
- [x] Tela principal com Avançar/próximo compromisso; partida do treinador gravada (2D e rápida)
- [x] Tela de Competições (tabela, resultados, artilharia, cartões)
- [x] Elenco (OVR/idade/contrato) + detalhe do jogador
- [x] Acesso/rebaixamento (4 sobem/4 descem) + virada de temporada (clubes mudam `competicao_id`, ano novo em 1/jan)
- [x] Teste de integração de temporada completa (760 jogos + virada)

## Marco 3 — Tática, jogo ao vivo e desenvolvimento ✅ (17 passos)

- [x] Escalação editável persistida (migração 004) + editor (troca titular↔reserva, formação)
- [x] Menu de intervalo com substituições (máx. 3/time; re-simula com a mesma seed, retoma no tick)
- [x] Carrinho no desarme (arrancada/deslize), escanteio com bola parada (espera na bandeira, posicionamento por papel/setor, cobrador na bandeira)
- [x] Feed da partida com ícones (GOL/FALTA/ESCANTEIO/cartões/substituição/lesão)
- [x] Cartões acumulados e suspensões (3 amarelos = 1 jogo; vermelho = 2 jogos), derivados dos eventos, filtrados na escalação
- [x] Goleiro expulso: menu na hora para escolher substituto (de linha em campo ou reserva sacrificando um titular); goleiro pode cometer falta e ser expulso
- [x] Lesões: ~0,11/partida; gravidade sorteada (leve 3–7d, moderada 10–21d, grave 28–60d), persistida (migração 005); lesionado fora por dias, filtrado na escalação
- [x] Tática (mentalidade/linhas) persistida (migração 006), aplicada na força, nas posições da cena e nas cotas do escanteio; padrão = idêntico ao Marco 2
- [x] Pausa a qualquer momento: painel com campo/banco (estilo dos jogos), tática/formação aplicadas na hora; substituições montáveis a qualquer momento e **executadas na próxima parada** (falta/gol/escanteio/lateral/intervalo); intervalo usa o mesmo painel
- [x] IA tática da CPU (formação pelo elenco, mentalidade pela força relativa, ajuste no intervalo pelo placar)
- [x] Evolução de jovens (minutagem até o potencial) + declínio por idade (30+, físico cai mais), na virada de temporada
- [x] Moral/satisfação (minutagem, último resultado, salário vs OVR) afetando o rendimento (fator 0,85–1,10)
- [x] Fadiga (minutagem recente) afetando o rendimento; barrinha de energia no elenco, detalhe e menu de pausa; textos explicativos removidos das telas
- [x] Calibração da tática (padrão idêntico; ofensiva/defensiva proporcionais)

## Marco 4 — Mercado, Copa e finanças ✅ concluído (11 passos)

- [x] 1a Valor de mercado/salário sugerido (puro)
- [x] 1b Repositório de contratos + débito/crédito de orçamento
- [x] 1c Fechar contratação (transfere contrato, debita comprador, credita vendedor, finanças dos dois lados; valida janela/saldo antes)
- [x] 1d Tela de mercado mínima + visual preto/amarelo no menu principal (topo com abas) e nas competições (lista de ligas → tabela com meu clube destacado + abas Artilharia/Cartões ao lado); orçamento inicial por reputação na importação
- [x] 2 Copa do Brasil — **ver pendência abaixo** (núcleo, avanço no calendário e tela da chave feitos; formato com 30 clubes nas oitavas está errado e foi adiado)
- [x] 3 Venda de jogadores para a CPU pelo valor de mercado (versão simples atual; ver direção do mercado estilo FIFA abaixo)
- [ ] 3.1 Propostas da CPU na janela (transferência e empréstimo) + sinalizar vender/emprestar aumenta as chances
- [ ] 3.2 Valor volátil da proposta (idade, momento atual, tempo de contrato — não só o valor de mercado)
- [ ] 3.3 Negociação por mensagens com os clubes (contraproposta)
- [x] 4 Empréstimos (6/12/24 meses, com opção de compra acertada; devolução no vencimento) — metas de contratação obrigatória ficam para o futuro, ver decisões
- [x] 5 Finanças (receitas/despesas por partida, folha salarial)
- [x] 6 Patrocínios/premiação (patrocínio mensal por reputação junto da folha; prêmio de campeão/vice de liga na virada e da Copa na final) — **distribuição será revista, ver decisão abaixo**
- [ ] 7 Negociação com IA (contraproposta) — absorvido pelo 3.3
- [x] 8 Tela de finanças (aba no topo: saldo em caixa, receitas/despesas, orçamento de transferências, resumo por categoria e lançamentos recentes — já no tema preto/amarelo)
- [x] 9 Integração mercado × elenco/escalação (contratado entra no elenco e sai do vendedor; vendido/emprestado sai da origem; escalação salva com quem saiu remonta automática; jogador emprestado não pode ser transferido no meio do empréstimo)
- [x] 10 Calibração econômica (valores/salários/orçamentos) — salário sugerido 0,5%/mês; orçamento inicial recalibrado com piso; teste de calibração contra o pack
- [x] 11 Revisão final do Marco 4 (varredura sem TODOs/restos no código do marco; lista de uniformização visual abaixo)

## Marco 5 — Uniformização visual ✅ concluído (3 passos)

Esboços do Leonardo (14/12/2026) adaptados ao que o jogo modela hoje: sem escudo/foto/cidade no pack (clube = sigla nas cores do pack; jogador = número da vaga/OVR), GER = OVR.

- [x] 1 Seleção de clube, escalação e elenco no tema (lista + ficha do clube; campo de escalação clicável + banco + ficha GER/atributos; elenco com prévia lateral e detalhe uniformizado; fundo da página do `App` no `TEMA.fundo`)
- [x] 2 Menus da partida no tema: pausa e intervalo são o mesmo menu (placar + Continuar/Estatísticas/Tática e Escalação); goleiro expulso e lesão abrem o painel de substituição com aviso no topo; resultado e tela da partida no tema. Mercado ganhou o topo com abas (`TopoNavegacao`)
- [x] 3 Navegação uniforme no restante (topo com abas em elenco, detalhe e escalação; todas as telas do jogo agora compartilham a mesma barra superior)

## Marco 6 — Longevidade e distribuição 🔶 em andamento (5 passos)

- [x] 1 Continuar carreira e seleção de slots (tela inicial com os 3 slots: continuar, novo jogo no slot escolhido e apagar com confirmação; antes o app sempre recomeçava no slot 1)
- [x] 2 Saves corrompidos e erros amigáveis (slot quebrado isolado na listagem com aviso + apagar; falha ao carregar vira mensagem clara sem jargão de banco)
- [ ] 3 Base de packs por país real (decisões do Leonardo, 14/12/2026: países reais já, os 4 formatos — turno/returno, turno único, grupos+mata-mata, playoffs MLS/Liga MX —, gerador por configuração, nomes/cores reais dos clubes, divisões ilimitadas parametrizáveis, ligas antes das copas). Em passos: 3a núcleo do molde/gerador ✅ (`src/core/pack/molde-competicao.ts`: formato, divisões ilimitadas com sobem/descem conferindo entre vizinhas, grupos/playoffs validados, geração determinística de pack válido); 3b Brasil real (A/B/C ✅ com clubes/siglas/cores reais das séries de 2026 conferidas via CBF/Wikipédia; pack gerado `src/packs/pack-brasil.json` via `npm run gerar-pack -- --pais brasil 1`, app ainda no pack de desenvolvimento até a troca oficial) + 3b2 Série D real (96 clubes, 16 grupos × formato grupos-mata-mata — relação completa da CBF); 3c Inglaterra e demais ligas turno/returno; 3d formatos especiais como configuração (motor de calendário deles vem depois); 3e copas nacionais/continentais sobre a mesma base. O formato da competição vive na configuração do gerador por ora (pacote JSON v1 segue só tipo/nível); entra no schema quando o motor suportar o formato.
- [ ] 4 Empacotamento e distribuição (bundle Tauri, ícone/instalador, build de release conferida)
- [ ] 5 Revisão final e release do Marco 6

## Marco 8 — Sistema de Packs de Dados 🔶 em andamento (8 tasks; 8.1 ✅ concluída em 18/12/2026)

**Objetivo:** preparar o jogo para receber Data Packs externos (países, competições, clubes, estádios, jogadores/elencos) por um processo padronizado, validado e seguro — sem implementar cada competição no código. Primeiro objetivo prático: pack piloto brasileiro completo. Base: `Documentação/AUDITORIA_PRE_MARCO_8.md` (diagnóstico com evidências; este bloco é o plano derivado dele) e `Documentação/CONTRATO_DE_DADOS_PACK.md` (contrato fechado na 8.1). **Próxima task: 8.2A (identidade básica dos clubes — país/cidade/estádios, migração 012) ou 8.5-início (orquestrador do importador), em paralelo se preferir.**

**Decisões aprovadas (Leonardo, 18/12/2026):** (1) manter ids numéricos locais do SQLite + **ids externos estáveis com namespace** (`club:brasil:flamengo`; jogadores com identidade própria, sem depender de nacionalidade/clube; nunca nome como id); (2) manifesto por pack com id/versão/dependências; save registra pack+versão da criação; **packs só na criação de carreira** nesta etapa (sem update em saves existentes); (3) formato híbrido — CSV para dados tabulares/relacionais, JSON para manifesto e estruturas hierárquicas (elencos/atributos/contratos/configurações), tudo pelo mesmo pipeline de validação/importação; (4) estádios como entidade/tabela própria com id estável e relação com clubes (não texto no clube); (5) inscrição de competições derivada de elenco+vínculo no início, **com verificação obrigatória no piloto**: se o regulamento brasileiro exigir inscrição/limites (idade, estrangeiros, tamanho de elenco por competição), modelar a inscrição explicitamente antes de concluir a 8.2A/8.3 — decisão registrada na task, não presumida; (6) piloto com competições/clubes/estádios reais e **jogadores gerados proceduralmente** (elencos completos, posições/atributos por nível do clube), preservando identidade para troca futura por reais; registrar proveniência; sem escudos/fotos/bases de terceiros sem direito verificado.

**Circularidade resolvida:** a auditoria achou dependência clube↔participações (divisão do clube depende das participações, que dependem do clube existir). A sequência quebra o ciclo: **8.2A** cadastra a identidade permanente do clube **sem** divisão como propriedade; **8.3** cria o consumo real das participações/regras; **8.2B** deriva divisão/situação esportiva e histórico **das participações** (nunca de campo mutável).

### 8.1 Contrato de dados e identidade externa ✅ concluída (18/12/2026, em 3 passos: 8.1a contrato/manifesto/códigos, 8.1b migração 011 + repositórios, 8.1c registro do pack + recusa por código)

- Objetivo: contrato único versionado do pack (formato de arquivos, manifesto, namespaces/ids externos, FKs, obrigatoriedade, compatibilidade) + suporte no banco ao id externo.
- Escopo: documento do contrato em `Documentação/` (ou `packs/README`), manifesto v1 (id, versão, nome, dependências, checksum), colunas `codigo` únicas em clubes/jogadores (+ competição se o piloto exigir), tabela `packs_aplicados` (pack, versão, data, slot), schema do pack evoluindo sem quebrar formato 1/2.
- Arquivos: `src/core/pack/schema-pack.ts`, `molde-competicao.ts`, `src/core/modelos/{clube,jogador,competicao}.ts`, migração 011, `data/competitions/README.md`.
- Dependências: nenhuma. Subtasks: [x] contrato escrito ✅ (`Documentação/CONTRATO_DE_DADOS_PACK.md`: formatos de entrada, manifesto v1, códigos externos, compatibilidade, verificação de inscrição do piloto) · [x] manifesto tipado ✅ (`src/core/pack/manifesto-pack.ts`: id `pack:<pais>:<slug>`, versão semântica, dependências sem autoreferência/repetição, checksum sha256 opcional — campo opcional no `packSchema`) · [x] colunas de código + registo de packs aplicados ✅ (8.1b: migração 011 — `codigo` TEXT nullable com índice único parcial em `clubes`/`jogadores` + tabela `packs_aplicados` com PK; modelos `Clube`/`Jogador` com `codigo?`; repositórios ganham `buscarPorCodigo`; `criarPackRepositorio` (fábrica) registra/lê `packs_aplicados`; importador grava o código quando o pack traz; `packs_aplicados` na limpeza de slot; testes de migração sobre populado, código duplicado rejeitado no banco e pack antigo com colunas nulas) · [x] convenções ✅ (`src/core/pack/codigo-externo.ts`: clube `club:<pais>:<slug>`, jogador `player:<slug>` com identidade própria sem clube/país no código, slug NFC/minúsculas; duplicidade de código no mesmo pack vira erro do schema) · [x] compatibilidade ✅ (formato 1/2 sem `manifesto`/`codigo` seguem importando — colunas nulas, provado por teste; save antigo migra — teste da 011 sobre banco populado com dados intactos; idempotência ponta a ponta: `importarPackNoBanco` recusa por nome de competição **e** por `codigo` de clube/jogador já existente — pack só entra na criação, update sobre carreira não é suportado). Fechamento 8.1c: registro do manifesto em `packs_aplicados` dentro do `importarPackNoBanco` (cobre `novoJogo`/`iniciarCarreira`/`recomecarJogo`, que passam por ele); `VERSAO_SCHEMA` = 11 (saves antigos, versão 3, continuam carregando).
- Aceitação: mesmo pack importado 2× não duplica; save nasce registrando pack+versão; suíte verde com banco populado antigo migrado. Testes: migração sobre populado, idempotência por código, pack antigo importando.

### 8.2A Identidade básica dos clubes 🔶 em andamento (passo 1 ✅ 18/12/2026 — banco/modelo/repositório; passo 2 pendente — pack/importador)

- Objetivo: dados permanentes do clube — nome/identificação, país, cidade/região, estádio (tabela própria), cores/sigla/reputação — **sem** divisão como propriedade.
- Escopo: migração (colunas de país/cidade em `clubes`, tabela `estadios` + FK do clube), modelo/repositório, importador de clubes+estádios, leitura na seleção de clube/elenco (sem reconstruir telas). **Passo 1 ✅ (migração 012 registrada nos 3 lugares: `clubes.pais_id` FK→`paises`, `clubes.cidade`, `clubes.estadio_id` FK→`estadios`; tabela `estadios` com id TEXT = código externo de pack, reusável por N clubes — o vínculo aponta DE clubes PARA estadios; modelo `Estadio` novo, `Clube` com `paisId`/`cidade`/`estadioId` opcionais; `criarEstadioRepositorio` (inserir idempotente/buscarPorId/buscarDoClube/listar); `clubeRepositorio.inserir` persiste a identidade e ganhou o parâmetro `banco` opcional que faltava; `estadios` na limpeza de slot depois de `clubes`; testes de migração sobre populado, FKs, arena compartilhada por 2 clubes e CRUD.)** Falta no passo 2: pack schema (cidade/estádio no clube, aditivo), importador gravando país/cidade/estádios, leitura na seleção de clube.
- Arquivos: `src/core/modelos/clube.ts`, `src/data/repositorios/clube-repositorio.ts`, `importador-pack.ts`/`importador-catalogo.ts`, migração 012.
- Dependências: 8.1. Paralelo: independente de 8.3 (só consome o contrato). ~~Verificação do piloto (§2.5 das decisões): levantar se Série A/B/C/D, Copa do Brasil e estaduais exigem lista de inscrição/limites — se sim, a modelagem entra aqui/8.3 antes de concluir.~~ **Resolvida pela decisão do 18/12/2026 (ver "Decisões e pendências"): limite global único de elenco (proposta: teto 30, piso 18), sem inscrição por competição — nada a modelar de inscrição aqui/8.3.**
- Aceitação: clube sem competição é representável; estádio consultável por id; importação de clubes do piloto sem competição definida. Testes: CRUD por código externo, FK estádio×clube, importação idempotente.

### 8.3 Participações e regras por temporada (consumo real)

- Objetivo: `participacoes` e `regras_*` deixam de ser só estrutura: abertura escreve participações; regras do catálogo viram linhas por temporada (congeladas); serviços leem delas.
- Escopo: gravar participações (clube×competição×temporada×etapa/grupo) na abertura; materializar regras (desempate/acesso/classificação/premiação) por temporada a partir do catálogo/`etapas_json`; classificação por regras e acessos lendo `regras_*` com fallback legado documentado; `listarIdsDosClubes` e virada passando a ler participações (mantendo `clubes.competicao_id` como atalho de leitura até a 8.2B).
- Arquivos: `src/data/servico-temporada.ts`, `servico-virada.ts`, `acesso-rebaixamento.ts`, `classificacao-da-temporada.ts`, `importador-catalogo.ts`, repositórios de regras (novos, padrão fábrica).
- Dependências: 8.1, 8.2A. Aceitação: clube em liga+copa+continental simultâneas com pendências detectadas nas três; regras divergindo do legado produzem efeito observável em teste; reabrir temporada não duplica participação. Testes: integração multi-competição com regras de banco.

### 8.2B Histórico esportivo dos clubes

- Objetivo: completar o histórico — divisão/situação derivadas das participações (temporada a temporada), nunca de campo mutável; `competicao_id` aposentado como fonte de verdade (migração dos dados atuais para participações).
- Escopo: leitura da divisão vigente = última participação de liga; consulta de histórico por clube (divisões/títulos por temporada); virada escreve participação nova em vez de UPDATE destrutivo.
- Arquivos: `servico-virada.ts`, `acesso-rebaixamento.ts`, repositórios de clube/participação, (telas só consomem o derivado).
- Dependências: 8.3 (consome participações reais). Aceitação: após virada, divisão anterior continua consultável; clube sem participação na temporada seguinte aparece sem divisão (não some). Testes: virada com histórico e regressão do acesso/rebaixamento atual.

### 8.4 Abertura de temporadas por formato

- Objetivo: abrir cada competição pelo seu motor — grupos não viram pontos corridos globais, playoffs respeitam etapas, eliminatórias seguem a configuração, especiais não viram round-robin.
- Escopo: `iniciarTemporada` despacha por `formatoId`/etapas (grupos via `grupos.ts`, playoffs via `playoffs.ts`+chave, suíço via `suico.ts` na geração progressiva); tela lê grupos/playoffs do banco (não reconstituídos por seed).
- Arquivos: `servico-temporada.ts`, `servico-avanco.ts`, `servico-copa-generica*.ts`, `agrupar-resultados.ts`, `CompeticoesTela.tsx`.
- Dependências: 8.3. Catálogo ≠ implementado: manter a distinção do catálogo de formatos (64 catalogados; implementado/parcial/pendente por formato, sem promover por documentação).
- Aceitação: liga de grupos gera só confrontos intra-grupo; híbrido liga+playoffs agenda a fase final; suíço gera rodadas por pareamento; contagens conferidas por formato em teste. Testes: abertura por formato com contagem de partidas/rodadas.

### 8.5 Importador e validador único de packs

- Objetivo: pipeline único — manifesto → estrutura → arquivos → ids → relacionamentos → staging → aplicação segura → relatório (arquivo/linha/campo/motivo). Erro não deixa dado parcial; reproduzível e sem duplicações.
- Escopo: reutilizar `packSchema`, `analisarCsv`/`montarCatalogoDeDados`, `importarPackNoBanco` e `importarCatalogoNoBanco` como validadores/importadores especializados por entidade sob um orquestrador; staging em memória/tabelas temporárias ou validação completa antes de aplicar + slot limpo (criação) como fronteira transacional atual; registro da versão aplicada.
- Arquivos: novos em `src/data/` (orquestrador) + `src/core/pack/`, CLIs em `scripts/`.
- Dependências: 8.1 (contrato). Paralelo: pode evoluir em paralelo a 8.2A/8.3 sobre o contrato fechado. Aceitação: pack inválido no meio não altera o banco (teste); duplicado por código externo detectado; relatório aponta arquivo/linha/campo. Testes: cada estágio + idempotência ponta a ponta.

### 8.6 Mercado e contratos

- Objetivo: fechar as pendências da auditoria — jogador livre ao fim do contrato, renovação, histórico consultável de transferências.
- Escopo: fluxo de expiração (contrato vencido → livre, fora de elenco/escalação), renovação (novo contrato no mesmo clube sem recriar jogador), listagem de histórico a partir dos contratos inativos (sem nova tabela se bastar).
- Arquivos: `servico-mercado.ts`, `repositorios/contrato-repositorio.ts`, detalhe do jogador.
- Dependências: nenhuma de dados (8.1 só para registrar pack); pode andar em paralelo a 8.2A–8.4. Aceitação: livre não aparece em elenco; renovar mantém identidade/histórico; histórico ordenado consultável. Testes: expiração, renovação, transferência seguida de consulta.

### 8.7 Desempenho e carregamento sob demanda

- Objetivo: eliminar os gargalos verificados — sem otimização especulativa.
- Escopo: cache de escalações/elencos por rodada/temporada no avanço (hoje `jogarRodada` cacheia por rodada; copa genérica relê por partida); caminho rápido sem releitura desnecessária; tela de competições carregando por competição sob demanda (hoje monta todas a cada abertura).
- Arquivos: `servico-rodada.ts`, `servico-copa-generica.ts`, `servico-avanco.ts`, `App.tsx` (`abrirCompeticoes`).
- Dependências: 8.3/8.4 para medir no piloto; a instrumentação pode começar antes. Aceitação: avanço do ano do piloto dentro do orçamento do teste de desempenho (baseline: suíte atual); abertura da tela não monta competições não selecionadas. Testes: orçamento de tempo/contagens no teste de integração.

### 8.8 Pack piloto brasileiro

- Objetivo: primeiro pack completo e funcional (país, divisões nacionais profissionais comprovadas, 1ª divisão dos estaduais com fonte, copas nacional/regional aplicáveis, clubes, estádios, elencos gerados, contratos/inscrições) validando o fluxo inteiro até salvar/carregar carreira.
- Escopo: cadastro em `data/competitions/` + pack gerado a partir do contrato da 8.1; Série D só com a relação completa da CBF (96 clubes/16 grupos); este marco **não** exige o mundo — exige o piloto expansível.
- Arquivos: `data/competitions/*.csv`, `src/core/pack/paises/brasil.ts`, `src/packs/pack-brasil.json` (regenerado).
- Dependências: 8.1–8.7 (validação final). Aceitação: importar em slot limpo → abrir temporada → jogar/avançar ano com liga(s)+copa(s) → salvar/carregar coerente; relatório de validação sem erros; divergências de regra viram pendência registrada, nunca chute.

**Sequência e paralelismo:** 8.1 → (8.2A ∥ 8.5-início) → 8.3 → 8.2B → 8.4 → 8.8; 8.6 independente (paralela a qualquer ponto após 8.1); 8.7 mede sobre 8.3/8.4 e fecha no piloto. **Pendências do Marco 6 que bloqueiam o Marco 8:** apenas o cadastro da Série D (3b2 — entra no piloto 8.8, não bloqueia 8.1–8.7); empacotamento (passo 4) e revisão final (passo 5) **não** bloqueiam — seguem como pós-Marco 8. Status honesto por camada: implementado (motores/catálogo), parcial (abertura por formato, regras no banco, Copa genérica) e futuro (contrato/ids externos, estádios, importador único, piloto completo) — nada marcado como concluído por antecipação.

## Marco 7 — Sistema Mundial de Competições de Futebol ✅ concluído (9 tasks)

**Objetivo:** transformar o sistema atual (liga turno/returno + Copa simplificada) em infraestrutura genérica orientada a dados: competições definidas por configuração (formatos, etapas, grupos, regras, vagas, premiação), executáveis por mecanismos reutilizáveis — sem lógica por campeonato no código. Referência funcional obrigatória: `Documentação/documentacao_competicoes_futebol_profissional.md` (cadastro por confederação, modelo de dados recomendado §8, lacunas §9) e `Documentação/catalogo_formatos_ligas_copas_futebol.md` (15 formatos de liga, 18 de copa, híbridos, playoffs, especiais, regras de disputa §7, modelo §11). Diagnóstico prévio: `Documentação/levantamento-tecnico-projeto.md`. Regras do marco: não inventar regra sem fonte, não eliminar formato documentado, formatos semelhantes preservam diferenças regulamentares, pendências registradas como pendentes (com status de verificação), determinismo por seeds preservado.

**Decisões arquiteturais iniciais:** competição = sequência de etapas configuráveis (recomendação do catálogo §11.7 — mecanismos combináveis, não um motor por campeonato); dados (CSV/JSON relacionados com ids estáveis, task 7.7) separados do catálogo de formatos (7.2); preservar engine de partida, seeds, `registrarResultado` retry-safe, mercado/finanças, navegação/tema e padrões de teste sem alteração injustificada.

### 7.1 Fundação e modelo de dados

- Objetivo: base para representar país/confederação/competição/etapas/grupos/regras/participações e temporadas com datas próprias — resolvendo o vínculo único `clubes.competicao_id` (clube em liga + copa + continental ao mesmo tempo) sem perder a divisão nacional atual.
- Subtasks: [x] modelos puros em `src/core/competicoes/mundial.ts` ✅ (países/confederações, competição generalizada com formato/país/confederação/status de verificação, temporada com datas próprias e fonte do regulamento, etapas, grupos, participação por competição/temporada/etapa — substitui o vínculo único `clubes.competicao_id` —, regras de classificação/acesso/desempate/premiação; ids estáveis string do catálogo, mapeamento para ids numéricos do banco é camada de `data` na 7.8) · [x] schema de pack v2 ✅ (formato 2 aditivo e retrocompatível: confederações/países no topo, competição com id/formato/país/confederação/organizador/etapas+grupos opcionais) · [x] migração 009 ✅ (tabelas `confederacoes`, `paises`, `etapas`, `grupos`, `participacoes`, `regras_*`; colunas novas em `competicoes`/`temporadas` com backfill nome/datas; registrada nos 3 lugares) · [x] testes de integridade/compatibilidade (formato 1 segue válido; migração 009 sobre banco populado) — falta ligar o importador aos campos novos (7.7/7.8). Revisão dos modelos atuais: ver `Documentação/levantamento-tecnico-projeto.md` §§4–5.
- Arquivos: `src/core/modelos/{competicao,temporada,clube,partida}.ts`, `src/core/pack/schema-pack.ts`, `src/data/repositorios/{competicao,temporada,clube}-repositorio.ts`, `src-tauri/migrations/`, `src/data/banco-de-teste.ts`.
- Dependências: nenhuma (fundação). Critérios: modelo expressa liga+copa+continental simultâneas do mesmo clube; packs atuais seguem válidos; testes de integridade verdes.

### 7.2 Catálogo de formatos

- Objetivo: taxonomia dos dois documentos como dados validados (id estável por formato), distinguindo mecanismos independentes de combinações e parâmetros por formato.
- Subtasks: [x] extrair os 15 formatos de liga + 18 de copa + 10 híbridos + 9 playoffs/repescagens/play-in + 12 especiais ✅ (`src/core/competicoes/catalogo-formatos.ts`, 64 entradas — regras de disputa do §7 entram como parâmetros das etapas na 7.3/7.6) · [x] ids estáveis por formato + mecanismos da tabela §11.6 (+`ladder`/`challenge_system` do §6), formatos parecidos preservados como entradas distintas · [x] parâmetros obrigatórios por formato validados (`validarParametrosDeFormato`) · [x] status por formato: só `liga-turno-returno` implementado; turno-único e copas atuais parciais (justificativas no catálogo); resto pendente com justificativa apontando a task do motor — nenhum formato some nem fica pendente sem motivo registrado.
- Arquivos: `src/core/competicoes/` (novo catálogo), `src/core/pack/molde-competicao.ts` (evolui para consumir o catálogo), `Documentação/` (fonte).
- Dependências: 7.1 (tipos). Critérios: todo formato documentado tem id, parâmetros e status explícito; validação rejeita configuração incoerente com erro em PT.

### 7.3 Motores de competição

- Objetivo: mecanismos genéricos executáveis a partir da configuração (nome do campeonato nunca entra no motor): pontos corridos generalizado, turno único, turno e returno, grupos + classificação por grupos, eliminatórias jogo único e ida/volta, entrada escalonada/bye, playoffs e repescagens, suíço, split/conferências, especiais restantes e combinações via etapas (7.1/7.2). Progresso: `gerarRodadas(clubes, turnos)` ✅ em `round-robin.ts` (turnos parametrizáveis, ímpares com folga, 2 turnos idêntico ao legado); grupos ✅ em `grupos.ts` (`sortearGrupos` determinístico por seed com distribuição serpente, `gerarRodadasDeGrupos` sincronizado, `classificacaoDoGrupo`/`classificadosDoGrupo`/`melhoresColocadosPorPosicao` — formatos de grupo do catálogo viraram "parcial"); falta ligar o formato ao calendário/serviços (7.8) e os demais mecanismos (playoffs, suíço, especiais). Eliminatórias genéricas ✅ em `eliminatorias.ts` (chave semeada, entrada escalonada por byes, jogo único/ida-volta, final neutra opcional, reaproveitando agregado/pênaltis de `mata-mata.ts`); copas do catálogo seguem "parcial" até a integração da 7.6. Playoffs/play-in ✅ em `playoffs.ts` (diretos + play-in jogo único com mando da melhor semente, chave principal semeada, playoff de vagas em cruzamento olímpico — formatos de playoff/híbridos com playoffs viraram "parcial"). Suíço ✅ em `suico.ts` (pareamento rodada a rodada sem repetir adversário, mando por equilíbrio, classificação comum; formatos suíço/fase-de-liga viraram "parcial"). Especiais ✅ em `especiais.ts` (série melhor-de-N sem contar empates, escada com alcance configurável, desafio ao campeão via confronto comum, vantagem esportiva expressa — avanço em empate sem pênaltis; conferências viraram "parcial" via mecanismo de grupos, atribuição por conferência é dado do catálogo). Restam na 7.3 só combinações que dependem de progressão entre etapas (7.5) e dos motores de fases encadeadas.
- Arquivos: `src/core/competicoes/{round-robin,classificacao}.ts`, `src/core/copa/{mata-mata,chaveamento}.ts` (reuso onde couber), novos módulos por mecanismo em `src/core/`.
- Dependências: 7.1, 7.2. Critérios: cada mecanismo com testes (par/ímpar de participantes, ida/volta, mando); nenhuma limitação atual (só turno/returno, tabela única) presumida.

### 7.4 Calendário e orquestração mundial

- Objetivo: calendário configurável por competição (datas de início/fim, dias de jogo, temporadas cruzando anos, fases/playoffs com datas próprias), competições simultâneas com resolução de conflitos do clube, e avanço generalizado orquestrando eventos de todas as competições relevantes do clube do jogador (sem pendência incompatível).
- Arquivos: `src/core/calendario/calendario-temporada.ts`, `src/data/servico-avanco.ts`, `servico-temporada.ts`, `servico-rodada.ts`, `servico-carreira.ts`. Progresso: núcleo configurável ✅ em `calendario-mundial.ts` (janela própria, dia da semana/intervalo, datas excluídas com deslize, temporadas cruzando anos, fusão de eventos multi-competição, próximo evento e conflitos de data do mesmo clube); falta plugar nos serviços (integração na 7.8 mantém o avanço atual até lá).
- Dependências: 7.1, 7.3. Critérios: teste de temporada com múltiplas competições simultâneas e calendário cruzando anos.

### 7.5 Classificação, vagas e progressão

- Objetivo: regulamentos genéricos configuráveis — desempates ordenados por etapa (confronto direto/agregados completos, cartões e sorteio por seed onde o regulamento mandar), classificação por posição/grupo/ranking/convite, progressão entre etapas, promoção/rebaixamento configuráveis (diretos e por playoff/play-in de acesso/permanência, sem quantidades fixas), vagas continentais e por título, resolução de duplicadas com redistribuição por prioridade e trilha de auditoria, premiação por posição e por fase. Virada idempotente.
- Arquivos: `src/core/competicoes/classificacao.ts`, `src/data/acesso-rebaixamento.ts`, `servico-virada.ts`, `servico-financas.ts`, `core/financas/receitas.ts`. Progresso (núcleo puro): `calcularClassificacaoPorRegras` ✅ (lista ordenada de critérios incl. confronto direto em mini-tabela, gols fora, cartões, coeficiente e sorteio por seed; função legada intacta), `acessosERebaixamentos` por regra ✅ (`acesso.ts`), `resolverVagas` com absorção/redistribuição ✅ (`vagas.ts`), premiação por posição e acumulada por fase ✅ (`receitas.ts`); falta plugar regras reais nas tabelas/acessos/vagas dos serviços (integração na 7.8, com a virada atual migrando para a regra configurável).
- Dependências: 7.1–7.4. Critérios: testes de vagas duplicadas, playoffs de acesso (ex.: Série B brasileira atual), redistribuição e virada repetida sem duplicar efeito.

### 7.6 Sistema genérico de copas

- Objetivo: substituir a Copa especial atual por copas definidas por dados/etapas (participantes variados, entrada escalonada, sorteios determinísticos, mando/campo neutro, jogo único e ida/volta, prorrogação/pênaltis conforme regulamento, formatos híbridos, progressão automática, premiação) — reaproveitando `mata-mata.ts`, **sem transportar a matemática errada dos 30 clubes nas "oitavas"**.
- Arquivos: `src/core/copa/`, `src/data/servico-copa*.ts`, `src/ui/competicoes/agrupar-resultados.ts`. Progresso: serviço genérico ✅ (`servico-copa-generica.ts`: chave por configuração — formatos por fase, entrada escalonada com byes fechando a matemática para qualquer total, datas por fase/perna, pendência do treinador, finanças por partida, progressão automática até o campeão; teste ponta a ponta com 5 clubes). Abertura já trocada na 7.8 (parte 3): `abrirCopaDoAno` usa o serviço genérico com a configuração em `servico-copa-generica-config.ts` (40 clubes, Série A com byes, preliminar em jogo único, fases seguintes ida/volta, final neutra — matemática fechada); o **jogo das fases no avanço usa o serviço genérico** desde o fechamento da 7.8 (`ehCopaGenerica` decide por temporada; saves da chave antiga seguem pelo legado), e a tela deriva nomes de fase do tamanho da chave. A chave antiga de 30 nas "oitavas" não é mais criada nem jogada em temporadas novas.
- Dependências: 7.1–7.5. Critérios: copa piloto (Brasil) fecha a matemática em qualquer nº de participantes; tela de competições mostra a chave do modelo novo.

### 7.7 Catálogo de competições e arquivos CSV

- Objetivo: dados externos relacionais em `data/competitions/` (arquivos separados, ids estáveis, chaves claras; JSON associado quando a hierarquia pedir): `countries`, `confederations`, `competition_formats`, `competitions`, `competition_stages`, `competition_groups`, `competition_rules`, `qualification_rules`, `promotion_relegation_rules`, `tie_break_rules`, `prize_rules` (+ clubes/participantes conforme 7.1). Catálogo de formatos (7.2) ≠ catálogo de competições (7.7): um formato serve a centenas de competições.
- Subtasks: [ ] esquema de cada arquivo + PKs/FKs · [ ] importador com validação referencial e de regras, erros em PT · [ ] anti-duplicados · [ ] versionamento dos dados · [ ] documentação dos arquivos · [ ] converter cadastros documentados (continentais já verificadas; nacionais via checklist §9.3 do doc principal, marcando `verified/not_published/not_applicable/pending_verification`) · [ ] pendentes explícitas, sem inventar dados.
- Arquivos: `data/competitions/`, importador em `src/core/pack/` ou `src/data/`, CLI em `scripts/`. Progresso: estrutura ✅ (`data/competitions/` com os 10 arquivos + README de esquema; 211 países e 6 confederações das listas do documento; `competition_formats.csv` gerado do catálogo em código, fonte única; pilotos Brasil A/B/C, Libertadores (etapas/grupos) e Recopa com pendências marcadas onde o documento não consolidou); parser/validador referencial ✅ em `src/core/competicoes/catalogo-dados.ts` (PK/FK/enums/inteiros com erros em PT; teste lê os arquivos reais). Importador para o banco ✅ (`src/data/importador-catalogo.ts`: confederações/países, competições com campos mundiais e etapas anexadas ao `etapas_json` — idempotente). Falta: Série D (3b2) e demais países via checklist do documento.
- Dependências: 7.1, 7.2 (esquema); pilotos de 7.8 validam antes da escala. Critérios: integridade referencial testada; nenhum registro sem fonte/pendência marcada.

### 7.8 Integração com o jogo

- Objetivo: ligar o sistema novo ao fluxo existente sem reconstruir telas: carreira/seleção de clubes, abertura de temporadas, avanço, simulação rápida e partidas 2D, classificação/resultados, mercado/finanças, virada, tela de competições multi-formato (preservando navegação/tema) e carregamento sob demanda (só o entorno do clube do jogador simula detalhado — estratégia de desempenho da §6 do pedido do marco, com cache de escalações e persistência sem duplicar).
- Arquivos: `src/App.tsx`, `src/data/servico-{carreira,temporada,avanco,rodada,copa-jogo,mercado,financas}.ts`, `src/ui/competicoes/`. Progresso (parte 1): importador persiste formato/país/confederação e `etapas_json` (migração 010); `gerarPackDePais` emite formato 2 (Brasil regenerado); abertura/recarga de temporada monta rodadas pelo formato (turno único real na Série C: 190 partidas vs 380 da Série A) e materializa etapas/grupos por temporada. Falta: Copa genérica no fluxo, importador do catálogo CSV e tela multi-formato. Avanço multi-competição (parte 2) ✅: `partidaPendenteEmQualquerCompeticao` varre todas as competições do ano (ligas + copas) pela pendência mais cedo — bloqueia o avanço, aponta o próximo compromisso e é o que a tela principal lê via `partidaPendenteDaCarreira`. Copa no avanço (parte 3) ✅: fases jogadas pelo serviço genérico (`ehCopaGenerica` por temporada; legado só para saves antigos). Importador do catálogo ✅. Tela multi-formato (parte 2) ✅: `secaoDaCompeticao` decide tabela/grupos/playoffs/chave/suíço pelo formato; seções de grupos (com tabela parcial) e de playoffs montadas de `agrupar-resultados.ts` e exibidas em `CompeticoesTela` sem reconstruir o resto; o `App` preenche `secao/grupos/playoffs` a partir das partidas e do formato. Resta o cadastro amplo de países.
- Dependências: 7.1–7.7 (pilotos). Critérios: carreira completa com múltiplas competições simultâneas; saves atuais continuam funcionais.

### 7.9 Validação, desempenho e conclusão

- Objetivo: fechar o marco com evidência: todos os mecanismos testados; par/ímpar de participantes; temporadas completas; competições simultâneas; promoção/rebaixamento; vagas continentais e duplicadas; calendário cruzando anos; salvar/carregar; integridade dos CSVs; desempenho de avanços em catálogo representativo de grande escala com limites/estratégia de simulação mundial; lint/typecheck/testes verdes; documentação técnica, `MARCOS.md` e `AGENTS.md` atualizados; pendências restantes registradas.
- Dependências: 7.1–7.8. Progresso: mecanismos testados par/ímpar ✅ (rodadas/grupos/eliminatórias/playoffs), temporadas completas atuais ✅, simultâneas via pendência multi-competição ✅, integridade dos CSVs ✅, desempenho de geração em escala ✅ (42.800 partidas geradas em <5s no teste); salvar/carregar intactos ✅. Pendências formais: formatos especiais restantes como _parcial/pendente_ justificados no catálogo; cadastro amplo de países e Série D; UI multi-formato completa. Critérios gerais do marco: 12 dos 14 atendidos e verificados (formatos catalogados com status justificado; competições montadas de dados externos; múltiplas etapas; clube em várias competições; calendários variados incl. cruzando anos; progressão/vagas; promoção configurável; copas sem lógica por campeonato — chave antiga de 30 nas "oitavas" aposenta; avanço multi-competição; interface com seções por formato; saves funcionais; regressão verde; desempenho em escala validado). **Abertos, registrados como pendências:** cadastro amplo de países (Série D brasileira e demais via checklist do documento) e formatos ainda _parciais_ do catálogo (combinações que dependem de progressão entre etapas completa). Teste de integração final: `src/data/integracao-mundial.test.ts` (temporada com 2 ligas + Copa genérica juntas, ano inteiro). Revisão independente pós-fechamento corrigiu: limpeza do slot com as tabelas do sistema mundial; marcadores de bye fora de pendência/`proximaRodadaPendente`; cascata da Copa respeitando a janela do avanço (sem antecipar fases futuras); final genérica com status + premiação; nomes de grupo por `clubeId`; play-in par obrigatório; pontos configuráveis na classificação por regras; detecção legado/genérico pelo marcador. Pendência conhecida registrada: formatos `grupos-mata-mata`/`playoffs` ainda abrem como round-robin global na temporada (motor de grupos/playoffs existe em core; ligar à abertura é trabalho seguinte, junto do cadastro amplo).

**Países/formados piloto (ordem de validação, não limite):** Brasil (A/B existentes + demais divisões da 3b/3b2 do Marco 6 + copa nacional), uma liga europeia de calendário cruzado + sua copa nacional, um exemplo norte-americano de grupos/conferências/playoffs (MLS/Liga MX conforme documento), e uma continental multi-etapas (Libertadores 2026 documentada: preliminares + 8 grupos + mata-mata ida/volta + final única, com terceiros dos grupos indo à Sudamericana).

**Relação com o Marco 6:** o passo 3 (base de packs) alimenta 7.7 (molde em `molde-competicao.ts` e Brasil A/B/C já existem; Série D 3b2 e demais países entram como catálogo); os passos 4–5 do Marco 6 (empacotamento/revisão) ficam para depois dos pilotos, sem bloquear o 7.1.

## Decisões e pendências registradas

- **Limite global de elenco (decisão do Leonardo, 18/12/2026 — arquitetura aprovada, número proposto pendente de confirmação)**: o jogo terá **um** limite global de jogadores por clube, válido para qualquer competição disputada — **sem** listas A/B, sem inscrição por campeonato, sem restrições de idade/nacionalidade/partidas para transferência (salvo mecânica essencial). Jogadores do elenco participam das competições do clube respeitando as regras gerais (suspensões, lesões, escalação). **Configuração única global** (uma constante em core como ponto de verdade; nunca valores por competição no pack/banco). **Proposta de valores**: teto **30** (folga de 50% sobre o padrão gerado de 20; alinhado a plantéis reais 25–33 e ao maior limite de inscrição simulável, Libertadores 30) e piso **18** (pack mínimo histórico; 11 titulares + 7 reservas). Levantamento regulatório segue, mas só para o que afeta a simulação. Quando implementar (não estava no escopo da 8.1), os pontos de mordida são: `fecharContratacao`/empréstimos (bloquear ultrapassar o teto no destino), validação de packs/importador (elenco do pack dentro de 18–30) e UI do mercado (aviso com teto atingido); na 8.6, decidir o destino do excedente (venda/empréstimo sugerido, não expulsão automática).

- **Copa do Brasil — MATEMÁTICA ERRADA, ADIADO (decisão do Leonardo, 13/12/2026)**: hoje a 1ª fase da Série B (10 vencedores) + Série A (20) = **30 clubes nas oitavas**, o que não fecha o mata-mata (oitavas exigem 16). A Copa real (126 clubes, 9 fases) só faz sentido com **todas as divisões nacionais (A, B, C, D) + estaduais**. **Deixar como está por enquanto** (a chave até a final funciona com 30→15→8→4→2 via `confrontosDaProximaFase`, mas o formato está conceitualmente errado). Resolver no futuro, quando as divisões C/D e/ou estaduais existirem: ou (a) todos os clubes nacionais numa chave de 64/128 com bye para os maiores, ou (b) manter o desenho atual só quando houver clubes suficientes para fechar as oitavas em 16.
- **Janela/momento das substituições (Marco 3)**: montáveis a qualquer momento na pausa; executadas na próxima parada (falta, gol, escanteio, bola fora/lateral, intervalo). Tática/formação aplicam na hora, sem confirmar.
- **Disciplina (Marco 3)**: 3 amarelos = 1 jogo de suspensão; vermelho = 2 jogos. Derivada dos eventos (sem tabela nova); quem fica fora cumpre.
- **Lesões (Marco 3)**: chance ~0,11/partida; gravidade sorteada leve 3–7d (60%), moderada 10–21d (30%), grave 28–60d (10%), persistida no evento.
- **Evolução/declínio (Marco 3)**: atualização na virada de temporada; jovem sobe até o potencial com minutagem; veterano (30+) declina (físico > técnico).
- **Moral e fadiga (Marco 3)**: derivadas de minutagem/eventos (sem tabelas novas); fatores pequenos multiplicativos na força (moral 0,85–1,10; fadiga até −12%). Barrinha de energia = 100 − fadiga.
- **Tática (Marco 3)**: sem tática (equilibrada/normais), resultado **idêntico** ao Marco 2 (provado por calibração). CPU tem IA própria; treinador tem a dele (persistida por clube).
- **Mercado (Marco 4)**: orçamento inicial por reputação na importação — **recalibrado no passo 10** (85≈3,75M, 68≈1,63M, 54≈542 mil, piso 150 mil; a fórmula anterior rendia 85≈2M e deixava clube pequeno sem conseguir pagar o jogador médio); valor = OVR² × potencial × idade (pico 27) × reputação do vendedor; salário sugerido ≈ **0,5% do valor/mês** (era 1,2%: a folha sugerida de um elenco grande passava da receita anual de bilheteria+patrocínio). Janela: 1/jan–31/mar e 1/jul–31/ago.
- **Calibração econômica (Marco 4, passo 10)**: teste permanente `src/core/financas/calibracao.test.ts` contra o pack — todo clube nasce com orçamento ≥ valor médio do próprio elenco e com folha (padrão de 5 mil/jogador ou sugerida) + custos de partida abaixo da receita base (bilheteria×19 + patrocínio×12). Valores seguem como base provisória (decisão do Leonardo): refinar para a vida real no futuro, junto da distribuição de premiação por posição/fase.
- **Mercado estilo FIFA (direção do Leonardo, 14/12/2026)**: por enquanto vale a versão simples (jogador propõe compra pelo valor; vende pelo valor de mercado para o maior orçamento). O destino é: na janela, clubes (CPU) fazem **propostas por jogadores** (transferência ou **empréstimo**); o jogador pode **sinalizar vender/emprestar** alguém, aumentando a chance de propostas; o **valor da proposta é volátil** (idade, momento atual — forma/minutagem — e tempo de contrato restantes, não só o valor de mercado); e a **negociação é por mensagens** com os clubes (contraproposta). Passos futuros: 3.1/3.2/3.3 acima (+ empréstimos no passo 4).
- **Empréstimos (Marco 4, passo 4)**: durações 6/12/24 meses; empréstimo **com opção de compra** (valor acertado na hora; no fim, o destino decide comprar pelo valor ou devolver). Durante o empréstimo, o contrato ativo é o do destino. **Regra do valor da opção (Leonardo, 14/12/2026)**: segue a **mesma lógica volátil das transferências** (idade, momento atual — forma/minutagem — e tempo de contrato), não só o valor de mercado — detalhar junto com o passo 3.2. **Sobra de contrato**: não empresta quem tem contrato acabando em ≤ duração do empréstimo; o contrato de origem precisa passar do fim do empréstimo por **pelo menos ~2 meses**. **Decisão futura (não implementar agora)**: metas de contratação/renovação como na vida real — jogadores contratados obrigatoriamente após bater metas do contrato (ex.: nº de jogos/gols). Fica registrado para quando o sistema de metas existir.
- **Finanças (Marco 4, passo 5)**: por partida finalizada (liga e Copa) lança bilheteria do mandante (pela reputação), custo fixo `OPERACIONAL` dos dois clubes e premiação por resultado (vitória 40 mil / empate 15 mil); folha salarial mensal (soma dos contratos ativos) lançada ao cruzar a virada de mês no avanço, idempotente por mês/clube.
- **Patrocínios/premiação (Marco 4, passo 6)**: patrocínio mensal por reputação (base 50 mil em rep. 50) lançado junto da folha ao cruzar o mês (`PATROCINIO`, idempotente); premiação de título idempotente por descrição — ligas na virada (campeão A 2M / B 800 mil, vice metade) e Copa na final (campeão 1,5M, vice metade).
- **Premiação — distribuição futura (decisão do Leonardo, 14/12/2026; substituir a do passo 6)**: (1) na liga, **todos os clubes recebem premiação conforme a posição na tabela** (não só campeão/vice); (2) na Copa, a premiação é **por fase avançada** — o clube recebe a de cada fase que passa, e **quem é eliminado não recebe a prêmio da fase em que caiu** (ex.: eliminado nas quartas recebe até as oitavas, não a das quartas); (3) os **valores atuais são só base provisória** — no futuro, calibrar para valores mais condizentes com a vida real (passo 10). Aplicar quando mexer de novo em `core/financas/receitas.ts`/`servico-virada.ts`/`servico-copa-jogo.ts`.
- **Copa (Marco 4, simplificação aprovada e depois adiada)**: Série B joga a 1ª fase (jogo único), Série A entra nas oitavas — **ver pendência acima** antes de mexer de novo.
- **Visual (Marco 4)**: preto/amarelo (fundo `#0a0a0a`, destaque `#facc15`) em `src/ui/tema.ts`; topo com abas em `src/ui/TopoNavegacao.tsx`; listas longas sempre com rolagem interna limitada à altura da tela (`estiloListaRolavel`, 58vh ou teto por tela).
- **Uniformização visual (pendente, levantada no passo 11 — 14/12/2026)**: já no tema preto/amarelo (`src/ui/tema.ts`): principal, competições, mercado e finanças (com `TopoNavegacao`). **Fora do tema, para estilizar no mesmo padrão**: (1) seleção de clube (`ui/selecao/SelecaoClube.tsx` — azul `#3b82f6`, bordas slate); (2) escalação e editor (`ui/escalacao/EscalacaoTela.tsx`, `EscalacaoEditor.tsx` — botões/seleção azuis `#2563eb`/`#1e3a5f`); (3) elenco e detalhe do jogador (`ui/elenco/ElencoTela.tsx`, `DetalheJogadorTela.tsx` — bordas slate, azul no empréstimo; a barrinha de energia mantém as cores funcionais verde/amarelo/vermelho); (4) menus da partida (`ui/partida/PainelPausa.tsx`, `IntervaloMenu.tsx`, `GoleiroExpulsoMenu.tsx`, `ResultadoTela.tsx`, `PartidaFluxo.tsx` — azuis/slate nos cards e botões; o campo/feed mantêm cores próprias do jogo); (5) fundo da página no `App.tsx` (`#111827` em vez de `TEMA.fundo`) e navegação: mercado/elenco/detalhe/escalação ainda usam botão "Voltar" em vez do `TopoNavegacao` das demais telas.
