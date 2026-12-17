# Gerenciador de Projetos e Tarefas

Plataforma web responsiva para gestão de projetos, tarefas e demandas operacionais de equipe. O foco é execução do trabalho, responsabilidades, prazos, prioridades e visibilidade da operação.

**Fase atual:** implementação do backend inicial do MVP. O frontend demonstrativo, as migrations, a autenticação por sessão e os primeiros endpoints estão no repositório. A aplicação ainda não está conectada a um banco provisionado nem publicada. A integração MCP com Claude permanece adiada até existir API real.

## Fonte de verdade e continuidade

Este repositório é a fonte de verdade do produto. Qualquer pessoa, agente ou nova conversa deve ler os documentos abaixo antes de propor mudanças ou continuar o trabalho:

1. [Briefing completo do produto](docs/PRODUCT_BRIEF.md) — visão, escopo, regras, requisitos e questões em aberto.
2. [Registro de decisões](docs/DECISIONS.md) — decisões confirmadas e regras invariáveis.
3. [Próximos passos e estado atual](docs/NEXT_STEPS.md) — o que já foi definido e como continuar.
4. [Contratos HTTP da API](docs/API_CONTRACTS.md) — endpoints existentes, payloads, respostas e limitações atuais.\n5. [Plano da POC MCP com Claude](docs/CLAUDE_MCP_POC.md) — etapas, arquitetura candidata e critérios de validação.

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
- Somente Claude terá integração MCP no MVP. Cada usuário conecta sua própria conta; a integração respeita permissões e escopos, é revogável e auditável. ChatGPT fica fora do escopo atual.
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
- A logo oficial fornecida pelo usuário será aplicada no canto superior esquerdo.
- UX inspirada em ClickUp e Notion, priorizando navegação intuitiva, hierarquia clara e interface limpa.
- Stack aprovada: React + Vite + TypeScript, Cloudflare Pages + Pages Functions, Neon PostgreSQL e login fechado por três contas manuais (D-149), sem provedor externo. Drizzle ORM, Zod, Tailwind CSS e componentes acessíveis são a base técnica proposta.
- A logo oficial fornecida (wordmark VALOR INTERNACIONAL, branca e com fundo transparente) deverá aparecer no canto superior esquerdo do gerenciador, preservando proporção e transparência.
- Arquitetura-base revisada: Cloudflare Pages + Neon PostgreSQL + React/Vite/TypeScript; Cloudflare Pages Functions será a camada intermediária de API e autorização.
- Endereço inicial: subdomínio gratuito fornecido pela Cloudflare; domínio próprio fica para uma etapa futura, se desejado.
- A especificação técnica está em [docs/TECHNICAL_SPEC.md](docs/TECHNICAL_SPEC.md). Neon foi escolhido como backend PostgreSQL; a aplicação não acessará o banco diretamente pelo navegador. A API server-side em Cloudflare Pages Functions validará identidade e permissões antes de consultar o banco.


## Estado da implementação — 17/12/2026

- [x] Estrutura React + Vite + TypeScript criada.
- [x] Identidade visual inicial aplicada (off-white e azul escuro empoeirado).
- [x] Primeira tela navegável de All Tasks criada com dados demonstrativos locais; ainda não representa dados persistidos nem autenticação.
- [x] Base Drizzle para Neon criada, sem conexão ou provisionamento de banco.
- [x] Migration SQL inicial para workspace, membros, sessões, projetos, tarefas, vínculos N:N, responsáveis e histórico.
- [x] Endpoint de health-check criado; informa quando DATABASE_URL ainda não está configurada.
- [x] CI de aplicação criado para typecheck, testes e build.
- [x] CI da aplicação validado em execução anterior: typecheck, testes e build passaram.
- [x] Schema inicial expandido para membros, projetos restritos, tarefas, subtarefas, comentários, tags, dependências, tempo, campos personalizados, recorrência, links e auditoria.
- [x] Login fechado por allowlist de contas, PBKDF2-SHA256, sessões revogáveis e cookie HttpOnly/Secure/SameSite.
- [x] Endpoint de bootstrap de uso único para criar exatamente três contas, com ao menos um Admin; protegido por secret e sem senha em texto puro persistida.
- [x] Endpoints iniciais de autenticação, projetos e tarefas, com autorização server-side.
- [x] CI verde confirmado após o lote de backend: instalação, typecheck (incluindo Pages Functions), testes unitários e build.
- [ ] Completar operações de projeto, lixeira/restauração e regras de autorização configuráveis.
- [ ] Conectar frontend à API e substituir dados demonstrativos.
- [ ] Executar testes de integração com banco de teste.
- [ ] Provisionar Neon e configurar secrets (autorizado; passo a passo em [docs/DEPLOY.md](docs/DEPLOY.md)).
- [ ] Publicar no Cloudflare Workers (autorizado; repositório conectado ao Worker `gerenciadordeprojetos`; produção a partir da `main` — ver [docs/DEPLOY.md](docs/DEPLOY.md)). A API mantém o formato de Pages Functions e roda via `worker/`.


## API inicial (ainda sem banco conectado)

- `POST /api/auth/login`: login por e-mail e senha; respostas genéricas e rate limit por e-mail/IP com hashes.
- `GET /api/auth/me`: retorna a sessão autenticada.
- `POST /api/auth/logout`: revoga a sessão e limpa o cookie.
- `POST /api/admin/bootstrap`: rota de configuração única; exige `BOOTSTRAP_SECRET`, cria um workspace e exatamente três contas, com um Admin. Desabilita-se após o primeiro uso.
- `GET/POST /api/projects`: lista projetos visíveis e cria projetos para Admin/Manager.
- `GET/POST /api/tasks`: lista e cria tarefas, incluindo tarefas sem projeto e associação a múltiplos projetos.
- `PATCH/DELETE /api/tasks/:id`: atualiza tarefas e envia para lixeira com retenção prevista de 60 dias.

**Segurança e limites:** todas as rotas que leem ou alteram dados exigem sessão; o banco é acessado somente server-side. A rota de bootstrap não deve ser habilitada até o banco estar provisionado e as migrations aplicadas. O endpoint de health-check apenas verifica configuração da variável, não prova conectividade com o banco. O frontend ainda usa dados locais demonstrativos.
