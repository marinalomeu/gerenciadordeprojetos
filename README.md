# Gerenciador de Projetos e Tarefas

Plataforma web responsiva para gestão de projetos, tarefas e demandas operacionais de equipe. O foco é execução do trabalho, responsabilidades, prazos, prioridades e visibilidade da operação.

**Fase atual:** Product Discovery / definição do MVP. Ainda não iniciar implementação sem fechar os requisitos críticos e a stack, salvo solicitação explícita.

## Fonte de verdade e continuidade

Este repositório é a fonte de verdade do produto. Qualquer pessoa, agente ou nova conversa deve ler os documentos abaixo antes de propor mudanças ou continuar o trabalho:

1. [Briefing completo do produto](docs/PRODUCT_BRIEF.md) — visão, escopo, regras, requisitos e questões em aberto.
2. [Registro de decisões](docs/DECISIONS.md) — decisões confirmadas e regras invariáveis.
3. [Próximos passos e estado atual](docs/NEXT_STEPS.md) — o que já foi definido e como continuar.

## Resumo das decisões fundamentais

- ClickUp é a referência principal; Notion é apenas inspiração para documentação contextual mínima.
- Existem inicialmente dois projetos e tarefas do dia a dia.
- Uma tarefa pode não pertencer a nenhum projeto.
- Uma tarefa pode pertencer a vários projetos, mas continua sendo um único registro, com dados globais sincronizados.
- Status padrão: Backlog, To plan, To do, Doing, Waiting, To Review, Done. A criação oferece formulário rápido e completo, com título, status e prioridade obrigatórios; modelos são globais e a duplicação permite selecionar os elementos copiados.
- Start date e Due date são opcionais e independentes.
- Prioridades: Urgent, High, Medium, Low, None.
- All Tasks abre inicialmente em Board; filtros ficam em uma barra superior expansível. Tarefas compartilhadas aparecem em uma única linha com todos os projetos associados. Há agrupamentos por status, responsável, prioridade, projeto e situação do prazo; a busca considera título, descrição, comentários e valores de campos personalizados.
- A equipe inicial terá até cinco pessoas; usuários podem integrar múltiplos projetos, e a equipe pode ser organizada em departamentos e subequipes. As permissões são globais por usuário. Administradores e gestores criam projetos; criadores, gestores e administradores configuram seus projetos. Projetos restritos aparecem para não autorizados, mas sem acesso ao conteúdo. Exclusão de projetos é exclusiva de administradores. A exclusão de projetos é exclusiva de administradores; a exclusão definitiva de tarefas cabe a administradores, gestores e criadores.
- Claude e ChatGPT poderão receber uma autorização geral por integração, limitada às permissões do usuário autorizador e ao que ele pode visualizar; ações destrutivas e auditoria terão configurações próprias.
- Dashboard terá estrutura padrão obrigatória, com personalização dos widgets; período selecionável sem salvar automaticamente a última escolha. Indicadores por responsável incluem status, atrasos, tempo estimado e tempo registrado. Workload apresenta quantidade de tarefas e horas estimadas, sem capacidade individual configurável. Componentes podem detalhar dados ou abrir All Tasks com filtros aplicados.
- Notificações serão exclusivamente internas no MVP: lembretes de prazo 24h e 1h antes via push no app; alterações notificam todos os participantes da tarefa. Preferências de eventos/projetos/horários continuam configuráveis.
- Calendar exibirá Start date e Due date, com modos diário, semanal e mensal; dias não úteis/feriados seguem configuração individual por usuário.
- Campos personalizados poderão ser globais ou específicos por projeto, com tipos de texto curto/longo, número, data, seleção, checkbox, URL e moeda; a arquitetura deve permitir novos tipos. Obrigatoriedade é configurável globalmente ou por projeto; campos podem ser arquivados ou excluídos definitivamente.
- Registros de tempo: criador, gestores e administradores podem editar; gestores e administradores podem lançar tempo em nome de terceiros. Cada usuário pode manter um cronômetro ativo por tarefa, inclusive em várias tarefas simultaneamente.
- Próxima ocorrência recorrente pode ser criada imediatamente, em data programada ou próxima ao vencimento, conforme configuração da série.
- Dependências terão listas de tarefas predecessoras e sucessoras.
- Registros de tempo terão responsável, data, duração e descrição, com relatórios por pessoa, projeto e período; visibilidade configurável.
- O momento de criação da próxima ocorrência recorrente será configurável por série.
- Tarefas aceitarão links externos como referências; upload de arquivos fica fora do MVP.
- Cada usuário verá datas e horários no próprio fuso, com um fuso padrão do workspace.
- MVP incluirá List, Board, Calendar e Workload Views; filtros/visualizações salvos serão pessoais. A List View terá colunas personalizáveis (adicionar, remover e reorganizar), com título, status, prioridade, responsáveis, prazo, projetos, etiquetas e criador ativados por padrão; será agrupada por status, permitirá edição direta dos campos exibidos e editáveis e mostrará subtarefas como linhas independentes identificadas.

## Instrução para agentes e novas conversas

Antes de trabalhar, leia os três documentos de continuidade. Não peça novamente informações já registradas. Não invente decisões para questões em aberto: apresente opções ou registre uma proposta e aguarde validação. Quando uma decisão for confirmada ou o estado do projeto mudar, atualize os documentos correspondentes no repositório.

Consulte [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md) para retomar pelo próximo passo pendente.

## Diretrizes de custo e identidade visual

- O MVP deverá operar com custo recorrente de R$ 0, utilizando exclusivamente ferramentas e planos gratuitos; nenhum serviço pago poderá ser ativado sem aprovação explícita.
- Equipe inicial de três pessoas; arquitetura preparada para crescimento, sem dimensionamento ou contratação antecipada de infraestrutura.
- Identidade visual: fundo off-white, azul escuro empoeirado/fechado para navegação e detalhes. Cores funcionais permanecem independentes para status, prioridades, etiquetas, alertas e indicadores.
- A logo oficial será fornecida pelo usuário e incorporada posteriormente.
- UX inspirada em ClickUp e Notion, priorizando navegação intuitiva, hierarquia clara e interface limpa.
- Stack candidata gratuita: Next.js + TypeScript, PostgreSQL em plano gratuito (Neon ou alternativa equivalente), Drizzle ORM, autenticação open-source, Tailwind CSS e componentes acessíveis. Provedor e limites devem ser validados antes da implementação.
- A logo oficial fornecida (wordmark VALOR INTERNACIONAL, branca e com fundo transparente) deverá aparecer no canto superior esquerdo do gerenciador, preservando proporção e transparência.
- Arquitetura-base aprovada: Cloudflare Pages + Supabase + React/Vite/TypeScript.
- Endereço inicial: subdomínio gratuito fornecido pela Cloudflare; domínio próprio fica para uma etapa futura, se desejado.
- A especificação técnica inicial está em [docs/TECHNICAL_SPEC.md](docs/TECHNICAL_SPEC.md). Supabase foi mantido por integrar Auth, API, RLS e Realtime, reduzindo a necessidade de backend próprio no MVP; Neon permanece alternativa válida, mas exigiria camada de API/autorização adicional para esta SPA.
