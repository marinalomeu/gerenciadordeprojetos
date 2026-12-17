# Estado do projeto e próximos passos

**Fase atual:** implementação do backend inicial do MVP.  
**Última atualização:** 2026-12-17.

## Concluído no discovery
- [x] Definida referência principal ClickUp e referência complementar Notion.
- [x] Delimitada documentação contextual mínima.
- [x] Definidas tarefas independentes e tarefas compartilhadas entre projetos.
- [x] Definida regra de registro único para tarefa compartilhada.
- [x] Definidos os sete status padrão.
- [x] Definidas Start date e Due date opcionais.
- [x] Definidas cinco prioridades.
- [x] Definida necessidade de central global All Tasks e filtros.
- [x] Definida atribuição de até três responsáveis por tarefa.
- [x] Definido que subtarefas são completas, com responsáveis (até três), status, prioridade, datas, comentários e histórico próprios.
- [x] Limitada a hierarquia a um nível e permitido checklist marcável na descrição de tarefas e subtarefas.
- [x] Definido que o status da tarefa principal é manual e independente; progresso das subtarefas será exibido sem alteração automática do status.
- [x] Definido que checklists exibem percentual de progresso sem alterar status.
- [x] Confirmadas recorrências diárias, semanais, mensais e personalizadas.
- [x] Confirmadas dependências entre tarefas.
- [x] Confirmadas múltiplas etiquetas com cores e filtros.
- [x] Confirmadas estimativa de duração e registro de tempo efetivamente gasto.
- [x] Definido que cada ocorrência concluída de tarefa recorrente gera uma nova tarefa, preservando o histórico.
- [x] Definidas dependências múltiplas como sinalização de bloqueio, sem bloqueio rígido de ações manuais.
- [x] Definido que todos os colaboradores podem criar e editar etiquetas.
- [x] Definidos estimativa e apontamento de tempo por tarefa e subtarefa, via cronômetro ou lançamento manual.
- [x] Definido tamanho inicial da equipe: até cinco pessoas.
- [x] Definido que somente administradores convidam/cadastram usuários.
- [x] Definida visibilidade geral por padrão, com possibilidade de restringir projetos.
- [x] Definidas regras-base de edição e exclusão de tarefas e projetos.
- [x] Definido que permissões serão personalizáveis.
- [x] Confirmado requisito de autorizar Claude/ChatGPT a criar, editar e excluir tarefas.
- [x] Definidos os três conjuntos de indicadores do Dashboard: resumo operacional, visão por projeto/responsável e produtividade.
- [x] Definido canal de notificação do MVP: exclusivamente dentro da plataforma; WhatsApp fora do escopo por enquanto.
- [x] Definidos eventos notificáveis configuráveis: atribuição, alteração de prazo/responsável, comentário/menção, prazo próximo e atraso.
- [x] Confirmadas List, Board, Calendar e Workload no MVP.
- [x] Confirmadas visualizações/filtros salvos pessoais, sem compartilhamento no MVP.
- [x] Definido que datas e horários são opcionais.
- [x] Definido registro de conclusão editável e possibilidade de reabertura com histórico.
- [x] Definida lixeira restaurável para tarefas.
- [x] Detalhada recorrência personalizada com dias específicos e intervalos configuráveis.
- [x] Definida retenção da lixeira por 60 dias e restauração por usuários com permissão de visualização.
- [x] Definida edição de recorrência com escolha entre próxima ocorrência ou todas as futuras.
- [x] Definida exclusão isolada de ocorrência recorrente, sem cancelar a série.
- [x] Definidas preferências de notificações por evento, projeto acompanhado e programação/horários de recebimento.
- [x] Definidos campos personalizados globais e por projeto.
- [x] Definido uso de links externos no lugar de upload de arquivos no MVP.
- [x] Definido fuso padrão do workspace com visualização no fuso local de cada usuário.
- [x] Definidos tipos iniciais de campos personalizados e expansão futura.
- [x] Definidas permissões configuráveis por projeto para gestão de campos personalizados.
- [x] Definida visualização de dependências por listas de predecessoras e sucessoras.
- [x] Definida visibilidade configurável dos registros de tempo.
- [x] Definidos campos dos registros de tempo e relatórios por pessoa, projeto e período.
- [x] Definido momento configurável de criação da próxima ocorrência recorrente.
- [x] Definida obrigatoriedade de campos personalizados global ou por projeto.
- [x] Definidos arquivamento e exclusão definitiva de campos personalizados.
- [x] Definidos direitos de edição e lançamento de apontamentos em nome de terceiros.
- [x] Definida regra de cronômetros simultâneos: um por tarefa, múltiplas tarefas por usuário.
- [x] Definida visibilidade de relatórios de tempo por usuário e projeto.
- [x] Definidos responsáveis pela criação e configuração de projetos.
- [x] Definida visibilidade de projetos restritos para usuários sem acesso.
- [x] Definido modelo geral de autorização de Claude/ChatGPT, limitado às permissões do autorizador.
- [x] Definida política configurável de confirmação para ações destrutivas de IA e auditoria com permissões configuráveis.
- [x] Definidas permissões para comentários, links externos, campos personalizados, registros de tempo, relatórios de produtividade e exclusões.
- [x] Definida estrutura organizacional com departamentos e subequipes, participação em múltiplos projetos e gestão de membros.
- [x] Definido que permissões são globais por usuário, separadas do controle de acesso a projetos restritos.
- [x] Definidos os fluxos de criação rápida/completa, campos obrigatórios, associação automática ao projeto, duplicação configurável e modelos globais.
- [x] Definidas permissões de comentários, links externos, campos personalizados e visibilidade de registros de tempo.
- [x] Definida visibilidade de relatórios de produtividade por usuário e gestão.
- [x] Definidas permissões para exclusão definitiva de tarefas e projetos.
- [x] Definidos lembretes push 24h e 1h antes do prazo e notificação de alterações para todos os participantes.
- [x] Definido calendário com Start date e Due date, modos diário/semanal/mensal e configuração individual de dias não úteis/feriados.
- [x] Definida experiência do Dashboard: estrutura padrão com widgets personalizáveis, período selecionável, indicadores completos por responsável e navegação contextual para All Tasks.
- [x] Definida Workload por quantidade de tarefas e horas estimadas, sem capacidade individual configurável no MVP.

