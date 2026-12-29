# Inventário OpenFootball — OF-1 (28/12/2026)

Auditoria da fonte prioritária da estratégia de dados (`ESTRATEGIA_DE_DADOS_E_EXPANSAO.md` §3.1)
antes de qualquer integração. Método: API do GitHub + arquivos raw dos repositórios, nesta data.
Nada foi importado para o jogo; nenhum código foi alterado. Licenças mudam — reverificar antes de
usar cada conjunto (o documento estratégico §10 exige inventário por fonte/conjunto).

## Licença (verificada)

- `LICENSE.md` com o texto integral do **CC0 1.0 Universal** existe e é idêntico (mesmo blob)
  em `europe`, `football.json` e `clubs`. Os READMEs de `leagues`, `world` e `south-america`
  declaram domínio público/CC0 nos mesmos termos ("dedicated to the public domain … no
  restrictions whatsoever").
- CC0 cobre os **dados** (schema/dados/scripts, na declaração dos repos). Não cobre marcas:
  nomes comerciais, escudos, fotos e uniformes seguem fora — o FUTGAME não usa nenhum deles.
- Uso comercial e redistribuição são permitidos pelo CC0. Mesmo assim, registrar fonte/data de
  consulta por conjunto ao importar (OF-2), conforme a política do projeto.

## Repositórios amostrados

| Repo | O que é | Estrutura amostrada | Licença verificada |
| --- | --- | --- | --- |
| `football.json` | temporadas em JSON por liga | diretórios de temporada `2010-11`…`2026-27` (+ anos corridos); um arquivo por liga `en.1.json`, `de.2.json`… e variante `en.1-full.json` nas ligas maiores. Amostra 2025-26: at, be, de (1–2), en (1–4), es (1–2), fr (1–2), gr, it (1–2), nl, pt, sco, tr | `LICENSE.md` CC0 |
| `europe` | ligas europeias em Football.TXT | ~44 diretórios-país (albania…wales). **Ausentes na raiz: england, germany, italy, spain** (as ligas grandes estão no `football.json`/`leagues`) | `LICENSE.md` CC0 |
| `south-america` | ligas sul-americanas em Football.TXT | por país; Brasil: `2018_br1.txt`…`2026_br1.txt`, `*_br2.txt` (2018–2025) e `2025_brcup.txt` (só 2025) | README CC0 |
| `clubs` | clubes e estádios do mundo | diretórios regionais (`europe`, `south-america`, `asia`, `africa`, `north-america`, `pacific`, `0-world`…); `SUMMARY.md` gerado; `DUPLICATES.md` (o próprio repo lista nomes duplicados conhecidos) | `LICENSE.md` CC0 |
| `world` | resto do mundo em Football.TXT | README lista MLS/Liga MX, China, Japão, A-League, Egito/Marrocos/Argélia/Nigéria, Israel | README CC0 |
| `leagues` | panorama histórico dos dois formatos | README com códigos (`cl`, `el`, `copa.l`…) e pirâmides de DE/EN; papel hoje é de índice, não de fonte primária | README CC0 |

## Formatos (amostras reais)

**Football.TXT** (`south-america/brazil/2025_br1.txt`): cabeçalho
`= Brasileiro Série A 2025`, `# Teams 20`, `# Matches 380`; seções `▪ Matchday N` com data e
jogos `HH:MM  Mandante  v  Visitante  FT (HT)`. Jogos remarcados aparecem **fora de ordem**
ex.: `Matchday 10` reaparece depois da rodada 11) — parser não pode assumir ordem sequencial.

**football.json** (`2025-26/at.1.json`): `{name, matches[]}` com
`{round, date, time?, team1, team2, score}`. Inconsistências reais a tolerar (OF-2):
`score` ora objeto `{ft, ht}`, ora array simples `[ft]`; jogos futuros sem `score` e às vezes
sem `time`; `round` como texto localizado ("1. Round").

