# Especificação técnica — Gerenciador de Projetos

Status: arquitetura-base aprovada; especificação inicial em consolidação.  
Fonte de verdade: este repositório.  
Restrição não negociável: custo recorrente de R$ 0, sem ativar recursos pagos sem autorização explícita.

## 1. Objetivo técnico

Construir uma aplicação web responsiva para três pessoas inicialmente, com modelo de dados relacional, permissões rigorosas, tarefas compartilhadas entre projetos sem duplicação e evolução possível sem reescrever o núcleo.

## 2. Stack aprovada

- Frontend: React + Vite + TypeScript.
- Hospedagem: Cloudflare Pages, inicialmente em subdomínio gratuito `*.pages.dev`.
- API server-side: Cloudflare Pages Functions (runtime Workers), sujeita a prova de conceito e validação das cotas gratuitas.
- Banco: Neon PostgreSQL, plano Free.
- Autenticação preferencial: Neon Managed Better Auth, sujeita à validação de cadastro/convite, login, sessão, recuperação, logout e verificação de token na API.
- Acesso a dados: Drizzle ORM e driver serverless do Neon na camada server-side; migrations SQL/Drizzle versionadas no GitHub.
- Validação de entrada: Zod ou alternativa equivalente.
- Estilização: Tailwind CSS e componentes acessíveis.
- Código, migrations e documentação: GitHub.
- Idioma inicial: pt-BR.
- Restrição: R$ 0 recorrentes; não ativar plano pago ou recurso com cobrança sem aprovação explícita.

## 3. Justificativa da escolha do Neon

Neon foi escolhido como provedor PostgreSQL por combinar banco relacional gerenciado, branches copy-on-write, compute que escala a zero e cotas gratuitas adequadas ao porte inicial de três pessoas. O branching permite validar alterações de schema e dados em ambientes isolados antes de aplicar no banco principal.

A referência oficial consultada em dezembro de 2026 indica no Free: 100 CU-hours por projeto/mês, 1 GB Postgres por projeto, 5 GB de transferência pública por projeto/mês, 10 branches por projeto, até 60.000 MAU em Managed Better Auth, 6 horas de histórico de restauração e uma snapshot manual. O compute escala a zero após cinco minutos sem atividade. Ao atingir cotas, o compute pode ser suspenso até o próximo período ou upgrade; o plano Free não deve gerar cobrança automática. Revalidar limites antes do lançamento.

Neon foi preferido ao Supabase nesta revisão por oferecer maior cota inicial de Postgres, branching útil para desenvolvimento assistido por IA e não pausar o projeto por inatividade: o compute escala a zero e retoma na próxima consulta. A escolha tem um custo arquitetural: a SPA precisa de API server-side própria para não expor credenciais nem confiar autorização ao cliente.

Não habilitar Neon Data API por padrão. A documentação recomenda Functions ou handlers existentes para APIs genéricas; Data API é principalmente uma via de compatibilidade para aplicações PostgREST/Supabase já existentes.

## 4. Limites gratuitos e continuidade

### Neon Free — limites relevantes
- 100 CU-hours de compute por projeto/mês.
- 1 GB de armazenamento Postgres por projeto (até 20 GB totais na conta).
- 5 GB de transferência pública por projeto/mês, compartilhados entre produtos do projeto.
- Até 10 branches por projeto.
- Até 60.000 MAU no Neon Managed Better Auth.
- Compute escala a zero após 5 minutos sem atividade.
- Histórico de restauração instantânea de 6 horas e uma snapshot manual.
- Sem backups agendados automáticos equivalentes a um plano pago; manter exportação externa.

### Cloudflare Pages / Functions
- Usar Pages para servir a SPA e Pages Functions somente para endpoints necessários.
- Validar limites vigentes do plano Free de builds e requisições Workers/Functions antes do deploy.
- Não introduzir Durable Objects, Workers pagos ou outros serviços cobrados sem aprovação.

### Medidas obrigatórias
- Monitorar compute, armazenamento, transferência, branches e requisições.
- Implementar exportação periódica do Postgres e testar restauração em branch isolada.
- Manter migrations versionadas no GitHub.
- Evitar anexos no MVP; links externos continuam sendo a solução aprovada.
- Não fazer upgrade automaticamente. Se a cota não atender, otimizar, reduzir escopo, migrar para outra opção gratuita ou pedir autorização expressa.

Os limites e políticas dos fornecedores mudam; revalidar antes do deploy e periodicamente.

## 5. Arquitetura lógica

