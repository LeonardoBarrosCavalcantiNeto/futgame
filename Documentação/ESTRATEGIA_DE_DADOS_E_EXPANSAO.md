# Estratégia de Dados, Expansão Mundial e Evolução do FUTGAME

**Status:** proposta estratégica para orientar o desenvolvimento  
**Projeto:** FUTGAME  
**Escopo:** produção de Data Packs, fontes gratuitas e abertas, colaboração, expansão mundial e funcionalidades futuras  
**Regra de prioridade:** não interromper nem desestabilizar o Marco 8 em andamento.

---

## 1. Visão e objetivos

O FUTGAME deve oferecer um universo de futebol amplo, coerente, expansível e modificável, sem depender de serviços pagos ou de uma equipe grande de pesquisadores.

A estratégia não é reproduzir integralmente o nível de detalhe do Football Manager em todos os países. O objetivo é alcançar a maior cobertura competitiva possível com qualidade consistente, usando diferentes níveis de detalhe para competições, clubes e jogadores.

Princípios:

1. **Custo zero:** não depender de APIs, serviços, assinaturas ou ferramentas pagas.
2. **Fontes abertas e licenças verificáveis:** priorizar domínio público, CC0 e projetos open-source; registrar obrigações de atribuição e compartilhamento.
3. **OpenFootball como fonte-base:** reutilizar seus dados e ferramentas sempre que forem adequados.
4. **Pesquisa assistida por IA:** automatizar descoberta, extração, normalização e geração de rascunhos, com revisão humana antes da aprovação.
5. **Humano no controle:** informação não confirmada não pode ser inventada ou silenciosamente promovida a fato.
6. **Dados modulares:** separar estrutura de competições, clubes, estádios, elencos e temporadas.
7. **Identidade e proveniência:** cada entidade deve ter identificador estável e cada dado relevante deve ter origem rastreável.
8. **Compatibilidade e leveza:** dados e funcionalidades não devem tornar a simulação pesada nem exigir conectividade durante a carreira.
9. **Comunidade como multiplicadora:** permitir futuramente criar, validar, importar, exportar e compartilhar packs.
10. **Evolução incremental:** não reconstruir sistemas existentes; integrar novas funcionalidades em marcos pequenos e testáveis.

## 2. Estratégia de cobertura: três níveis

### Nível 1 — Mundo competitivo

Cadastrar países, confederações, competições profissionais, formatos, divisões conectadas à pirâmide, copas nacionais e competições continentais/intercontinentais relevantes.

A prioridade é que o jogador encontre opções de carreira em muitos países e que o mundo simulado tenha estrutura coerente.

### Nível 2 — Mundo de clubes

Para os clubes incluídos nas competições, cadastrar ao menos:

- Identidade estável;
- Nome oficial e nomes alternativos relevantes;
- País, cidade e região;
- Estádio principal, quando confirmado;
- Competição/participação por temporada;
- Informações esportivas e financeiras necessárias à simulação.

Não tratar a divisão atual como atributo permanente do clube. A posição esportiva deve decorrer das participações por temporada e dos resultados do jogo.

### Nível 3 — Mundo de jogadores

Adotar uma estratégia híbrida:

- Jogadores reais somente quando houver fonte confiável, licença compatível e dados suficientes.
- Jogadores gerados proceduralmente nas ligas sem cobertura confiável.
- Elencos gerados devem ter quantidade, posições, idades, atributos e qualidade compatíveis com o nível/reputação do clube.
- Jogadores gerados precisam de identidade estável dentro do pack/save e não devem ser confundidos com pessoas reais.
- A arquitetura deve permitir substituir ou atualizar jogadores em packs futuros, respeitando as regras de compatibilidade e identidade.

**Regra:** não atrasar a expansão de países e competições por falta de elencos reais.

## 3. Fontes de dados gratuitas e abertas