## Próximos passos recomendados
1. Detalhar validações, valores padrão, filtros e formulário de criação/edição de campos personalizados e tarefas; especificar a política de recuperação de campos arquivados e confirmação da exclusão definitiva.
2. Detalhar experiência dos registros/relatórios de tempo e comportamento de cronômetros simultâneos; definir critérios de aceite.
3. Definir fuso horário padrão do workspace, processo de configuração e comportamento de armazenamento/conversão.
4. Detalhar composição visual e critérios de aceite dos widgets do Dashboard, preservando a estrutura padrão e a personalização definidas.
5. Detalhar a experiência visual das notificações internas e dos resumos programados, incluindo preferências por evento/projeto e configuração de horários.
6. Detalhar a matriz de permissões personalizáveis, incluindo comentários, links, campos personalizados, registros de tempo/relatórios, configurações e exclusão definitiva.
7. Especificar integração segura com Claude/ChatGPT: autenticação, implementação da autorização geral, identidade de agente, auditoria, revogação e configuração de ações destrutivas.
8. Detalhar experiência e critérios de aceite das quatro visualizações e das visualizações pessoais salvas.
9. Definir stack, arquitetura e identidade visual.
10. Produzir especificação funcional e técnica.
11. Prototipar fluxos principais.
12. Implementar e validar MVP em etapas.

## Instruções para retomar em qualquer conversa
Comece lendo:
1. `README.md`
2. `docs/PRODUCT_BRIEF.md`
3. `docs/DECISIONS.md`
4. Este arquivo.

Depois, informe em uma frase a fase atual e prossiga pelo próximo item ainda não resolvido. Não refaça perguntas já respondidas. Não trate propostas como decisões confirmadas. Atualize os documentos no mesmo PR/commit de mudanças relevantes.

## Critério para considerar o MVP funcional
Um usuário autenticado consegue criar projetos e tarefas; criar tarefas sem projeto; associar uma tarefa a múltiplos projetos sem duplicação; atribuir status, prioridade e datas opcionais; consultar todas as tarefas numa central; filtrar e buscar tarefas; e acompanhar tarefas em List, Board, Calendar e Workload views.

## Diretrizes recém-aprovadas

- [x] Custo recorrente obrigatório de R$ 0, com serviços e planos exclusivamente gratuitos e sem ativação paga sem autorização.
- [x] Equipe inicial de três pessoas.
- [x] Identidade visual off-white + azul escuro empoeirado, preservando cores semânticas funcionais.
- [x] UX inspirada em ClickUp e Notion; logo oficial pendente de envio.
- [x] Baseline funcional para Calendar, Workload, detalhe da tarefa, formulários, campos personalizados, tempo, Dashboard, notificações, permissões, IA, organização e configurações registrado no Product Brief.

