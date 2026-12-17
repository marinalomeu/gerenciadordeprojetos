# Briefing do produto — Gerenciador de Projetos e Tarefas

**Status:** discovery / definição do MVP  
**Última consolidação:** 2026-12-17  
**Referência principal:** ClickUp  
**Referência complementar:** Notion, exclusivamente para documentação contextual mínima.

## 1. Visão do produto

Construir uma plataforma web responsiva para centralizar projetos, tarefas e demandas operacionais de uma equipe. O foco é gestão e execução do trabalho: responsabilidades, prazos, prioridades, andamento e visibilidade da operação.

O produto deve oferecer a capacidade operacional do ClickUp com uma experiência objetiva e menos complexa. O Notion é apenas uma referência para pequenas descrições e informações ligadas diretamente a projetos e tarefas. Não criar wiki, base de conhecimento ou repositório documental independente.

## 2. Contexto inicial

- A equipe possui atualmente dois projetos.
- Também existem tarefas e demandas do dia a dia que não pertencem a projeto algum.
- A quantidade de projetos deve poder crescer; não limitar a arquitetura a dois.
- O sistema será utilizado inicialmente por uma equipe de até cinco pessoas, com possibilidade de expansão futura.
- Apenas administradores podem convidar ou cadastrar novos usuários.
- A visibilidade padrão é geral: os membros podem visualizar os projetos e tarefas, mas projetos específicos podem ter acesso restrito.
- As permissões serão personalizáveis, partindo de perfis-base, sem limitar o produto a uma matriz rígida de quatro papéis.

## 3. Princípios e decisões já confirmadas

1. **Tarefas independentes:** é possível criar uma tarefa sem associá-la a projeto.
2. **Tarefas compartilhadas:** uma tarefa pode estar associada a um ou mais projetos.
3. **Identidade única:** tarefa compartilhada é um único registro, nunca cópias sincronizadas.
4. **Dados globais da tarefa:** status, responsável, datas, prioridade, descrição, comentários, subtarefas e histórico são únicos e iguais em todos os projetos relacionados.
5. **Central global:** deve existir uma visualização que reúna todas as tarefas, inclusive as sem projeto.
6. **Documentação enxuta:** descrições, comentários, anexos e links devem ficar contextualizados no projeto ou tarefa correspondente. Sem módulo autônomo de documentação.
7. **ClickUp-first:** ClickUp é a principal referência de funcionalidades e experiência; Notion é complementar e limitado.
8. **Datas opcionais:** início e entrega são campos independentes e opcionais.
9. **Prioridade padrão:** Urgent, High, Medium, Low e None.
10. **Responsáveis:** uma tarefa pode ter de zero a três responsáveis simultaneamente; o limite máximo é três.

## 4. Modelo conceitual de organização

- Workspace / ambiente da equipe
- Projetos
- Tarefas
- Subtarefas

Uma tarefa pode ter zero, um ou vários vínculos com projetos. O vínculo é muitos-para-muitos. A ausência de vínculo significa tarefa geral/independente.

**Regra de implementação:** não armazenar uma cópia da tarefa por projeto. Usar uma entidade Task e uma tabela/coleção associativa de vínculos Task–Project. Alterações feitas a partir de qualquer projeto devem refletir na mesma tarefa global.

## 5. Status oficiais

Os status padrão, nesta ordem, são:

| Ordem | Status | Significado |
|---:|---|---|
| 1 | Backlog | Demanda registrada, ainda não planejada |
| 2 | To plan | Demanda selecionada para planejamento |
| 3 | To do | Planejada e pronta para execução |
| 4 | Doing | Em execução |
| 5 | Waiting | Aguardando dependência, retorno ou condição externa |
| 6 | To Review | Aguardando revisão ou aprovação |
| 7 | Done | Concluída |

Esses status devem ser usados no Kanban, listagens, filtros e indicadores. Manter os rótulos em inglês. Personalização de status pode ser avaliada posteriormente, mas não está confirmada para o MVP.

## 6. Datas e pontualidade

Datas e horários são opcionais: o usuário pode informar apenas uma data ou também um horário. Ao marcar uma tarefa como Done, o sistema registra automaticamente a data e hora da conclusão, mas esse registro pode ser editado manualmente. Uma tarefa concluída pode ser reaberta; a conclusão anterior e as mudanças de status devem permanecer no histórico.

Cada tarefa pode ter:
- **Start date:** data e horário previstos para início, opcionais.
- **Due date:** data e horário limite de entrega, opcionais.
- Datas e horários podem ser informados separadamente; não são obrigatórios.

Nenhuma data é obrigatória para criar ou movimentar uma tarefa.

Classificações de prazo previstas:
- **Overdue:** tarefa não concluída cujo prazo de entrega já passou.
- **On time:** tarefa não concluída cujo prazo ainda não passou.
- **Done on time:** tarefa concluída na data limite ou antes dela.
- **Done late:** tarefa concluída depois da data limite.
- **No deadline:** tarefa sem data de entrega.