A fonte deve ser avaliada por conjunto de dados e por campo, não apenas pelo nome do projeto. Uma licença de software não significa automaticamente que os dados, logotipos, fotografias ou marcas estejam liberados.

### 3.1 OpenFootball — fonte prioritária

Repositórios de referência:

- https://github.com/openfootball
- https://github.com/openfootball/leagues
- https://github.com/openfootball/clubs
- https://github.com/openfootball/world
- https://github.com/openfootball/europe
- https://github.com/openfootball/south-america
- https://github.com/openfootball/football.json
- https://openfootball.github.io/

O projeto publica conjuntos de dados estruturados de futebol, incluindo ligas, copas, clubes, estádios, partidas e resultados, com cobertura variável por região e competição. Os repositórios consultados declaram dedicação ao domínio público/CC0 para seus dados, esquema e scripts.

Uso pretendido:

1. Auditar os repositórios e identificar quais dados podem ser reutilizados diretamente.
2. Fazer inventário da cobertura por país, competição e temporada.
3. Importar os dados para uma área de staging, nunca diretamente para o banco de uma carreira.
4. Converter os dados para o contrato interno de Data Packs do FUTGAME.
5. Preservar o identificador e a proveniência da fonte, quando disponíveis.
6. Validar e complementar com fontes oficiais atuais.
7. Não presumir que a cobertura seja completa, atual ou suficiente para o jogo.

O formato Football.TXT não deve ser confundido com o formato interno dos packs. Criar um adaptador de importação entre formatos, mantendo o contrato 8.1 como formato canônico do FUTGAME.

### 3.2 Wikidata — metadados e reconciliação

- https://www.wikidata.org/
- https://www.wikidata.org/wiki/Wikidata:Licensing

Os dados estruturados do Wikidata são disponibilizados sob CC0. Pode ajudar a identificar e reconciliar clubes, cidades, países, estádios, datas de fundação, coordenadas e identificadores externos.

Cuidados:

- A cobertura e a qualidade variam.
- Nem toda propriedade está preenchida ou atualizada.
- Usar como fonte auxiliar, não como única autoridade para status profissional, divisão atual ou participação em uma temporada.
- Guardar QID e propriedades relevantes para reconciliação.
- Não confundir conteúdo textual de páginas da Wikimedia com dados estruturados CC0.

### 3.3 OpenStreetMap — localização e geografia

- https://www.openstreetmap.org/
- https://www.openstreetmap.org/copyright
- https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ

Pode auxiliar com localização de estádios, cidades, coordenadas e alguns metadados geográficos. Os dados são disponibilizados sob ODbL 1.0 e exigem atribuição; bases derivadas/compartilhadas podem ter obrigações share-alike.

Cuidados:

- Não tratar capacidade de estádio ou nome comercial como garantidos.
- Cobertura e precisão variam por região.
- Não embutir tiles/imagens de mapas como se fossem dados livres sem observar as políticas de uso dos servidores.
- Guardar atribuição e licença por conjunto de dados.

### 3.4 OpenLigaDB — fonte complementar opcional

- https://www.openligadb.de/en/license
- https://www.openligadb.de/en/terms-of-use

A documentação consultada informa dados sob ODbL 1.0, com uso e redistribuição gratuitos, inclusive comercial, desde que cumpridas atribuição, share-alike e ausência de restrições técnicas incompatíveis. O acesso à API é atualmente gratuito, mas os termos permitem alteração futura e o operador pode limitar uso excessivo. Os dados são mantidos por usuários e não têm garantia de precisão ou atualidade.

Política para o FUTGAME:

- Não tornar o projeto dependente da API.
- Usar apenas quando os dados forem relevantes e após revisar termos/licença na data da coleta.
- Baixar/cachear de forma responsável, respeitando limites.
- Preservar atribuição e obrigações ODbL.
- Não assumir que imagens de escudos fornecidas por URLs externas estão licenciadas.

### 3.5 Fontes a não incorporar sem autorização específica