**clubs** (README do repo): uma linha por clube —
`Arsenal FC, 1886, @ Emirates Stadium, London` + variantes após `|` (apelidos/outras grafias).
Campos: nome, ano de fundação (opcional), estádio (nome), cidade, variantes de nome.

## Cobertura e limites (o que a fonte NÃO traz)

- **Sem jogadores**: nenhum repo tem elencos/atributos. Elencos seguem procedurais
  (`origem: "gerado"`, 9.10) — a fonte alimenta estrutura/clubes/estádios, não o nível 3.
- **Sem ids estáveis**: clubes são identificados por nome (+ variantes). O código externo
  (`club:<pais>:<slug>`, `stadium:<pais>:<slug>`) terá de ser **derivado por reconciliação**
  (slug normalizado do nome, como já faz `codigo-externo.ts`), com relatório de divergências —
  agravado pelo `DUPLICATES.md` do próprio repo (homônimos/cartórios duplicados).
- **Sem cores, sigla, reputação nem capacidade**: `clubs` traz só nome do estádio (sem
  capacidade); cores/sigla/reputação continuam vindos do molde/gerador ou de pesquisa OF-3.
- **Sem ano de fundação no contrato**: o FUTGAME não modela fundação no clube — o campo é
  descartado na conversão (ou guardado só na proveniência, decisão da OF-2).
- **Cobertura irregular por repo**: `south-america` lista no README só o Brasileirão Série A,
  mas o diretório tem Série B e uma Copa (brcup 2025); `europe` não tem as 5 grandes ligas;
  temporadas variam por país. Inventário por país/competição é por repo — não presumir nada.
- **Atualidade variável**: `football.json` tem temporadas futuras agendadas (2026-27) com jogos
  sem placar; `south-america/brazil` vai até 2026 na Série A. Data de consulta é obrigatória
  em qualquer importação.

## Mapeamento para o contrato 8.1 (desenho da OF-2, sem código ainda)

| Fonte | Contrato FUTGAME | Observação |
| --- | --- | --- |
| arquivo `en.1.json` / `2025_br1.txt` | `competicoes[].nome` + `paisId` + `formatoId` do molde | formato sai do catálogo (`catalogo-formatos.ts`), não da fonte |
| `name` do JSON / título do TXT | nome da competição (normalizar) | grafias variam (`Österr. Bundesliga 2025/26`) |
| `clubs`: nome + variantes `|` | `clubes[].nome` + `codigo` derivado (`club:<pais>:<slug>`) | variantes alimentam a reconciliação, não viram clubes |
| `clubs`: `@ Estádio, Cidade` | `clubes[].paisId/cidade/estadio{nome}` → tabela `estadios` | sem capacidade (campo opcional ausente) |
| `matches[]` (datas/rodadas) | **não importado** (só estrutura) | resultados são da simulação; fixture serve para conferir nº de clubes/rodadas |
| — (ausente) | `jogadores[]` procedurais `origem: "gerado"` (gerador atual) | nível 3 continua como hoje |
| — (ausente) | cores/sigla/reputação/salários (molde atual) | — |

## Conclusão para as próximas tasks

- **OF-2 (adaptador) é viável** para estrutura competitiva + clubes + estádios, em *staging*,
  convertendo para CSV/JSON do contrato 8.1 e passando pelo orquestrador existente — nunca
  direto no banco da carreira, e o contrato não muda para caber no formato da fonte.
- **OF-3 (piloto) sugerido:** uma liga europeia turno/returno do `football.json` (ex.: `en.1`,
  que tem `en.1-full.json` e divisões 2–4 no mesmo diretório) com clubes/estádios do repo
  `clubs`, importada do disco e com a temporada completa simulada no molde do teste da 8.8.
- Pré-requisito honesto: reconciliação nome→código com relatório de divergências/duplicados
  antes de qualquer importação em lote; sem isso, homônimos viram clubes fantasmas.
