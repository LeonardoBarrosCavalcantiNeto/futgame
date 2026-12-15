# MARCOS.md — futgame (brassfoot 2)

Registro vivo de marcos, tarefas e decisões. Atualizar ao fechar cada passo.
Convenções e estado técnico detalhado: `AGENTS.md`.

## Instruções de trabalho (resumo)

- Toda mensagem começa com: `Marco X : Passo Y/Z - "Tarefa a ser realizada"`.
- "ok" do Leonardo = testes passaram e commit feito → próximo passo.
- Ao final de cada passo: bloco 1 (verificação) e, só se limpo, bloco 2 (commit). Quem commita é o Leonardo.
- Passos pequenos, um de cada vez; arquivo novo = conteúdo completo; arquivo existente = De/Para com trecho exato.

## Modelo e subagentes

- **Modelo principal atual**: Muse Ember 1.1 Free (`opencode/muse-ember-1.1-free`).
- **Substituto designado quando os tokens do Muse Ember acabarem**: **Muse Ember 1.1 Free via OpenRouter** (`openrouter/meta/muse-ember-1.1:free`) — mesmo modelo, custo zero; basta trocar o provedor. Ordem de reserva (revisado em 13/12/2026, considerando também Google/NVIDIA/OpenRouter): 1) OpenRouter `:free`/`meta/muse-ember-1.1:free`; 2) NVIDIA `nvidia/z-ai/glm-5.3-flash` (gratuito); 3) Google `google/gemma-4-31b-it` (gratuito); 4) provedor OpenCode `opencode/subq-savant-1.4-free`. Quem assumir deve reler `MARCOS.md` + `AGENTS.md` antes de continuar e seguir as instruções de trabalho acima, sem mudar modelo por conta própria no meio de um passo.
- **Subagentes**: `explore` (busca rápida no código), `general` (pesquisa/plano), `revisor` (revisar mudanças sem editar). Ao delegar, passar contexto completo (sessões novas não herdam esta conversa).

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

## Decisões e pendências registradas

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