- Datasets com licença apenas não comercial (por exemplo, CC BY-NC) não são adequados para uma distribuição comercial futura.
- Dados de APIs com planos gratuitos, mas licença de redistribuição indefinida, não devem ser incorporados automaticamente.
- Bases extraídas de outros jogos, scraping que viole termos, escudos, fotografias, uniformes e marcas sem licença não devem ser distribuídos.
- A disponibilidade pública de uma informação não significa automaticamente que todos os direitos de base de dados, imagem ou marca estejam liberados.

### 3.6 Hierarquia de confiança

Para cada campo, aplicar esta prioridade:

1. Regulamento, federação, liga ou clube oficial;
2. Fonte aberta especializada com licença compatível;
3. Wikidata/OSM para metadados adequados ao seu escopo;
4. Outras fontes públicas verificáveis, após avaliação de termos;
5. Estimativa procedural claramente identificada.

Não usar uma fonte secundária para contradizer silenciosamente uma fonte oficial atual. Registrar divergências para revisão.

## 4. Produção assistida por IA com revisão humana

O desenvolvedor principal está trabalhando praticamente sozinho. Um colaborador pode ajudar em pesquisas curtas e bem delimitadas. Portanto, o processo precisa minimizar tarefas manuais extensas e evitar dependência de uma equipe grande.

### 4.1 Fluxo de produção

1. Selecionar país, competição ou conjunto pequeno de entidades.
2. Consultar primeiro OpenFootball e demais fontes abertas compatíveis.
3. Identificar lacunas e campos desatualizados.
4. Pesquisar fontes oficiais para preencher/confirmar as lacunas.
5. Usar IA para extrair informações, normalizar nomes, propor relações e gerar rascunhos no formato esperado.
6. Registrar URL, nome da fonte, data de consulta, trecho/artigo relevante e licença quando aplicável.
7. Marcar cada campo como confirmado, não confirmado, estimado ou gerado.
8. Executar validação automática do pack.
9. Revisar manualmente somente erros, divergências e campos críticos.
10. Aprovar e versionar o pack.

### 4.2 Regras obrigatórias para a IA

- Nunca inventar clubes, divisões, estádios, capacidades, participantes ou regulamentos.
- Nunca preencher lacunas com suposições apresentadas como fatos.
- Quando não houver fonte confiável, usar estado `unverified`/equivalente ou deixar o campo opcional ausente.
- Diferenciar temporada atual, temporada histórica e data de consulta.
- Fornecer URLs e evidências para cada afirmação relevante.
- Não copiar bases de terceiros sem verificar licença.
- Não produzir imagens, escudos ou fotos para distribuição sem avaliar direitos.
- Gerar arquivos em staging; nunca editar diretamente um pack aprovado sem controle de versão.
- Apresentar ao revisor uma lista curta de decisões necessárias, em vez de exigir leitura manual de todo o material.

### 4.3 Tarefas para o colaborador

O colaborador deve receber tarefas pequenas, independentes e com entregável claro, por exemplo:

- Verificar a lista oficial de clubes participantes de uma competição em uma temporada.
- Confirmar o nome e a cidade de cinco estádios.
- Encontrar o regulamento oficial de uma copa e indicar artigos sobre formato e classificação.
- Revisar divergências em uma lista pré-preenchida.

Cada tarefa deve caber em uma sessão curta e incluir links/fontes. Não atribuir a ele arquitetura, modelagem, integração de código ou pesquisas continentais extensas.

### 4.4 Matriz de cobertura

Manter uma matriz com uma linha por país e colunas como:

- País e confederação;
- Divisões profissionais verificadas;
- Copas nacionais;
- Competições regionais relevantes;
- Clubes cadastrados;
- Estádios cadastrados;
- Cobertura de jogadores reais;
- Fonte principal;
- Licença revisada;
- Última verificação;
- Estado: `not_started`, `researching`, `draft`, `validated`, `stale`.