A classificação deve ser calculada pelo sistema a partir do due date, status/data real de conclusão e data corrente. Tarefas sem prazo não devem ser tratadas como atrasadas. O workspace terá um fuso horário padrão, e cada usuário visualizará datas e horários no próprio fuso. Regras de configuração e armazenamento/conversão ainda serão detalhadas.

## 7. Prioridades oficiais

Valores:
1. Urgent
2. High
3. Medium
4. Low
5. None

A prioridade é independente do status e pode mudar durante a execução. O padrão quando não definida é **None**.

## 8. Central de tarefas — módulo prioritário

Criar uma área **All Tasks / Todas as tarefas** que reúna todas as tarefas da equipe, com ou sem vínculo a projetos.

### Filtros requeridos
- Período de Start date.
- Período de Due date.
- Responsável.
- Projeto (incluindo opção de tarefas sem projeto e tarefas compartilhadas).
- Status (um ou vários).
- Situação do prazo: Overdue, On time, Done on time, Done late e No deadline.
- Prioridade.
- Criador da tarefa.

### Recursos requeridos
- Busca por título/nome, descrição, comentários e valores dos campos personalizados.
- Combinação simultânea de filtros.
- Ordenação por prazo, prioridade e data de criação.
- Limpeza rápida dos filtros.
- Cada usuário pode salvar suas próprias combinações de filtros e visualizações. No MVP, essas visualizações salvas são privadas do usuário; compartilhamento com a equipe fica fora do escopo inicial.

### Comportamento e organização da visualização
- Ao abrir All Tasks, a visualização inicial será **Board View**.
- Os filtros serão apresentados em uma barra superior com controles expansíveis.
- Tarefas associadas a vários projetos aparecerão em uma única linha/registro, exibindo todos os projetos associados; nunca haverá uma linha duplicada por projeto.
- Estarão disponíveis agrupamentos por status, responsável, prioridade, projeto e situação do prazo.

### Visualizações previstas
- **List View:** tabela agrupada sempre por status. As colunas poderão ser adicionadas, removidas e reorganizadas pelo usuário. Por padrão, serão exibidos título, status, prioridade, responsáveis, Due date, projetos associados, etiquetas e criador. A tabela permitirá edição direta nas células para todos os campos exibidos que sejam editáveis, respeitando as permissões do usuário. Subtarefas aparecerão como linhas independentes, identificadas como subtarefas.
- **Board View:** Kanban organizado sempre pelos sete status padrão, sem agrupamento alternativo. Cada cartão exibe título, prioridade, responsáveis, due date e projetos associados. Tarefas sem status definido são tratadas como Backlog.
  - A movimentação entre colunas pode ser feita por drag-and-drop ou pela alteração de status no menu do cartão.
  - Ações rápidas no cartão permitem alterar status, prioridade e responsáveis.

- **Calendar View:** tarefas distribuídas por datas.
- **Workload View:** distribuição das atividades por responsável.

As visualizações devem operar sobre os mesmos registros de tarefas; não criar dados duplicados. As quatro visualizações — List, Board, Calendar e Workload — fazem parte do MVP.

## 9. Módulos inicialmente previstos

- **Dashboard:** visão geral da operação.
- **My Tasks:** tarefas atribuídas ao usuário.
- **All Tasks:** central global de tarefas.
- **Projects:** gestão dos projetos.
- **Calendar:** calendário de entregas.
- **Indicators:** indicadores e relatórios.
- **Team:** usuários e permissões.

A lista é uma direção inicial. Dashboard, My Tasks, All Tasks, Projects, Calendar, Indicators e Team compõem a estrutura funcional prevista, com priorização de All Tasks, Projects e gestão de usuários.

### Criação, duplicação e modelos de tarefas
- A criação terá dois fluxos: formulário rápido e formulário completo.
- Título, status e prioridade são obrigatórios; demais campos permanecem sujeitos às regras já definidas.
- Ao criar uma tarefa dentro de um projeto, ele será associado automaticamente. O usuário poderá adicionar outros projetos no mesmo fluxo.
- A duplicação permitirá selecionar quais elementos da tarefa original serão copiados.
- Haverá modelos de tarefas globais, disponíveis para toda a equipe.

## 10. Campos e recursos de tarefa já identificados