```text
Browser
  └── React + Vite + TypeScript (Cloudflare Pages)
        ├── Neon Managed Better Auth client (sessão/login; se aprovado após POC)
        └── Cloudflare Pages Functions (API server-side)
              ├── valida JWT/sessão e origem da requisição
              ├── aplica autorização por usuário, workspace e projeto
              ├── valida payloads e regras de domínio
              └── Neon serverless driver / Drizzle
                    └── Neon PostgreSQL
                          ├── tabelas do produto
                          ├── neon_auth (gerenciada pelo Neon Auth)
                          └── auditoria e dados operacionais

GitHub
  └── código, migrations, documentação e CI
```

Princípios:
- O navegador nunca recebe `DATABASE_URL`, senha Postgres ou credenciais privilegiadas.
- Não realizar consultas de domínio diretamente do browser ao Postgres.
- Toda operação passa pela API server-side, que autentica e autoriza cada ação.
- Um JWT válido identifica o usuário, mas não concede acesso automático a qualquer registro.
- Aplicar menor privilégio à role de banco usada pela aplicação; separar credenciais de migração e runtime.
- Considerar PostgreSQL RLS como defesa em profundidade para tabelas críticas, além da autorização da API. A estratégia final de claims/contexto de sessão será definida e testada na POC.
- Não habilitar Neon Data API por padrão.
- Estado local do frontend é apenas apresentação/cache; o banco é a fonte canônica.

## 6. Domínios do modelo relacional

O modelo físico será detalhado em migrations, mas deverá contemplar estes domínios:

### Organização e identidade
- profiles: extensão do usuário autenticado.
- teams/departments: equipes e departamentos.
- team_memberships: relação usuário-equipe, incluindo subequipes quando aplicável.
- workspace_settings: fuso padrão e configurações gerais.
- user_preferences: fuso individual, calendário, notificações e preferências de interface.

### Projetos e acesso
- projects: metadados, criador e configurações.
- project_members: associação de membros a projetos.
- project_access: regras de projetos restritos, sem confundir visibilidade da existência com permissão de abrir conteúdo.
- roles / permissions / user_permission_overrides: perfis-base e permissões personalizáveis globais por usuário.

### Tarefas
- tasks: entidade canônica; pode existir sem projeto.
- task_projects: relação N:N entre tarefas e projetos; uma tarefa compartilhada permanece um único registro.
- task_assignees: até três responsáveis.
- task_status_history: histórico de transições.
- task_comments: comentários e menções.
- task_links: links externos.
- task_subtasks: subtarefas com ciclo de vida próprio, sem subníveis.
- task_checklist_items: itens marcáveis da descrição, com progresso calculado.
- task_dependencies: relações predecessora/sucessora soft-blocking.
- task_labels / labels: etiquetas e associação N:N.
- task_custom_field_values: valores de campos personalizados.
- task_time_estimates / time_entries / active_timers: estimativas, registros e cronômetros.
- task_recurrence_series: configuração da série e geração de ocorrências.
- task_deletion_records ou campos de soft delete: lixeira de 60 dias e restauração.

### Configuração e produtividade
- custom_fields: definição global ou por projeto, tipo, validação, obrigatoriedade, valor padrão e arquivamento.
- saved_views: filtros e visualizações privadas por usuário.
- notification_preferences / notifications: preferências e central de notificações.
- audit_events: trilha de alterações, inclusive ações de integrações IA.
- ai_integrations / ai_permissions: identidade, autorização, escopos, revogação e política de confirmação.

A definição exata de colunas, índices, constraints, chaves estrangeiras e políticas RLS será documentada antes da primeira migration.

## 7. Regras de integridade essenciais

- task_projects é N:N; nunca duplicar a tarefa para cada projeto.
- Tarefas sem projeto são válidas.
- No máximo três responsáveis por tarefa.
- Subtarefas não podem ter subtarefas.
- Status da tarefa principal não é calculado pelas subtarefas.
- Dependências são soft-blocking: alertam, não impedem mudança manual.
- Datas/horários são armazenados de forma consistente (instantes em UTC quando houver horário); datas sem horário devem permanecer como datas civis, sem conversão que altere o dia.
- Conclusão registra timestamp; reabertura preserva histórico.
- Exclusão é lógica por 60 dias; exclusão definitiva segue permissões específicas.
- Recorrência cria nova ocorrência sem sobrescrever a ocorrência concluída.
- Cronômetros devem impedir duplicidade para o mesmo usuário e tarefa, mas permitir timers em tarefas diferentes.

## 8. Segurança e autorização