A matriz deve ser gerada ou validada a partir dos packs quando possível, evitando manter manualmente duas fontes de verdade.

## 5. Arquitetura e organização dos Data Packs

O Marco 8 e o contrato de dados 8.1 são a fonte de verdade para a estrutura técnica. Este documento não deve criar um segundo contrato concorrente.

Estrutura modular ilustrativa (adaptar ao contrato real já aprovado):

- `world-core`: países, confederações e referências globais;
- `south-america`: dados continentais compartilhados;
- `brasil`: competições, clubes, estádios e participações brasileiras;
- `brasil-squads-2027`: elencos de uma temporada;
- `england`: estrutura competitiva, clubes e estádios;
- `england-squads-2027`: elencos de uma temporada.

Os nomes são exemplos. O manifesto deve declarar versão, dependências, licença, atribuições e fontes conforme o contrato 8.1.

Separar sempre:

- Dados relativamente estáveis (países, identidade de clubes, estádios);
- Dados sazonais (participações, competições e regras de temporada);
- Dados voláteis (elencos, contratos, treinadores);
- Dados gerados proceduralmente.

O importador deve validar em staging, checar IDs externos, dependências e referências, e aplicar dados de forma transacional. Packs inválidos não podem deixar importação parcial.

A atualização de packs em saves existentes não faz parte da primeira versão: o save registra pack e versão usados na criação da carreira, conforme decisão arquitetural já tomada.

## 6. Política de dados de jogadores

- Não estabelecer jogadores reais como pré-requisito para cadastrar um país.
- Gerar elencos completos e coerentes para clubes sem dados reais.
- Usar distribuição de posições, idades e atributos compatível com reputação e nível esportivo do clube.
- Manter um limite global de jogadores por clube, configurado centralmente, conforme decisão do projeto; não criar limites de inscrição diferentes por competição nesta fase.
- Não simular burocracia de listas A/B, limites de estrangeiros ou inscrições por competição, salvo decisão futura motivada por uma mecânica essencial.
- A geração procedural deve ser determinística por seed quando isso ajudar reprodutibilidade e testes.
- Identificar a origem do jogador (`real`, `generated`, ou equivalente) e a versão/regra de geração.

## 7. LigaFoot e referências de gameplay

O LigaFoot será uma referência de exploração, não uma especificação para copiar. O responsável pelo projeto pretende jogar e testar o título antes de decidir quais sistemas merecem ser adaptados.

Recursos a avaliar durante esse teste:

- Abrangência de países, clubes e competições;
- Editor e compartilhamento de mods;
- Partidas 2D e controles durante o jogo;
- Assistente de escalação e substituições;
- Mercado, empréstimos e pré-contratos;
- Desenvolvimento de jovens;
- Gestão financeira;
- Patrocínios, receitas, despesas, dívidas e folha salarial;
- Gestão e expansão de estádio;
- Mudança do treinador de clube;
- Estatísticas, recordes e histórico de clubes/jogadores;
- Instruções individuais e táticas.

Para cada recurso observado, registrar: problema que resolve, experiência do usuário, impacto na simulação, custo de implementação, custo de CPU/memória, dependências e decisão (`adopt`, `adapt`, `defer`, `reject`).

Não implementar funcionalidades apenas porque existem no LigaFoot. A decisão deve considerar identidade do FUTGAME, qualidade de jogo e custo técnico.

## 8. Direção de produto: funcionalidades futuras

### 8.1 Prioridade alta

1. **Gestão financeira mais profunda**
   - Receitas e despesas com origem identificável;
   - Bilheteria e público;
   - Folha salarial e encargos simplificados;
   - Patrocínios e premiações;
   - Fluxo de caixa, orçamento e dívidas;
   - Consequências esportivas e administrativas coerentes.
   - Começar por um modelo simples, legível e leve; não criar contabilidade excessivamente complexa.