Confirmados ou previstos:
- Título.
- Descrição/instruções contextuais.
- Um ou mais projetos associados (zero permitido).
- Status padrão.
- Prioridade padrão.
- Start date opcional.
- Due date opcional.
- Responsáveis: de zero a três usuários por tarefa (máximo de três).
- Criador.
- Comentários.
- Subtarefas completas: cada subtarefa possui título e descrição, até três responsáveis, status, prioridade, Start date e Due date próprios, além de comentários e histórico próprios. A hierarquia é limitada a um nível: subtarefas não podem conter outras subtarefas. A descrição de qualquer tarefa ou subtarefa pode incluir um checklist de itens marcáveis, com percentual de progresso calculado a partir dos itens concluídos; o checklist não altera o status da tarefa. Tarefas podem ser recorrentes (diárias, semanais, mensais e personalizadas); ao concluir uma ocorrência, o sistema cria uma nova tarefa para a próxima ocorrência e preserva o histórico da anterior. Uma tarefa pode depender de várias tarefas simultaneamente. Dependências sinalizam bloqueio, mas não impedem alterações ou início manual. No detalhe da tarefa, devem existir listas de tarefas das quais ela depende e de tarefas que dependem dela. Etiquetas podem ser criadas e editadas por todos os colaboradores. Estimativa de duração e registro de tempo efetivamente gasto são individuais por tarefa e subtarefa; o tempo pode ser registrado por cronômetro (iniciar/pausar/finalizar) e por lançamento manual. Cada registro de tempo contém responsável, data, duração e descrição do trabalho realizado. Devem existir relatórios de tempo por pessoa, projeto e período. A visibilidade dos registros é controlada por permissões configuráveis. O criador do registro, gestores e administradores podem editar apontamentos; gestores e administradores podem lançar tempo em nome de terceiros. Cada usuário pode manter um cronômetro ativo por tarefa, podendo ter cronômetros ativos em tarefas diferentes simultaneamente. O status da tarefa principal é manual e independente dos status das subtarefas; o sistema pode exibir o progresso agregado (por exemplo, 3 de 5 concluídas), mas não altera automaticamente o status da tarefa principal.
- Links externos relacionados à tarefa. Upload de arquivos não faz parte do MVP.
- Histórico de alterações.

Campos e recursos adicionais confirmados: recorrência diária, semanal, mensal e personalizada, incluindo seleção de dias específicos da semana/mês e intervalos personalizados (por exemplo, a cada 10 dias); dependências entre tarefas; múltiplas etiquetas por tarefa, com cores e filtros; estimativa de duração e registro de tempo efetivamente gasto. Ao editar uma série recorrente, o usuário poderá escolher entre alterar somente a próxima ocorrência ou todas as ocorrências futuras. Excluir uma ocorrência remove somente aquela ocorrência e não cancela as próximas. O limite de responsáveis está definido: até três por tarefa.

### Estrutura organizacional e participação em projetos
- A equipe poderá ser organizada em equipes/departamentos e subequipes.
- Um usuário pode participar de múltiplos projetos, sem limite definido.
- O criador do projeto, gestores e administradores podem gerenciar e convidar membros.
- As permissões são globais por usuário, iguais entre projetos. A autorização para acessar projetos restritos é uma regra de acesso separada.

## 11. Usuários, visibilidade e permissões

### Regras confirmadas
- A equipe inicial terá até cinco pessoas; a arquitetura não deve impor esse limite como teto técnico.
- Somente administradores podem convidar ou cadastrar usuários.
- A visibilidade padrão é ampla: membros podem visualizar todos os projetos e tarefas.
- Um projeto pode ser marcado como restrito, limitando sua visualização e acesso conforme as permissões atribuídas.
- As permissões devem ser personalizáveis. Administrador, Gestor/Líder, Colaborador e Visualizador podem servir como perfis-base, mas não serão uma estrutura fechada: deve ser possível ajustar permissões por perfil e, quando definido, por usuário ou projeto.
- Administradores e gestores podem excluir tarefas e projetos.
- O criador também pode excluir as próprias tarefas e projetos, respeitadas as regras de acesso e auditoria.
- A edição de tarefas é permitida a responsáveis, criadores, gestores e administradores. Usuários sem esses vínculos não recebem edição automaticamente.

### Matriz de permissões — decisões adicionais
- **Comentários:** autores, gestores e administradores podem editar e excluir comentários.
- **Links externos:** qualquer usuário com permissão para editar a tarefa pode adicionar, editar e remover seus links.
- **Campos personalizados:** administradores, gestores e criador do projeto podem gerenciar campos personalizados do projeto.
- **Registros de tempo:** todos os usuários com acesso de visualização à tarefa podem visualizar seus registros de tempo.
- **Produtividade:** cada usuário vê seus próprios dados; gestores e administradores podem consultar os dados da equipe.
- **Exclusão definitiva de tarefas:** permitida a administradores, gestores e criadores das respectivas tarefas.
- **Exclusão de projetos:** exclusiva de administradores.

### Matriz de permissões — decisões confirmadas
- **Comentários:** autor, gestores e administradores podem editar ou excluir.
- **Links externos:** quem pode editar a tarefa pode gerenciar seus links.
- **Campos personalizados:** administradores, gestores e criador do projeto podem criar, editar e excluir.
- **Registros de tempo:** qualquer pessoa com acesso de visualização à tarefa pode visualizar os apontamentos.
- **Produtividade:** cada pessoa visualiza os próprios dados; gestores e administradores visualizam os dados da equipe.
- **Exclusão definitiva de tarefas:** administradores, gestores e criadores das tarefas.
- **Exclusão de projetos:** somente administradores.