### Autenticação
- Neon Managed Better Auth é a opção preferencial, condicionada à prova de conceito.
- Cadastro/convites devem ser controlados por administradores; desativação de usuário deve bloquear novos acessos e invalidar/revogar sessões conforme as capacidades suportadas.
- Pages Functions valida JWT emitido pelo Neon Auth (JWKS/issuer) em toda requisição protegida.
- Perfis e permissões do produto ficam em tabelas próprias controladas, não em metadata editável pelo usuário.
- O token de autenticação não substitui a autorização de acesso a projetos e tarefas.

### Autorização e RLS
- Toda rota da API deve autenticar a sessão e aplicar autorização granular por operação.
- A autorização considera usuário, perfil/permissões globais, projeto, restrição de acesso e papel na tarefa.
- Nunca confiar em user metadata ou dados enviados pelo cliente para conceder permissões.
- Avaliar RLS como defesa em profundidade nas tabelas críticas; definir contexto seguro de usuário no Postgres sem permitir spoofing pelo cliente.
- Validar autorização nas relações associadas, não apenas na tabela principal.
- Testar acesso permitido e negado para Admin, Manager, Collaborator e Viewer, incluindo projetos restritos.

### Segredos
- Nunca colocar service_role, tokens de integração ou segredos no bundle do frontend.
- Segredos ficam em variáveis de ambiente/segredos de funções server-side.
- Chaves de IA são fornecidas/configuradas de forma segura; não armazenar em texto aberto.

## 9. Auditoria

Registrar ao menos:
- ator (usuário ou integração IA);
- ação;
- entidade e identificador;
- timestamp;
- campos alterados ou resumo antes/depois, evitando dados sensíveis desnecessários;
- origem da ação;
- resultado quando relevante.

Usuários comuns não podem editar ou apagar a auditoria. Consulta respeita permissões.

## 10. Notificações e tempo real

- A central de notificações é persistida no Neon Postgres.
- A interface poderá atualizar por polling eficiente ou mecanismo realtime somente após validar uma opção gratuita; Neon Realtime está em beta e não será presumido como requisito.
- Preferências individuais determinam quais eventos são exibidos.
- Evitar notificações duplicadas por evento/tarefa/destinatário.
- Push web 24h e 1h antes do vencimento depende de mecanismo de agendamento e envio compatível com custo zero; validar Pages/Workers cron ou alternativa gratuita antes de prometer funcionamento.
- Resumos programados exigem mecanismo agendado. Escolher somente após validar cotas e limites.

## 11. Integrações IA

- Cada integração possui identidade e autorização revogável.
- O escopo nunca excede as permissões do usuário autorizador.
- Ações são registradas em audit_events.
- Exclusões exigem confirmação humana como padrão inicial.
- A camada de integração não recebe service_role irrestrita para uso geral; operações devem validar escopo e permissões no servidor.
- Protocolo/API de integração será especificado após validar a forma de conexão desejada e os limites gratuitos.

## 12. Frontend e experiência

- Navegação inspirada em ClickUp e Notion, sem reprodução literal.
- Identidade: fundo off-white; azul escuro empoeirado para navegação e detalhes; cores semânticas independentes para status, prioridade, tags e alertas.
- Logo VALOR INTERNACIONAL branca no canto superior esquerdo, sobre área azul escuro, preservando transparência e proporção.
- Componentes acessíveis, estados de carregamento/vazio/erro e feedback claro.
- Desktop prioritário; responsividade funcional para celular.
- Separar componentes de domínio, páginas, serviços de dados, validações e tipos.

## 13. Estratégia de qualidade

- TypeScript strict.
- Validar entradas no cliente e novamente no servidor/banco.
- Testes unitários para regras puras (prazo, recorrência, permissões, progresso).
- Testes de integração para operações de dados e RLS.
- Testes end-to-end para autenticação, criação/edição de tarefas, compartilhamento entre projetos, filtros, recorrência e lixeira.
- Testes negativos de segurança: usuário sem acesso não pode ler nem alterar projeto/tarefa restrita.
- Migrations revisadas e testadas antes de aplicar no ambiente compartilhado.

## 14. Decisões ainda necessárias antes da implementação

1. Provar integração Cloudflare Pages Functions + Neon driver + Neon Managed Better Auth.
2. Fechar matriz de permissões e testes da API/RLS.
3. Definir processo de convite e primeiro administrador.
4. Definir push web e resumos programados em cotas gratuitas.
5. Definir autenticação e protocolo das integrações IA.
6. Definir backup/exportação externa, periodicidade, armazenamento e teste de restauração.
7. Fechar nomes/contextos dos projetos iniciais, se usados em seed/demonstração.
8. Confirmar protótipos e critérios de aceite.
9. Revalidar preços, cotas e termos antes de publicar.

Nenhum recurso será implementado nem serviço provisionado até aprovação explícita do usuário.