## Próximos passos revisados

1. Receber a logo oficial e incorporá-la à identidade visual.
2. Fechar os nomes/contextos dos dois projetos iniciais, caso devam aparecer no conteúdo de demonstração.
3. Validar provedores e limites dos planos gratuitos, escolhendo stack sem custo recorrente e documentando limites/risco de cobrança.
4. Consolidar matriz de permissões e critérios de aceite técnicos.
5. Fechar autenticação e abordagem de integração IA compatíveis com custo zero.
6. Produzir especificação funcional/técnica e protótipos dos fluxos principais.
7. Implementar somente após aprovação explícita, em lotes testáveis.
- [x] Recebida a logo oficial VALOR INTERNACIONAL; aplicação definida no canto superior esquerdo, preservando transparência e proporção. Como a marca é branca, usar sobre a área de navegação azul escuro.

## Arquitetura aprovada

- [x] Cloudflare Pages + Neon + React/Vite/TypeScript aprovados como arquitetura-base (revisão posterior à escolha inicial do Supabase).
- [x] Subdomínio gratuito `*.pages.dev` aprovado para a primeira publicação.
- [x] Limites do Neon Free e necessidade de exportação/monitoramento registrados.

## Próxima etapa

1. Construir a primeira versão navegável do frontend React/Vite.
2. Implementar login fechado para três contas, sem cadastro público.
3. Implementar API server-side e modelo de dados Neon/Drizzle, mantendo o banco sem provisionar até autorização.
4. Fechar matriz de permissões e testes da API/RLS.
5. Validar backup/exportação e limites gratuitos.
6. Executar os testes da POC local do Claude MCP e integrar depois à sessão do produto.
7. Aguardar autorização específica antes de provisionar banco, secrets ou deploy.
- [x] Criada especificação técnica inicial em `docs/TECHNICAL_SPEC.md`.
- [x] Decisão revisada: Neon substitui Supabase (D-130 a D-133).

## Pendências antes da implementação

1. Implementar e testar login manual das três contas.
2. Definir migrations e dados iniciais de projetos.
3. Definir rotina e teste de restauração dos backups.
4. Validar protótipos e critérios de aceite.
5. Revalidar limites e termos dos fornecedores antes do deploy.

- [x] Expandida a especificação técnica com proposta de modelo relacional, estrutura da API, fluxo de autorização, migrations/branches e critérios de prova de conceito. Propostas técnicas ainda dependem de validação; nenhuma infraestrutura foi provisionada.


## Matriz de permissões concluída

- [x] Perfis-base e capacidades padrão registrados em `docs/TECHNICAL_SPEC.md`.
- [x] Permissões ajustáveis por perfil, sem exceções individuais no MVP.
- [x] Administração de departamentos/subequipes permitida apenas a gestores autorizados por administradores.
- [x] Viewer limitado à leitura dentro da plataforma, sem exportação.
- [x] Regras contextuais de autoria, responsabilidade, gestão de projeto, lixeira e exclusão definitiva consolidadas.
- [x] Requisitos de segurança administrativa e autorização server-side registrados.


## Contas de acesso — decisão D-149

- [x] Decidido que haverá exatamente três contas cadastradas manualmente.
- [x] E-mails fora da lista não poderão iniciar sessão; não haverá cadastro público, convites ou recuperação automática.
- [x] Senhas serão armazenadas como hashes seguros; sessões serão validadas no servidor.
- [x] Regras de autorização por perfil e projeto continuam obrigatórias.

## Atualização de escopo — IA individual e notificações adiadas (2026-12-17)

- [x] Aprovado que cada usuário poderá conectar sua própria conta Claude, individualmente; ChatGPT foi retirado do escopo atual (D-148).
- [x] Mantidas autorização explícita e revogável, escopos configuráveis, limite às permissões do usuário conectado e auditoria das ações.
- [x] Mantida a exigência de custo recorrente zero para a plataforma: não contratar nem custear APIs de modelos; validar na POC os mecanismos e limites da conta/serviço pessoal.
- [x] Notificações retiradas do escopo ativo por enquanto. Central, push, lembretes, resumos e agendadores não devem ser detalhados nem implementados até retomada explícita.

## Próximos passos atualizados

1. Implementar o login fechado para as três contas e validar sessão server-side.
2. Concluir testes da POC local do Claude MCP e validar pelo MCP Inspector.
3. Integrar as ferramentas MCP à sessão e à autorização do produto.
4. Definir rotina de backup/exportação externa e testar restauração sem serviço pago.
5. Definir dados iniciais dos projetos e seed de demonstração.
6. Validar protótipos e critérios de aceite dos fluxos prioritários.
7. Revalidar cotas e termos dos fornecedores antes do deploy.
8. Aguardar autorização específica antes de provisionar recursos remotos ou publicar.

