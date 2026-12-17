# Especificação técnica — Gerenciador de Projetos

Status: arquitetura-base aprovada; especificação inicial em consolidação.  
Fonte de verdade: este repositório.  
Restrição não negociável: custo recorrente de R$ 0, sem ativar recursos pagos sem autorização explícita.

## 1. Objetivo técnico

Construir uma aplicação web responsiva para três pessoas inicialmente, com modelo de dados relacional, permissões rigorosas, tarefas compartilhadas entre projetos sem duplicação e evolução possível sem reescrever o núcleo.

## 2. Stack aprovada

- Frontend: React + Vite + TypeScript.
- Hospedagem: Cloudflare Pages, usando inicialmente o subdomínio gratuito `*.pages.dev`.
- Backend gerenciado: Supabase Free.
  - PostgreSQL como fonte canônica dos dados.
  - Supabase Auth para identidade e sessões.
  - Supabase Data API / `supabase-js` para operações autorizadas pelo RLS.
  - Supabase Realtime para atualizações em tempo real, se os limites e requisitos de segurança forem compatíveis.
  - Edge Functions apenas para operações que não devam ser executadas diretamente pelo cliente.
- Código, migrations e documentação: GitHub.
- Linguagem de interface: pt-BR.
- Não introduzir dependências pagas ou serviços externos pagos.

## 3. Por que Supabase e não Neon nesta versão

Neon continua sendo uma alternativa válida e tecnicamente forte. Seu Free oferece atualmente 1 GB de Postgres, 100 CU-hours por projeto/mês, 5 GB de transferência e 6 horas de histórico de restauração. Também oferece Managed Better Auth, Functions, Object Storage e Realtime em beta.

Supabase foi escolhido para o MVP por reduzir a quantidade de componentes que precisaríamos construir e manter:
- Auth, Postgres, API, RLS e Realtime são integrados.
- O cliente React pode consumir a API diretamente com políticas RLS no banco.
- O modelo de autorização pode ser aplicado no próprio PostgreSQL, evitando criar e manter uma API própria para cada operação.
- É uma solução adequada ao modelo de dados colaborativo e às permissões por usuário/projeto deste produto.

Neon exigiria uma decisão explícita sobre a camada de API e autorização. Para uma SPA React, a abordagem recomendada seria manter um backend intermediário (por exemplo, Cloudflare Workers/Functions) e aplicar autenticação/autorização nesse backend, consultando Neon Postgres. O Data API do Neon é voltado principalmente à compatibilidade/migração de aplicações PostgREST, não é a escolha padrão recomendada para uma aplicação nova. Isso oferece maior controle e melhores recursos de branching, mas acrescenta implementação e manutenção ao MVP.

A decisão não significa que Neon seja inferior. Se as necessidades de branching, banco maior ou controle da camada backend se tornarem prioritárias, a migração deverá ser reavaliada com estimativa de esforço e sem migração automática.

## 4. Limites e continuidade do plano gratuito

### Supabase Free — limites relevantes a monitorar
- 500 MB de banco por projeto.
- 5 GB de egress.
- 1 GB de armazenamento de arquivos.
- Até 50.000 usuários ativos mensais.
- Até dois projetos gratuitos ativos por organização.
- Projetos podem pausar após sete dias de inatividade.
- Sem backups automáticos diários no plano Free.

### Medidas obrigatórias
- Monitorar banco, egress, Storage e atividade do projeto.
- Não armazenar anexos no MVP; links externos continuam sendo a solução aprovada.
- Criar rotina documentada de exportação manual do banco e testar restauração.
- Manter migrations SQL versionadas no GitHub.
- Alertar o responsável antes de atingir limites ou quando houver risco de pausa.
- Não fazer upgrade automaticamente. Se o plano gratuito deixar de atender, apresentar opções: otimização, migração para outro plano gratuito/provedor ou aprovação expressa de custo.

Os limites e políticas dos fornecedores mudam; devem ser revalidados antes do deploy e periodicamente.

## 5. Arquitetura lógica

```text
Browser
  └── React + Vite + TypeScript (Cloudflare Pages)
        ├── Supabase Auth (sessão)
        ├── supabase-js / Data API
        │     └── PostgreSQL + Row Level Security
        ├── Supabase Realtime (eventos autorizados)
        └── Supabase Edge Functions (operações privilegiadas específicas)
              └── PostgreSQL
```

Princípios:
- O navegador nunca recebe a service-role key nem qualquer segredo privilegiado.
- Apenas a publishable/anon key apropriada pode estar no frontend; ela não substitui RLS.
- Todas as tabelas acessíveis pela API terão RLS habilitado e políticas explícitas.
- Operações privilegiadas ficam em funções server-side com validação de identidade e autorização.
- Não confiar em campos de perfil editáveis pelo usuário para decisões de autorização.
- O banco é a fonte canônica; estado local da interface é apenas apresentação/cache.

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
- Supabase Auth com convite/cadastro controlado por administradores.
- Desativação de usuário deverá revogar sessões e impedir novos acessos.
- Perfis e permissões são armazenados em tabelas controladas, não em user metadata editável pelo usuário.

### RLS
- Ativar RLS em todas as tabelas expostas.
- Criar políticas específicas por operação (SELECT, INSERT, UPDATE, DELETE).
- Para UPDATE, validar tanto a linha existente quanto o estado novo (USING e WITH CHECK).
- Verificar autorização em relações associadas, não apenas na tabela principal.
- Views devem usar segurança apropriada (por exemplo, security_invoker quando aplicável).
- Evitar funções SECURITY DEFINER; qualquer exceção deverá ser isolada, justificada e revisada.
- Testar acesso permitido e negado para Admin, Manager, Collaborator e Viewer, incluindo projeto restrito.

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

- A central de notificações é persistida no banco.
- Realtime atualiza a interface sem substituir a persistência.
- Preferências individuais determinam quais eventos são exibidos.
- Evitar notificações duplicadas por evento/tarefa/destinatário.
- Push web 24h e 1h antes do vencimento depende de implementação e validação técnica no plano gratuito; não presumir que Realtime, sozinho, seja push do navegador.
- Resumos programados exigem mecanismo agendado. Escolher somente após validar cotas e disponibilidade no plano gratuito.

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

1. Fechar matriz de permissões granular e casos de teste correspondentes.
2. Definir processo de convite e primeiro administrador.
3. Definir estratégia técnica de push web e resumos programados dentro das cotas gratuitas.
4. Definir autenticação e protocolo das integrações IA.
5. Definir backup/exportação, periodicidade, armazenamento e teste de restauração.
6. Fechar nomes/contextos dos projetos iniciais, se usados em seed/demonstração.
7. Confirmar protótipos e critérios de aceite das telas.
8. Revalidar preços, cotas e termos dos fornecedores antes de publicar.

Nenhum recurso será implementado nem serviço provisionado até aprovação explícita do usuário.