2. **Empréstimos e pré-contratos**
   - Empréstimos com duração, salário dividido e opção/obrigação de compra se suportados pelo modelo;
   - Pré-contrato para jogadores elegíveis conforme regras gerais do jogo;
   - Histórico de movimentações e rastreabilidade dos contratos;
   - Integração com o mercado atual sem recriar entidades de jogadores.

3. **Estatísticas, recordes e histórico**
   - Recordes por clube e por carreira;
   - Artilheiros, assistências, partidas, títulos e temporadas;
   - Histórico persistente mesmo após transferências e aposentadorias;
   - Consultas eficientes, evitando carregar todo o histórico em cada tela.

4. **Assistente de escalação**
   - Sugestão de titulares e banco;
   - Considerar posição, atributos, condição física, lesões e suspensão;
   - Explicar os critérios da recomendação;
   - Permitir ao usuário revisar e alterar tudo.

5. **Instruções individuais**
   - Instruções por jogador que alterem de fato o comportamento na partida;
   - Integrar ao motor 2D já existente;
   - Implementar poucas instruções bem testadas primeiro;
   - Evitar multiplicar estados e cálculos a cada frame sem necessidade.

### 8.2 Prioridade média

- Desenvolvimento de jovens e progressão de atributos;
- Patrocínios mais detalhados;
- Evolução e expansão de estádio;
- Melhorias na experiência de propostas e mudança de clube;
- Mais profundidade em finanças, reputação e objetivos da diretoria.

### 8.3 Adiar explicitamente

- Mercado mundial de treinadores semelhante ao Brasfoot;
- Simulação online/multiplayer;
- Sistemas que exijam servidor persistente ou sincronização online;
- Funcionalidades cosméticas ou estatísticas sem impacto claro na experiência principal.

O treinador controlado pelo jogador poderá mudar de clube. O mercado simulado de treinadores, com movimentações autônomas, fica para o futuro, depois das funcionalidades mais relevantes.

**Não implementar liga online.** O projeto deve priorizar carreira single-player offline.

## 9. Desempenho e filosofia técnica

O FUTGAME deve continuar leve e funcionar em uma variedade ampla de máquinas.

Diretrizes:

- Não aumentar a frequência ou complexidade da simulação de partidas sem benefício perceptível.
- Preservar a essência atual das partidas 2D; melhorias devem ser incrementais.
- Separar simulação do mundo, interface e renderização.
- Carregar competições, históricos e estatísticas sob demanda.
- Usar consultas SQL específicas, índices adequados e paginação quando necessário.
- Evitar manter todos os jogadores, partidas e históricos em memória simultaneamente.
- Cachear dados realmente reutilizados, com invalidação clara.
- Preferir processamento em lote para importação e geração de dados.
- Medir tempo de carregamento, uso de memória e tempo de avanço de temporada antes/depois de mudanças relevantes.
- Criar testes de desempenho representativos, sem otimização prematura.

## 10. Licenças, atribuição e distribuição

Manter um inventário de licenças por fonte e por arquivo/conjunto de dados.

Campos mínimos:

- Fonte e URL;
- Nome do conjunto de dados;
- Licença;
- Data de consulta;
- Obrigações de atribuição;
- Obrigação de compartilhar derivados;
- Permissão para uso comercial;
- Permissão para redistribuição;
- Observações e restrições.

Não misturar dados CC0, ODbL, CC BY-NC e dados sem licença em um único pacote sem preservar a separação e as obrigações de cada conjunto.

A licença de um dataset não libera automaticamente nomes comerciais, marcas, escudos, fotografias, uniformes ou outros ativos visuais.

Antes de uma distribuição pública/comercial, revisar as licenças e avisos aplicáveis. Este documento é uma orientação técnica, não parecer jurídico.

## 11. Roadmap proposto

A sequência deve respeitar o estado real do projeto e não interromper o Marco 8.

### Fase A — Concluir o Marco 8