Itens anteriores relativos a notificações ficam suspensos; não são tarefas pendentes da etapa atual.


## POC Claude MCP — estado atual

- [x] Criado servidor MCP local com SDK TypeScript v2 e Cloudflare Agents SDK.
- [x] Criadas ferramentas de listagem, criação e atualização de status de tarefas sintéticas.
- [x] Criados dois workspaces de demonstração e testes de isolamento/auditoria.
- [ ] Executar instalação, testes e typecheck em ambiente com acesso ao npm.
- [ ] Validar descoberta e execução pelo MCP Inspector.
- [ ] Integrar ferramentas à sessão do login fechado do produto.
- [ ] Avaliar conexão remota Claude após validação local; OAuth MCP, se exigido pelo protocolo, permanece separado do login humano.
- [ ] Solicitar autorização específica antes de provisionar endpoint remoto, KV ou publicar.

## Atualização — acesso simplificado e POC local (D-149, 2026-12-17)

- [x] Login humano simplificado: exatamente três contas manuais, sem Neon Managed Better Auth, cadastro público, convites ou recuperação automática.
- [x] Criada a estrutura inicial da POC MCP local em `experiments/claude-mcp-poc/`, com dados sintéticos, ferramentas de leitura/escrita e testes de isolamento.
- [ ] Executar `npm install`, testes e typecheck da POC em ambiente com acesso ao npm.
- [ ] Validar descoberta e execução das ferramentas no MCP Inspector.
- [ ] Integrar o ator MCP à sessão do login fechado do produto, sem aceitar identidade fornecida pelo cliente.
- [ ] Implementar login por e-mail/senha com hashes seguros e sessão server-side para as três contas.
- [ ] Avaliar conexão remota Claude somente depois da validação local; OAuth MCP, se necessário, não substitui nem amplia o login humano.

A POC local ainda não foi executada. Nenhum recurso remoto foi criado ou publicado. A autorização por papéis e projetos continua obrigatória.


## Execução da fundação do MVP — 17/12/2026

- [x] Iniciada implementação em React/Vite/TypeScript diretamente no GitHub.
- [x] Criado shell de navegação e primeira tela Board de All Tasks com dados demonstrativos locais.
- [x] Criada base de conexão Drizzle/Neon (sem DATABASE_URL e sem provisionamento).
- [x] Criada migration inicial de workspace, três contas como modelo de membros, sessões, projetos, tarefas, vínculos N:N, responsáveis e histórico de status.
- [x] Criado endpoint de health-check para Pages Functions.
- [x] Criado CI da aplicação (typecheck, testes e build).
- [ ] Aguardar/validar CI e corrigir eventuais falhas.
- [ ] Expandir schema conforme o briefing completo.
- [ ] Implementar autenticação manual segura para exatamente três contas.
- [ ] Implementar API e autorização por papel/projeto.
- [ ] Conectar frontend à API e substituir fixtures.
- [ ] Só provisionar banco, secrets ou deploy após autorização explícita.

**Limite desta entrega:** a tela é uma prévia interativa com dados locais; não existe ainda login funcional, persistência, banco remoto ou deploy. Não inserir senhas nem dados reais até a implementação segura da autenticação.


## Divisão de trabalho aprovada — 2026-12-17

- [x] Claude é responsável pelo desenho e implementação visual das telas, pois já tem acesso ao repositório.
- [x] Agente técnico fica responsável pela estrutura: banco/schema/migrations, APIs, autorização, segurança, testes, CI e contratos.
- [x] Criado `docs/IMPLEMENTATION_BOUNDARIES.md` para definir fronteiras de arquivos, integração e critérios de compatibilidade.
- [x] Inspecionar e consolidar contratos HTTP atuais para consumo tipado pelo frontend (`docs/API_CONTRACTS.md`, `src/lib/api/contracts.ts` e `src/lib/api/client.ts`).
- [ ] Completar APIs de projetos e tarefas (edição, arquivamento, membros e lixeira).
- [x] Implementar APIs de subtarefas, comentários, tags e links externos.
- [x] Implementar APIs de tempo, timer e apontamentos manuais.\n- [ ] Implementar relatórios agregados.
- [ ] Implementar recorrência, dependências e campos personalizados.
- [ ] Adicionar testes de integração com banco de teste e reforçar testes de autorização por papel/projeto.
- [ ] Integrar com as telas do Claude somente após contratos correspondentes estarem documentados e testáveis.

