# futgame (brassfoot 2)

Simulador de carreira de treinador de futebol para desktop (Windows, Linux e macOS), inspirado no Brasfoot (base de dados aberta e editável), no modo carreira do FIFA (atributos e OVR) e no Football Manager (campo 2D com os "botõezinhos").

## Estado atual

Marco 1 concluído: dá para criar uma carreira, escolher um clube, ver a escalação, jogar uma partida visual contra outro clube e ver o resultado.

Próximo: Marco 2 (liga completa e calendário). A lista de tarefas completa está nos anexos do projeto.

## Stack

- Tauri 2 (casca desktop) com React 19 e TypeScript
- Vite 8 e Vitest 5
- HTML5 Canvas para a partida em 2D (60 FPS)
- SQLite via `@tauri-apps/plugin-sql`, um arquivo por slot de save (3 slots)
- Zod 4 para validar os packs
- ESLint, Prettier, husky e commitlint (commits convencionais em português)

## Como rodar

Pré-requisitos: Node.js, Rust e as dependências do Tauri para o seu sistema.

```
npm install
npm run tauri dev
```

O banco de dados só funciona dentro do Tauri. `npm run dev` abre apenas a interface no navegador, sem banco.

## Comandos de qualidade

```
npm run format
npm run lint
npm run typecheck
npm run test
```

Rode os quatro antes de cada commit.

## Estrutura de pastas

- `src/core`: lógica pura (modelos, cálculo de OVR, validação de packs, gerador de números aleatórios com seed)
- `src/engine`: motor da partida e da cena 2D, sem interface
- `src/data`: banco, importador de packs, serviço de jogo e repositórios
- `src/ui`: telas React (seleção de clube, escalação, partida, resultado) e o campo em Canvas
- `src/packs`: packs de dados (`pack-minimo.json`)
- `src-tauri`: parte nativa, com as migrações do banco

`src/core` e `src/engine` não podem importar React, Tauri nem `src/ui` (regra do ESLint).

## Packs

Os dados de clubes e jogadores vêm de arquivos JSON no formato 1:

- `formato`, `nome`, `autor` (opcional) e `competicoes`
- `clubes`, cada um com nome, sigla, cores (`#rrggbb`), reputação, competição e `jogadores`
- cada jogador tem nome, data de nascimento, nacionalidade, posição, pé, potencial e atributos
- jogadores de linha usam ritmo, finalizacao, passe, drible, defesa e fisico; goleiros usam elasticidade, manejo, chute, reflexos, velocidadeGol e posicionamento
- `salario` e `fimContrato` são opcionais por jogador

O `pack-minimo.json` tem 2 ligas e 4 clubes; só o Atlético Vale e o Real Serra têm elenco completo.