### Assistentes de IA e integrações
- Deve ser possível conceder autorização ao Claude e/ou ao ChatGPT para criar, editar e excluir tarefas.
- A autorização deve ser explícita e administrável pela equipe; não se presume acesso apenas por usar o sistema.
- A integração deve ser identificável como agente/integração, e não como uma pessoa da equipe.
- O desenho técnico deve prever registro de autoria e auditoria das ações executadas por IA, escopos de permissão configuráveis e possibilidade de revogar o acesso.
- Ainda precisam ser definidos o fluxo de conexão/autenticação, os detalhes técnicos dos escopos e a configuração operacional de auditoria. A autorização é geral por integração, limitada às permissões e à visibilidade do autorizador; a confirmação de ações destrutivas é configurável por integração.

### Decisões adicionais de projetos e integrações de IA
- Administradores e gestores podem criar projetos.
- As configurações de um projeto podem ser alteradas pelo criador do projeto, gestores e administradores.
- Em projetos restritos, usuários sem acesso podem ver que o projeto existe, mas não podem abrir o projeto nem visualizar suas tarefas.
- Claude e ChatGPT recebem uma autorização geral por integração, com acesso às tarefas e aos projetos que o usuário autorizador pode visualizar.
- A integração de IA nunca pode ter permissões superiores às do usuário que a autorizou.
- A exigência de confirmação humana para ações destrutivas é configurável por integração. A execução automática só é permitida quando explicitamente autorizada.
- A consulta ao histórico de ações das IAs é controlada por permissões configuráveis.

A matriz detalhada de permissões, inclusive para comentários, links relacionados, campos personalizados, registros de tempo, configurações e exclusão definitiva/restauração, permanece em aberto.

## 12. Interface e plataforma

Diretrizes iniciais:
- Aplicação web responsiva, utilizável em computador e celular.
- Estilo minimalista e profissional.
- Experiência inspirada principalmente no ClickUp.
- Evitar excesso de complexidade e informação visual.

A identidade visual, navegação definitiva e design system ainda serão definidos.

### Campos personalizados
- O sistema permitirá campos personalizados globais (disponíveis transversalmente) e campos específicos de cada projeto.
- Tipos confirmados para o MVP: texto curto, texto longo, número, data, seleção de opções, checkbox, URL e moeda.
- A arquitetura deverá permitir a inclusão de novos tipos de campo no futuro.
- A obrigatoriedade dos campos pode ser definida globalmente ou por projeto.
- Campos podem ser arquivados, preservando dados e histórico, ou excluídos definitivamente.
- A criação, edição, arquivamento e exclusão de campos seguirá permissões configuráveis por projeto.
- A obrigatoriedade pode ser configurada globalmente ou por projeto.
- Campos podem ser arquivados (preservando valores e histórico) ou excluídos definitivamente.
- Validações, opções de seleção, valores padrão, filtros e comportamento detalhado de edição ainda serão especificados.

## 13. Dashboard, indicadores e notificações

### Dashboard
O Dashboard deve reunir as três dimensões de informação:
- **Resumo operacional:** tarefas concluídas, atrasadas, em andamento e pendentes.
- **Visão por projeto e responsável:** distribuição e situação das tarefas por projeto e por pessoa.
- **Produtividade:** entregas no prazo e comparação entre tempo estimado e tempo efetivamente registrado.

### Notificações
- Canal confirmado para o MVP: notificações dentro da própria plataforma. WhatsApp está fora do escopo por enquanto.
- Os eventos notificáveis devem ser configuráveis individualmente, com possibilidade de ativar/desativar cada tipo.
- Eventos contemplados: atribuição de tarefa ao usuário; alteração de prazo ou responsável; comentário ou menção; prazo próximo; tarefa atrasada.
- Cada usuário poderá configurar também quais projetos deseja acompanhar.
- Para lembretes de prazo próximo, o padrão confirmado é enviar notificações push dentro do app em dois momentos: 24 horas e 1 hora antes do vencimento.
- Alterações em tarefas notificam todos os participantes da tarefa.
- Cada usuário poderá configurar os eventos que deseja receber, os projetos que deseja acompanhar e horários/períodos de recebimento, incluindo resumos programados.
- O canal do MVP permanece exclusivamente dentro da plataforma; WhatsApp e outros canais externos estão fora do escopo.

### Calendário
- O calendário exibe tarefas tanto pela Start date quanto pela Due date.
- Deve oferecer visualizações diária, semanal e mensal.
- A definição de dias úteis, fins de semana e feriados é individual por usuário; não há uma única configuração obrigatória para todo o workspace.