- Finalizar as tasks já planejadas e aprovadas;
- Garantir identidade externa, clubes, participações, formatos e importador;
- Validar o fluxo completo com o pack piloto brasileiro;
- Confirmar compatibilidade com saves e testes.

### Fase B — Auditoria e adaptador OpenFootball

- Auditar estrutura, cobertura, frequência de atualização e licença dos repositórios relevantes;
- Criar inventário de datasets por país/competição;
- Definir mapeamento Football.TXT/JSON/CSV para o contrato interno;
- Implementar importador/adaptador apenas após aprovação do desenho;
- Criar testes com amostras reais e casos de dados incompletos;
- Não acoplar o jogo à disponibilidade de repositórios ou APIs online.

### Fase C — Pipeline de produção assistida por IA

- Definir templates de pesquisa por país/competição;
- Gerar rascunhos com evidências e proveniência;
- Criar relatório de divergências e lacunas;
- Criar checklist de revisão humana;
- Automatizar validações de pack;
- Testar com alguns países além do Brasil.

### Fase D — Expansão de cobertura

- Expandir primeiro América do Sul;
- Depois principais pirâmides profissionais europeias;
- Em seguida América do Norte, Ásia, África e Oceania;
- Priorizar cobertura competitiva antes de elencos reais;
- Distribuir pesquisas curtas ao colaborador.

### Fase E — Ferramentas comunitárias

- CLI/editor simples de packs;
- Validador com erros acionáveis;
- Exportação/importação;
- Documentação de contribuição;
- Compartilhamento de packs e atribuições;
- Editor visual dentro do jogo somente se houver benefício comprovado.

### Fase F — Evolução de gameplay

- Gestão financeira;
- Empréstimos e pré-contratos;
- Estatísticas e recordes;
- Assistente de escalação;
- Instruções individuais;
- Desenvolvimento de jovens e estádio;
- Mercado de treinadores somente em fase posterior.

A ordem exata pode ser ajustada após auditoria do código e dos marcos atuais. Não marcar itens como concluídos sem implementação e testes.

## 12. Critérios de sucesso

A estratégia estará funcionando quando:

- O jogo conseguir importar packs sem depender de API online durante a carreira;
- Novos países puderem ser adicionados sem alterações específicas na engine para cada competição;
- A origem, licença e data de verificação dos dados forem rastreáveis;
- Dados ausentes forem tratados honestamente;
- Elencos gerados permitirem jogar mesmo sem cobertura de jogadores reais;
- Um único desenvolvedor conseguir manter o processo com tarefas pequenas delegáveis;
- O conteúdo puder ser validado e compartilhado pela comunidade;
- O aumento da cobertura não degradar significativamente carregamento, memória ou avanço de temporada;
- O jogo preservar a essência das partidas 2D e priorizar carreira single-player offline.

## 13. Fontes e referências iniciais

- OpenFootball — organização: https://github.com/openfootball
- OpenFootball — ligas e copas: https://github.com/openfootball/leagues
- OpenFootball — clubes e estádios: https://github.com/openfootball/clubs
- OpenFootball — mundo: https://github.com/openfootball/world
- OpenFootball — Europa: https://github.com/openfootball/europe
- OpenFootball — América do Sul: https://github.com/openfootball/south-america
- OpenFootball — Football.JSON: https://github.com/openfootball/football.json
- OpenFootball — documentação: https://openfootball.github.io/
- Wikidata — licenciamento: https://www.wikidata.org/wiki/Wikidata:Licensing
- OpenStreetMap — direitos autorais e atribuição: https://www.openstreetmap.org/copyright
- OpenStreetMap Foundation — licença: https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ
- OpenLigaDB — licença dos dados: https://www.openligadb.de/en/license
- OpenLigaDB — termos da API: https://www.openligadb.de/en/terms-of-use

**Nota de manutenção:** verificar periodicamente se as licenças, os termos, os repositórios e a cobertura continuam iguais. A lista acima é um ponto de partida, não uma garantia permanente de disponibilidade ou adequação.
