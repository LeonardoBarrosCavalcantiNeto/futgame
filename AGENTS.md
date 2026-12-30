# AGENTS.md — futgame

Simulador de carreira de treinador de futebol (desktop) inspirado em Brasfoot/FIFA/FM.
Stack: Tauri 2 + React 19 + TypeScript + Vite, Canvas 2D, SQLite (`@tauri-apps/plugin-sql`, 1 arquivo/slot, 3 slots), Zod 4 (packs), Vitest.
Convenções do repo: português em identificadores, arquivos, comentários, mensagens de erro e commits convencionais (`feat(data): ...`, validados por husky/commitlint).

## Instruções de trabalho (Leonardo, obrigatórias)

- **Toda mensagem começa com:** `Marco X : Passo Y/Z - "Tarefa a ser realizada"` (ex.: `Marco 2 : Passo 7/13 - "7.5c: tela principal"`).
- Quando o Leonardo falar **"ok"**, significa que os testes passaram e ele já fez o commit: seguir para o próximo passo.
- **Ao final de cada passo**, mandar o bloco de commit para ele executar (quem commita é o Leonardo): primeiro o bloco de verificação (`npm run format; npm run lint; npm run typecheck; npm run test`, conferindo a saída do `test`) e, só se estiver limpo, o bloco `git add …; git commit -m "tipo(escopo): mensagem"`.
- **Marcos, tarefas e decisões**: registrados em `MARCOS.md` (atualizar ao fechar cada passo).
- **Modelo/subagentes**: principal atual NVIDIA `nvidia/z-ai/glm-5.3-flash` (gratuito); ordem de reserva revisada em 18/12/2026 em `MARCOS.md`, seção "Modelo e subagentes" (a rota OpenRouter do Muse Ember `:free` saiu do ar em 17/12/2026 — não usar).

## Estado atual — pós-Marco 9 (confie no código/git e em `MARCOS.md`, não no README, que está defasado)

- Marcos 0–8 concluídos; pós-Marco 9 avançado (passos 9.8–9.41 em `MARCOS.md`): tema/UX uniformizados (tokens preto/amarelo), sistema mundial de competições por configuração (formatos do catálogo), packs por país importados/validados (Brasil oficial; pilotos OpenFootball Inglaterra/Áustria/Espanha/Alemanha/França/Itália embutidos no novo jogo), copa nacional declarada no pack, base de jovens (aba própria), patrocínios com vigência/renovação, ampliação de estádio, troca de clube do treinador, assistente de escalação, instruções individuais, assistências persistidas, valor de mercado volátil, contraproposta à CPU, e **estaduais** (tipo ESTADUAL ponta a ponta: inscrição `clube.estadual`, critério de vagas por federação no RNF, calendário de fevereiro às quartas; 4 estaduais no dev pack).
- `src/App.tsx` abre carreira com `pack-brasil.json` (ou pack escolhido: embutidos/arquivo) via `iniciarCarreira`/`carregarCarreira`; telas no tema preto/amarelo: principal, competições, mercado, finanças, elenco, escalação, base (com `TopoNavegacao`).
- Próximas frentes (detalhes/decisões em `MARCOS.md`): **calendário cruzando anos** (modelo europeu Ago–Mai; hoje o ano civil Jan–Dez limita divisões a 39 rodadas); conteúdo de packs por país (trilho OF-1→OF-3 com fonte CC0); profundidade do mercado (thread de negociação, empréstimos negociáveis).

## Comandos

- `npm install` (uma vez) · `npm run tauri dev` — app desktop completo.
- `npm run dev` abre só o frontend no navegador, **sem banco** (o SQLite só existe dentro do Tauri). Não use para testar `src/data`.
- Antes de commitar, rode os 4 (é o que o CI `.github/workflows/ci.yml` roda): `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`. O pre-commit roda lint+typecheck.
- Teste único: `npm test -- src/core/competicoes/round-robin.test.ts` (qualquer caminho `*.test.ts`).
- `npm run gerar-pack -- 1` regenera `src/packs/pack-desenvolvimento.json` (seed padrão 1, determinístico; valida no schema antes de escrever).
- `npm run build` é só frontend (`tsc && vite build`), não empacota o Tauri.

## Arquitetura (fronteiras enforced pelo ESLint, não fure)

- `src/core` — lógica pura: modelos, OVR, calendário, round-robin/classificação, validação de packs, RNG com seed. **Não importa React, Tauri nem `src/ui`.**
- `src/engine` — motor da partida e da cena 2D, também puro. `simulacao-rapida.ts` é a mesma simulação da partida 2D sem os ticks.
- `src/data` — banco, repositórios e serviços de jogo/temporada/rodada/avanco/carreira. É quem traduz engine+core para as telas.
- `src/ui` — telas React e o Canvas; fala com `data`/`engine`, nunca com SQL direto.
- `src/packs` — JSONs de dados. `pack-minimo.json` (só 2 clubes com elenco ≥18) é legado/testes; `pack-desenvolvimento.json` (40 clubes fictícios, Série A/B com 20) é o do fluxo atual no `App.tsx`.
- `src-tauri` — casca nativa + migrações SQL em `migrations/`.

## Banco, saves e migrações — pegadinhas