### Decisões de experiência do Dashboard e Workload
- O Dashboard terá uma estrutura padrão obrigatória, mas permitirá personalização dos widgets: adicionar, remover e reorganizar componentes dentro dessa estrutura.
- O período dos indicadores será selecionável pelo usuário. A escolha não precisa ser salva como preferência persistente.
- A visão por responsável apresentará quantidade de tarefas por status, tarefas atrasadas, carga estimada e tempo efetivamente registrado.
- A Workload View apresentará, por pessoa, quantidade de tarefas e soma das horas estimadas. Não haverá configuração de capacidade individual/disponibilidade horária no MVP.
- Componentes do Dashboard poderão oferecer detalhamento dos dados ou abrir All Tasks com filtros correspondentes; o comportamento poderá variar conforme o componente.

### Lixeira e restauração
- Tarefas excluídas permanecem na lixeira por 60 dias; após esse período, são removidas definitivamente.
- Qualquer usuário que tenha permissão para visualizar a tarefa poderá restaurá-la.

## 14. Documentação contextual

Permitido:
- Descrição e objetivo do projeto.
- Instruções e critérios de conclusão na tarefa.
- Comentários e histórico de discussão.
- Links e referências externas associados ao contexto da tarefa ou projeto.
- Campos personalizados globais e específicos por projeto.

Fora do escopo do MVP:
- Upload e armazenamento de arquivos/anexos. A plataforma aceitará links externos.

Fora do escopo:
- Wiki.
- Base de conhecimento independente.
- Repositório geral de documentos.
- Funcionalidades completas de Notion.

## 15. Tecnologia e arquitetura

Ainda não há stack aprovada neste briefing. A escolha deverá considerar:
- Banco de dados relacional, adequado a relações muitos-para-muitos entre tarefas e projetos.
- Autenticação individual.
- Controle de acesso por perfil.
- Integridade referencial para tarefas compartilhadas.
- Auditoria/histórico de alterações.
- Upload/armazenamento de arquivos não será implementado no MVP; links externos serão usados para referências.
- Arquitetura extensível sem antecipar complexidade desnecessária.

Não assumir fornecedor de banco, framework, hospedagem ou serviço de arquivos até uma decisão explícita.

## 16. Questões em aberto para o discovery

1. Quais áreas/departamentos usarão o sistema e como a equipe poderá crescer além das cinco pessoas iniciais?
2. (Resolvida) Uma tarefa pode ter até três responsáveis simultaneamente.
3. (Parcialmente resolvida) Campos personalizados globais e por projeto, tipos iniciais e gestão por permissões configuráveis definidos; faltam validações, obrigatoriedade, valores padrão e regras de filtro.
4. O checklist da descrição terá algum comportamento automático ou permanecerá independente do status da tarefa?
5. (Resolvida) Recorrência diária, semanal, mensal e personalizada; permite selecionar dias específicos da semana/mês e intervalos como a cada 10 dias.
6. (Resolvida) Dashboard reúne resumo operacional, visão por projeto/responsável e produtividade. Estrutura padrão obrigatória com widgets personalizáveis; período selecionável; indicadores por responsável com status, atrasos, estimativas e tempo registrado; Workload por quantidade e horas estimadas; detalhamento contextual ou abertura de All Tasks filtrada.
7. (Resolvida) Notificações exclusivamente internas no MVP, configuráveis por evento, projeto acompanhado e programação/horário de recebimento.
8. Detalhar a matriz de permissões personalizáveis por perfil, usuário e projeto; definir acesso a comentários, anexos, configurações e exclusão definitiva. Retenção da lixeira (60 dias) e restauração por qualquer usuário com permissão de visualização estão definidas.
9. Definir conexão e autenticação de Claude/ChatGPT, escopo por projeto, limites de autorização, auditoria e confirmação de exclusões.
10. (Resolvida) Quatro visualizações no MVP: List, Board, Calendar e Workload. Cada usuário pode salvar filtros/visualizações pessoais; compartilhamento fica fora do MVP. Calendar diário, semanal e mensal, exibindo Start date e Due date; dias não úteis/feriados configurados individualmente.
11. (Resolvida) Upload de arquivos fora do MVP; serão aceitos links externos.
12. (Resolvida) Datas e horários são opcionais; o workspace terá um fuso padrão e cada usuário visualizará os horários no próprio fuso.
13. (Resolvida) Ao marcar Done, registrar data/hora de conclusão com possibilidade de edição manual; tarefas podem ser reabertas mantendo histórico.
14. (Resolvida) Haverá dependências múltiplas entre tarefas, com sinalização de bloqueio sem impedir ações manuais; o detalhe exibirá listas de predecessoras e sucessoras.
17. (Parcialmente resolvida) Campos personalizados globais e por projeto; tipos iniciais confirmados, com expansão futura. Faltam validações e regras detalhadas.
18. (Parcialmente resolvida) Registros de tempo individuais, relatórios por pessoa/projeto/período e regras de edição/apontamento em nome de terceiros definidos; matriz de visibilidade detalhada pendente.
19. (Resolvida) Momento de criação da próxima ocorrência recorrente configurável por série: imediata, programada ou próxima ao vencimento.
20. (Resolvida) Obrigatoriedade de campos personalizados configurável globalmente ou por projeto; campos podem ser arquivados ou excluídos definitivamente.
21. (Resolvida) Criador, gestores e administradores podem editar apontamentos; gestores e administradores podem lançar tempo em nome de terceiros; um cronômetro por tarefa por usuário, permitindo vários simultâneos em tarefas diferentes.
15. Quais são os nomes e contextos dos dois projetos iniciais?
16. Qual stack, identidade visual e ambiente de deploy serão adotados?