### Estado operacional

O CI #40 passou em typecheck, testes e build antes da expansão recente. O CI #53 falhou por incompatibilidade de tipagem na primeira versão da lixeira; os erros reportados foram corrigidos. O CI #103, disparado para o estado estrutural mais recente, está pendente. Até sua conclusão, não considerar a expansão validada pelo pipeline. Isso não valida operação com dados reais: Neon não foi provisionado, migrations não foram aplicadas e a aplicação não está publicada. A POC MCP com Claude continua não validada e não deve ser apresentada como integração pronta.

**Regra de continuidade:** antes de mexer em arquivos da interface, consultar `docs/IMPLEMENTATION_BOUNDARIES.md`. Não alterar páginas, componentes ou estilos visuais sob responsabilidade do Claude, salvo pedido explícito de coordenação.


## Contratos de integração — 17/12/2026

- [x] Documentados os endpoints existentes, payloads, respostas, autenticação e limitações em `docs/API_CONTRACTS.md`.
- [x] Criados tipos TypeScript compartilhados em `src/lib/api/contracts.ts`.
- [x] Criado cliente HTTP tipado em `src/lib/api/client.ts`, com cookie de sessão gerenciado pelo navegador e erros tipados.
- [ ] Executar CI após a inclusão do cliente tipado; confirmar typecheck, testes e build antes de ampliar as rotas.
- [x] APIs de projetos, detalhe de tarefa e lixeira implementadas; validar no CI atual.


## Expansão estrutural — projetos (17/12/2026)

- [x] Implementado `GET /api/projects/:id`, respeitando projetos restritos e retornando membros/permissões apenas a quem pode ver o conteúdo.
- [x] Implementado `PATCH /api/projects/:id` para nome, descrição, restrição de acesso e membros; o criador permanece membro e o limite de três membros é validado no servidor.
- [x] Implementado `DELETE /api/projects/:id` com exclusão definitiva exclusiva de Admin e registro de auditoria. A interface deve exigir confirmação explícita.
- [x] Atualizados contratos TypeScript, cliente HTTP e `docs/API_CONTRACTS.md`.
- [x] Implementar arquivamento/restauração de projetos separadamente da exclusão definitiva.
- [ ] Adicionar testes de autorização e integração para operações de projeto.
- [ ] Validar typecheck, testes e build após os commits recentes; CI #103 está pendente.


## Detalhe de tarefa e lixeira — expansão estrutural

- [x] Implementado `GET /api/tasks/:id`, com tarefa, projetos, responsáveis, subtarefas, comentários, tags, links externos, registros de tempo e permissões contextuais.
- [x] Implementado `GET /api/trash`, respeitando a visibilidade de projetos restritos.
- [x] Implementado `PATCH /api/trash/:id` para restauração por criador, Manager ou Admin.
- [x] Implementado `DELETE /api/trash/:id` para exclusão definitiva por criador, Manager ou Admin, com auditoria.
- [x] Atualizados tipos e métodos do cliente HTTP e contratos documentados.
- [ ] Validar CI após as alterações; não há banco de teste nem Neon provisionado para integração real.


## Recursos colaborativos e apontamento de tempo

- [x] CRUD básico de subtarefas em uma única camada, com progresso independente do status da tarefa.
- [x] Criação, edição e remoção de comentários com autoria e regras de acesso.
- [x] Inclusão e remoção de links externos, aceitando somente HTTP/HTTPS.
- [x] CRUD de tags por workspace e associação em lote às tarefas.
- [x] Cronômetro por tarefa, apontamento manual e edição/remoção de registros de tempo.
- [x] Validação de membro-alvo para apontamentos lançados em nome de terceiros.
- [x] Reforçada a regra de Viewer read-only nas mutações de tarefas, projetos e recursos associados.
- [ ] Implementar relatórios agregados de tempo, recorrência, dependências e campos personalizados.
- [ ] Corrigir/validar todas as rotas via CI; a execução #53 identificou erros de tipagem no primeiro corte da lixeira, que foram corrigidos posteriormente, mas ainda não há resultado de CI para a versão atual.


- [x] Adicionado arquivamento/restauração de projetos via `PATCH /api/projects/:id` (`archived: true/false`).
- [x] Admins e Managers podem listar projetos arquivados com `GET /api/projects?includeArchived=true`; projetos arquivados continuam fora das associações de novas tarefas.
