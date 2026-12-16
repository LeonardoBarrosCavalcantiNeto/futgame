# Catálogo externo de competições (task 7.7)

Dados relacionais com ids estáveis, validados por
`src/core/competicoes/catalogo-dados.ts` (`montarCatalogoDeDados` +
`analisarCsv`). Formatos ≠ competições: `competition_formats.csv` é gerado do
catálogo em código (`src/core/competicoes/catalogo-formatos.ts`, fonte única)
com `npx tsx scripts/gerar-catalogo-formatos.ts` — não editar à mão.

## Arquivos e chaves

| Arquivo                          | PK                      | FKs                                        |
| -------------------------------- | ----------------------- | ------------------------------------------ |
| `confederations.csv`             | `id`                    | —                                          |
| `countries.csv`                  | `id`                    | `confederacao_id → confederations.id`      |
| `competition_formats.csv`        | `id`                    | gerado do catálogo em código               |
| `competitions.csv`               | `id`                    | `formato_id`, `pais_id`, `confederacao_id` |
| `competition_stages.csv`         | `id`                    | `competicao_id → competitions.id`          |
| `competition_groups.csv`         | `id`                    | `etapa_id → competition_stages.id`         |
| `tie_break_rules.csv`            | (etapa_id, prioridade)  | `etapa_id`                                 |
| `promotion_relegation_rules.csv` | `competicao_id`         | `competicao_id`                            |
| `qualification_rules.csv`        | `id`                    | origem/destino/etapa                       |
| `prize_rules.csv`                | (competicao_id, evento) | `competicao_id`, `etapa_id?`               |

Colunas seguem os modelos de `src/core/competicoes/mundial.ts`. No catálogo, a
etapa pertence à **competição**; na importação para o banco (7.8) ela é ligada
à **temporada** daquela competição.

## Verificação e versionamento

- Toda competição carrega `verificacao`: `verificado` (fonte oficial conferida),
  `nao-publicado`, `nao-se-aplica` ou `pendente-de-verificacao`. **Não inventar
  dado**: o que não foi conferido entra como pendente (ex.: premiações, vagas
  por país das continentais, detalhes da Sudamericana).
- `quantidade_participantes = 0` numa etapa significa "a confirmar na fonte".
- O versionamento dos dados é o próprio git (diffs por arquivo/linha), junto
  das fontes em `Documentação/`. Ao cadastrar um país novo, seguir a
  checklist §9.3 de `documentacao_competicoes_futebol_profissional.md`.

## Estado atual do catálogo

- 211 países (listas do documento principal, §3) e 6 confederações.
- 64 formatos (gerados do catálogo em código).
- Pilotos: Brasileirão Série A/B/C reais (2026), Libertadores (etapas e
  grupos documentados) e Recopa; Sudamericana e Copa do Brasil registradas com
  verificação pendente onde o documento não consolidou os detalhes.
- Série D brasileira (96 clubes) entra num subpasso próprio, com a relação
  completa da CBF.