## 17. Direção recomendada para o MVP

Priorizar:
1. Autenticação, usuários e permissões.
2. Projetos: criar, editar e visualizar.
3. Tarefas: CRUD completo, independentes ou vinculadas a vários projetos.
4. Status, prioridades e datas opcionais.
5. All Tasks com filtros combináveis, busca e visualizações pessoais salvas.
6. List, Board, Calendar e Workload Views.
7. Detalhe da tarefa com descrição, comentários e histórico básico.
8. Subtarefas completas, com campos e ciclo de vida próprios, hierarquia limitada a um nível, checklist opcional com progresso percentual na descrição de tarefas e subtarefas e status principal manual e independente. Também fazem parte do escopo funcional definido recorrência, dependências, etiquetas e estimativa/apontamento de tempo; regras de configuração e apresentação serão detalhadas antes da implementação.
9. Dashboard com resumo operacional, visão por projeto/responsável e produtividade.
10. Notificações exclusivamente internas, com eventos configuráveis.

As quatro visualizações e as notificações internas definidas fazem parte do escopo do MVP. Integração com canais externos fica fora do escopo por enquanto.

## 18. Regras para continuidade por qualquer agente ou conversa

- Ler primeiro `README.md`, este documento e `docs/DECISIONS.md`.
- Ler `docs/NEXT_STEPS.md` antes de iniciar trabalho novo.
- Tratar este repositório como fonte de verdade do produto.
- Não inventar decisões para itens em aberto; registrar propostas como propostas e pedir validação quando necessário.
- Ao tomar uma decisão com aprovação explícita, atualizar este briefing e `docs/DECISIONS.md`.
- Ao implementar funcionalidades, atualizar o status em `docs/NEXT_STEPS.md` e documentar mudanças de arquitetura.
- Preservar as regras fundamentais: tarefa sem projeto é válida; tarefa pode pertencer a vários projetos; tarefa compartilhada é uma única entidade com dados globais.
- Não iniciar desenvolvimento antes de fechar requisitos críticos e definir o MVP, salvo solicitação explícita.

## 19. Diretrizes aprovadas de custo, UX e identidade visual

- Custo operacional do MVP: R$ 0. Utilizar somente plataformas, serviços e planos gratuitos. Não contratar, habilitar ou migrar para serviços pagos sem aprovação explícita.
- Equipe inicial: três pessoas. A solução deve atender esse porte sem complexidade ou infraestrutura desnecessária, mantendo possibilidade de expansão.
- Interface: intuitiva, minimalista e profissional, inspirada em padrões de navegação e organização do ClickUp e do Notion, sem copiar suas interfaces.
- Identidade visual: fundo off-white para conforto visual; azul escuro empoeirado e fechado para navegação e elementos de destaque.
- Cores semânticas próprias continuam sendo usadas para status, prioridades, etiquetas, alertas e outros indicadores funcionais. Não substituir essas cores pelo azul institucional.
- A logo oficial será enviada pelo usuário e incorporada ao gerenciador após recebimento. Até lá, não definir logotipo substituto.
- Diretriz técnica: selecionar ferramentas com plano gratuito suficiente para o MVP. Stack candidata: Next.js + TypeScript, PostgreSQL em plano gratuito, Drizzle ORM, autenticação open-source, Tailwind CSS e componentes acessíveis. A escolha final dos provedores depende da validação dos limites e de manter custo zero.
- Limites de planos gratuitos (armazenamento, compute, tráfego, execução e notificações) devem ser documentados. Nenhuma ativação automática de plano pago; qualquer risco de cobrança deve ser sinalizado previamente.

## 20. Recomendações funcionais aprovadas como baseline para detalhamento