- Um SQLite por slot: `futgame-slot{1..3}.db`. O slot ativo é estado global em `src/data/db.ts`: chame `ativarSlot()`/`recomecarJogo()`/`iniciarCarreira()` antes de qualquer repositório; `getDb()` sem slot ativo lança erro.
- Repositórios novos do Marco 2 seguem o padrão fábrica `criarXRepositorio(obterBanco)` (ex.: `partida-repositorio.ts`) sobre a interface `Banco` (`src/data/banco.ts`, SQL com `$1, $2…`). Há singletons legados (`jogadorRepositorio`, `clubeRepositorio`, `saveRepositorio`) que usam `getDb()` — com parâmetro `banco` opcional onde testes precisam.
- **Migração nova = 3 lugares**: arquivo `src-tauri/migrations/00N_*.sql` + entrada em `migracoes()` em `src-tauri/src/lib.rs` (version sequencial) + import/ordem em `MIGRACOES` de `src/data/banco-de-teste.ts` (os testes usam sql.js em memória com as migrações reais).
- `registrarResultado` (partida-repositorio) apaga os eventos antigos, grava os novos e só marca `FINALIZADA` por último — não reordene: é isso que torna a gravação retry-safe. Ele lança erro se a partida já estiver `FINALIZADA`.
- Status da temporada é derivado (`atualizarStatusDaTemporada` em `servico-rodada.ts`), não sete na mão em vários lugares.
- Data inicial do jogo: `2027-01-01` (`DATA_INICIAL` em `servico-jogo.ts`). O ano da temporada vem de `save.dataJogo` (`anoDaData`); `abrirTemporadas` cria as ligas do ano se nenhuma existir — é o gancho da virada de temporada.
- `avancar` lança erro se houver partida pendente do clube do jogador (`partidaPendenteDoTreinador`, data ≤ data atual): a UI deve jogar essa partida antes de deixar avançar. Ao fim do calendário (`proximoEvento` → null após `FIM_TEMPORADA`) ele também lança — a virada de ano ainda não existe.

## Determinismo / seeds (crítico — não use Math.random/Date.now na simulação)

- Toda aleatoriedade de jogo passa por `Aleatorio` (mulberry32, `src/core/aleatorio.ts`) ou pelas seeds derivadas abaixo. Exceções legadas a remover ao ligar a UI: `prepararPartida` (adversário via `Math.random()`, seed `Date.now()`) e a seed de criação da temporada em `abrirCarreira`.
- Seed oficial de partida de liga: `sementeDaPartida(partidaId)` — **a mesma** para a simulação rápida da CPU e para a partida que o jogador vê em 2D. Ao ligar a UI, use-a nos dois caminhos e grave com `gravarPartidaDoTreinador(partida, {placar, eventos}, seed)`.
- `iniciarTemporada` embaralha os clubes com `embaralhar(clubes, new Aleatorio(seed + competicao.id))` — determinístico por competição.
- Só gols e cartões são persistidos em `eventos_partida` (`eventosParaGravar`); outros tipos do enum do banco (`LESAO`, `FALTA`…) não são gravados hoje.

## Packs (formato 1, Brasfoot-like)

- Validação: `packSchema` (Zod, `strictObject`) em `src/core/pack/schema-pack.ts`; `validarPack` devolve erros em português. Goleiro (`GOL`) **deve** ter atributos de goleiro; linha, os de linha (refine no schema + CHECK no banco, migração 003).
- Nomes divergem por camada para o atributo de goleiro: pack `velocidadeGol` → core `AtributosGoleiro.velocidade` → banco `velocidade_gol`. Os demais atributos de linha têm o mesmo nome nas três camadas.
- Posições: `GOL ZAG LD LE VOL MC MEI PON ATA`; pé `D|E|A`. `salario`/`fimContrato` são opcionais no pack — defaults em `contrato-padrao.ts`.
- `importarPack` recusa nomes de competição já existentes no banco; `novoJogo`/`recomecarJogo` limpam o slot em caso de erro (não deixe save meio-importado).
- Trocar o motor de eventos/placar muda resultados de partidas já simuladas com a mesma seed — rode `src/engine/calibracao.test.ts` e os testes de `servico-rodada`/`servico-avanco` ao mexer em `engine`.

## Próximo passo concreto (ligar o Marco 2 à UI)

1. `App.tsx`: trocar `recomecarJogo(SLOT_MARCO_1, packMinimo, …)` por `iniciarCarreira(slot, packDesenvolvimento, …)` (e `carregarCarreira` para continuar); `avancarCarreira` já persiste `dataJogo`.
2. Tela principal: próximo compromisso = `partidaPendenteDaCarreira()`; botão Avançar = `avancarCarreira()`.
3. `prepararPartida`: receber a `Partida` agendada (mandante/visitante reais — o clube do jogador pode ser o visitante; hoje o código assume que ele é sempre CASA), usar `sementeDaPartida(partida.id)` e, ao terminar, chamar `gravarPartidaDoTreinador`.
4. Competições: `classificacaoDaTemporada(repositoriosDoJogo.competicoes, repositoriosDoJogo.partidas, competicaoId, temporadaId)` + resultados por rodada; Elenco: `jogadorRepositorio.listarPorClube` + `calcularOvr` (`src/core/ovr`).
