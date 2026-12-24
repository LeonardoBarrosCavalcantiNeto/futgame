# futgame (brassfoot 2)

Simulador de carreira de treinador de futebol para desktop, inspirado no Brasfoot, no modo carreira do FIFA (atributos e OVR) e no Football Manager (partida 2D).

## Estado atual

Marcos 0–8 concluídos (versão 0.1.0, instaladores em `target/release/bundle/` após `npm run tauri build`):

- Carreira com 3 slots: continuar/novo jogo/apagar, saves corrompidos isolados com aviso.
- Ligas completas com acesso/rebaixamento e virada de temporada; formatos por configuração declarada no pack: turno/returno, turno único, fase de grupos, grupos+mata-mata, playoffs (com play-in, ida e volta), suíço e segunda fase de grupos — todos genéricos, sem lógica por campeonato no código.
- Partida 2D com pausa (tática e substituições na hora), moral/fadiga/lesões/suspensões e simulação rápida com a mesma seed.
- Mercado (comprar/vender, empréstimos com opção, livres e renovação), finanças por partida, folha mensal, patrocínio e premiação por posição/título.
- Copa genérica por configuração, copas de fase única (suíça e fase de liga) e copa nacional declarada no pack (todas as divisões; a 1ª divisão entra só na chave).
- Sistema de packs de dados (formato 2): manifesto, checksum, ids externos estáveis, estádios, importação validada por estágios (também via CSV do catálogo) e CLI `validar-pack`. O pack piloto **Brasil real** (A/B/C/D, 164 clubes) é o padrão do jogo e roda ponta a ponta nos testes.

O registro vivo de marcos, tarefas e decisões é o `MARCOS.md`; convenções e pegadinhas técnicas estão no `AGENTS.md`.

## Stack

- Tauri 2 (casca desktop) com React 19 e TypeScript
- Vite 8 e Vitest 5 (testes com SQLite em memória via sql.js)
- HTML5 Canvas para a partida em 2D
- SQLite via `@tauri-apps/plugin-sql`, um arquivo por slot de save (3 slots)
- Zod 4 para validar os packs
- ESLint, Prettier, husky e commitlint (commits convencionais em português)

## Como rodar

Pré-requisitos: Node.js, Rust e as dependências do Tauri para o seu sistema.

```
npm install
npm run tauri dev
```

O banco de dados só funciona dentro do Tauri. `npm run dev` abre apenas a interface no navegador, sem banco — não serve para testar `src/data`.

Build de release (instaladores MSI + NSIS em `src-tauri/target/release/bundle/`):

```
npm run tauri build
```

## Comandos de qualidade

```
npm run format
npm run lint
npm run typecheck
npm run test
```

Rode os quatro antes de cada commit (é o que o CI roda).

## Packs

Os dados de clubes e jogadores vêm de arquivos JSON validados:

- **Formato 1** (legado): `formato`, `nome`, `competicoes`, `clubes` com `jogadores` (atributos de linha ou de goleiro, salário/fim de contrato opcionais).
- **Formato 2** (atual): adiciona manifesto (id/versão/dependências/checksum), países/confederações, competições com sistema mundial (formato, etapas/grupos declarados, acesso/rebaixamento) e códigos externos estáveis. Cada competição declara no próprio pack qual base ela usa — o jogo só carrega e executa sobre as bases genéricas.

Packs na pasta `src/packs`:

- `pack-brasil.json` — piloto real A/B/C/D (164 clubes, elencos gerados), o padrão do app, validado ponta a ponta nos testes.
- `pack-desenvolvimento.json` — 40 clubes fictícios (Série A/B), usado em testes/fixtures.
- `pack-minimo.json` — legado de testes (elenco completo em 2 clubes).

Geradores e validação:

```
npm run gerar-pack -- 1                          # pack de desenvolvimento (seed padrão 1)
npm run gerar-pack -- --pais brasil 1         # pack do Brasil a partir do molde
npm run validar-pack -- src/packs/pack-brasil.json
```

## Estrutura de pastas

- `src/core`: lógica pura (modelos, OVR, calendário, competições, validação de packs, RNG com seed)
- `src/engine`: motor da partida e da cena 2D, também puro
- `src/data`: banco, repositórios e serviços de jogo/temporada/avanço/carreira
- `src/ui`: telas React e o Canvas
- `src/packs`: packs de dados JSON
- `src-tauri`: casca nativa Tauri e migrações SQL (`migrations/`)

`src/core` e `src/engine` não podem importar React, Tauri nem `src/ui` (regra do ESLint).