- Calendar: tarefas com ou sem horário conforme os dados cadastrados; Start date e Due date distintos aparecem como início e entrega, com representação do período entre eles quando ambos existem; tarefas sem horário ficam em área separada no dia; eventos mostram título, status, prioridade, responsáveis, projetos e etiquetas; criação por clique em data e alteração de datas por arrastar, respeitando permissões.
- Workload: uma linha por colaborador; quantidade de tarefas e horas estimadas; expansão para tarefas individuais; distribuição por status e atrasos; modos semanal e mensal; filtros por projeto, responsável e período. Sem capacidade individual configurável no MVP.
- Detalhe da tarefa: cabeçalho com título/status/prioridade/responsáveis; informações de projeto, datas, etiquetas e campos personalizados; descrição/checklist, subtarefas, dependências, comentários, links externos, estimativa/apontamentos e histórico.
- Formulários: criação rápida e completa; campos opcionais recolhidos inicialmente; validação imediata; salvamento explícito e indicação de alterações não salvas; confirmação para exclusão ou descarte de alterações.
- Campos personalizados: valores padrão opcionais e validação por tipo; filtros em All Tasks; campos arquivados deixam de aparecer em novas edições, preservando valores históricos; exclusão definitiva requer confirmação e aviso de perda dos valores.
- Tempo: acesso ao cronômetro no detalhe e em área global; indicador de cronômetro ativo; pausar/finalizar/editar registros; aviso ao iniciar outro cronômetro na mesma tarefa; relatórios por pessoa, projeto, tarefa e período; comparação estimado versus realizado; exportação CSV como recomendação sujeita à viabilidade sem custo.
- Dashboard: widgets padrão de resumo, projetos, minha operação, equipe, pontualidade, tempo e atividade recente; personalização já aprovada permanece.
- Notificações: central com lidas/não lidas, marcar individualmente ou todas, agrupamento por tarefa, navegação para a tarefa, preferências individuais e prevenção de duplicidade. Push conforme regras já aprovadas, sujeito à compatibilidade e viabilidade em plataformas gratuitas.
- Administração: manter perfis-base Admin, Manager/Leader, Collaborator e Viewer com permissões personalizáveis; matriz final deverá contemplar projetos/membros, tarefas, comentários, campos, tempo/relatórios, configurações, lixeira, exclusão definitiva e auditoria.
- IA: identidade própria por integração, autorização revogável e escopos configuráveis, auditoria; confirmação humana para exclusões como padrão inicial; nenhuma ação pode exceder permissões do autorizador.
- Organização: usuário pode pertencer a múltiplos departamentos; administração de departamentos e subequipes restrita a administradores no MVP.
- Configurações: idioma inicial pt-BR; BRL como moeda padrão sem bloquear outras moedas em campos; fuso do workspace definido por administrador; fuso individual detectado automaticamente com opção de alteração; desktop prioritário com experiência funcional em celular. Modo escuro fica fora da prioridade inicial.
## 21. Aplicação da logo

- A logo oficial fornecida pelo usuário é o wordmark branco “VALOR INTERNACIONAL”, em arquivo WebP com transparência.
- Deve aparecer no canto superior esquerdo da interface do gerenciador, na área de navegação/cabeçalho, preservando proporção e transparência; não aplicar fundo preto nem distorcer a marca.
- Como a marca é branca e a interface principal é off-white, a implementação deverá garantir contraste suficiente no espaço em que ela for exibida (por exemplo, uma área de navegação azul escuro). Não alterar as cores originais da logo.

## 22. Arquitetura-base aprovada

- Frontend: React + Vite + TypeScript.
- Hospedagem/publicação: Cloudflare Pages, inicialmente em subdomínio gratuito `*.pages.dev`.
- Backend gerenciado: Supabase Free, usando PostgreSQL, Auth e recursos necessários dentro das cotas gratuitas.
- Código-fonte e documentação: GitHub.
- Custo recorrente pretendido: R$ 0. Não ativar planos pagos nem recursos que gerem cobrança sem aprovação explícita.
- Restrições operacionais conhecidas do Supabase Free: 500 MB de banco, 5 GB de egress, 1 GB de Storage, ausência de backups automáticos e possibilidade de pausa após sete dias de baixa atividade. A aplicação deverá prever rotina de exportação/backup manual e monitoramento de cotas. Se a continuidade operacional exigir recurso pago, apresentar alternativas e pedir autorização antes de qualquer alteração.
- Cloudflare Pages Free oferece subdomínio `pages.dev` e limites de builds; verificar se a aplicação permanece como site estático e evitar Functions pagas/uso que exceda cotas gratuitas.

## 23. Justificativa da escolha do backend

Supabase permanece como backend aprovado para o MVP por integrar autenticação, PostgreSQL, Data API, RLS e Realtime, permitindo que a SPA React consuma operações autorizadas diretamente com políticas no banco e reduzindo a quantidade de backend próprio a construir e manter. Neon é alternativa tecnicamente válida, com maior cota de armazenamento gratuito e branching, mas a arquitetura recomendada para uma SPA nova exigiria camada intermediária de API/autorização e mais trabalho de implementação. A escolha poderá ser reavaliada se branching, capacidade ou necessidades operacionais justificarem a mudança. Detalhes em `docs/TECHNICAL_SPEC.md`.


## 24. Matriz de permissões aprovada

A matriz de permissões e suas regras contextuais foram fechadas e substituem a questão em aberto sobre permissões por perfil/usuário/projeto da seção 16.

- Perfis-base: Admin, Manager/Leader, Collaborator e Viewer.
- Permissões podem ser personalizadas por perfil, sem exceções individuais por usuário no MVP.
- As permissões são globais por usuário; acesso a projetos restritos é verificado separadamente.
- Administradores podem autorizar gestores específicos a administrar departamentos e subequipes. O papel de gestor, por si só, não concede essa capacidade.
- Viewer tem somente leitura dentro da plataforma, sem exportação de dados ou relatórios.
- Permanecem válidas as regras contextuais já definidas: responsáveis/criadores/gestores/admins editam tarefas; autores/gestores/admins moderam comentários; quem edita tarefa gerencia links; criador do projeto/gestores/admins configuram projeto e membros; somente admins excluem projetos; admins/gestores/criadores excluem definitivamente tarefas; qualquer usuário com acesso de leitura pode restaurar tarefa.
- Não permitir autoelevação de permissões nem concessão de autoridade superior à própria. Revogar acesso imediatamente ao remover membros, invalidar sessões de usuários desativados e auditar ações administrativas relevantes.
- A especificação técnica detalha capabilities, validação server-side e cenários de teste em `docs/TECHNICAL_SPEC.md`.

A questão sobre permissões da seção 16 está resolvida. A configuração de departamentos anteriormente descrita como exclusiva de administradores foi refinada: gestores podem administrá-los somente quando autorizados por um administrador.


## 25. Bootstrap do primeiro administrador e convites aprovados

- Não haverá cadastro público. O primeiro Admin será criado por bootstrap protegido, de uso único, com segredo temporário exclusivamente server-side; após a criação, o bootstrap fica desabilitado.
- Somente Admin convida/cadastra usuários na plataforma. Convites são individuais, vinculados ao e-mail, com token seguro de uso único e validade de sete dias. O destinatário confirma sua identidade, configura a conta e consome o convite. Admin pode revogar convites pendentes.
- O canal de entrega será escolhido na prova de conceito, priorizando custo zero. Não contratar provedor de e-mail nem habilitar serviço pago sem aprovação; se necessário, usar disponibilização controlada do link para compartilhamento pelo Admin.
- Criador do projeto, gestores e Admin podem adicionar ao projeto usuários já cadastrados, sem criar novas contas nem alterar seus perfis globais.
- Registrar eventos de criação, consumo, expiração e revogação dos convites sem armazenar tokens em texto puro. O último Admin ativo não pode ser removido/rebaixado sem substituição.
- Detalhes de implementação e testes constam em docs/TECHNICAL_SPEC.md.


## 26. Integrações pessoais com Claude e ChatGPT; notificações adiadas

A decisão mais recente, D-143 a D-145 em `docs/DECISIONS.md`, atualiza e prevalece sobre descrições anteriores deste briefing.

### Integrações de IA

- Cada usuário conecta sua própria conta Claude e/ou ChatGPT individualmente, sem credencial compartilhada da equipe e sem consumo de API pago pela plataforma.
- A conexão concede autorização explícita, revogável e com escopos configuráveis.
- A IA acessa somente projetos e tarefas que o usuário conectado pode visualizar e nunca herda permissões superiores às dele.
- Conforme escopos e permissões, a IA poderá consultar e criar/editar tarefas e subtarefas, alterar status/prioridade, comentar e excluir itens.
- Ações são auditadas. Confirmação humana para ações destrutivas é configurável por conexão; execução automática só quando explicitamente habilitada.
- A compatibilidade dos mecanismos de conexão, MCP remoto e uso da conta/assinatura individual será validada na POC. Não presumir que assinatura de produto inclui API ou conexão programática.

### Notificações

Notificações ficam adiadas e fora do escopo ativo por enquanto: não desenvolver central, push, lembretes, resumos, preferências ou agendadores. As descrições anteriores de notificações neste briefing ficam suspensas até nova aprovação explícita.


## 26.1. Disponibilidade das conexões MCP por plataforma

A validação documental de 17/12/2026 encontrou suporte oficial a conectores MCP remotos personalizados no Claude Free e em planos superiores, com limite de um conector personalizado no Free. Cada pessoa autentica sua própria conexão.

Para ChatGPT, a documentação consultada confirma servidores MCP personalizados em Business e Enterprise/Edu, com criação/publicação administrada no workspace. Não confirma disponibilidade equivalente em contas individuais Free, Plus ou Pro. A integração ChatGPT permanece desejada, mas sua entrega dependerá do plano/workspace de cada pessoa e não poderá gerar custo para a equipe. Não contratar plano Business nem API para contornar essa limitação sem aprovação.

A arquitetura candidata é um servidor MCP remoto em Cloudflare Workers, com Streamable HTTP, OAuth individual e autorização por usuário no backend Neon. Essa arquitetura ainda depende de POC e não está implementada.
