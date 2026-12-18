# Registro de decisões — Gerenciador de Projetos e Tarefas

Este arquivo registra decisões explicitamente confirmadas. Propostas e dúvidas ficam no briefing como questões em aberto.

| ID | Decisão | Estado |
|---|---|---|
| D-001 | ClickUp é a principal referência de produto e experiência. | Confirmada |
| D-002 | Notion é apenas referência para documentação contextual pequena; não haverá wiki nem armazenamento documental independente. | Confirmada |
| D-003 | O sistema atende inicialmente uma equipe com dois projetos e tarefas cotidianas. | Confirmada |
| D-004 | Uma tarefa pode existir sem vínculo com projeto. | Confirmada |
| D-005 | Uma tarefa pode estar associada a vários projetos. | Confirmada |
| D-006 | Tarefa compartilhada é um único registro; todos os seus dados são únicos e sincronizados entre projetos. | Confirmada |
| D-007 | Status padrão, nesta ordem: Backlog, To plan, To do, Doing, Waiting, To Review, Done. | Confirmada |
| D-008 | Start date e Due date são campos independentes e opcionais. | Confirmada |
| D-009 | Prioridades padrão: Urgent, High, Medium, Low e None. | Confirmada |
| D-010 | Deve existir All Tasks com todas as tarefas, inclusive tarefas sem projeto. | Confirmada |
| D-011 | All Tasks deve permitir filtros por datas, responsável, projeto, status, pontualidade e prioridade, além de busca e ordenação. | Confirmada |
| D-012 | São previstas List, Board, Calendar e Workload Views. | Diretriz definida; escopo por validar |
| D-013 | A plataforma será web responsiva, com estilo minimalista e profissional. | Diretriz inicial |
| D-014 | Perfis considerados: Administrador, Gestores/Líderes, Colaboradores e Visualizadores. | Proposta, permissões pendentes |
| D-015 | Uma tarefa pode ter até três responsáveis simultaneamente (de zero a três). | Confirmada |
| D-016 | Subtarefas são completas e possuem título, descrição, até três responsáveis, status, prioridade, datas, comentários e histórico próprios. | Confirmada |
| D-017 | A hierarquia é limitada a um nível: subtarefas não podem conter subtarefas. Descrições de tarefas e subtarefas podem conter checklists com itens marcáveis. | Confirmada |
| D-018 | O status da tarefa principal é manual e independente dos status das subtarefas. O sistema exibe o progresso agregado das subtarefas, mas não altera automaticamente o status principal. | Confirmada |
| D-019 | Checklists na descrição de tarefas e subtarefas exibem percentual de progresso calculado pelos itens concluídos, sem alterar o status da tarefa. | Confirmada |
| D-020 | Tarefas podem ter recorrência diária, semanal, mensal e personalizada. | Confirmada |
| D-021 | O sistema terá dependências entre tarefas. | Confirmada |
| D-022 | Tarefas podem ter múltiplas etiquetas, com cores e possibilidade de filtragem. | Confirmada |
| D-023 | O sistema terá estimativa de duração e registro do tempo efetivamente gasto em tarefas. | Confirmada |
| D-024 | Ao concluir uma tarefa recorrente, o sistema cria uma nova tarefa para a próxima ocorrência e preserva o histórico da ocorrência concluída. | Confirmada |
| D-025 | Uma tarefa pode depender de várias tarefas simultaneamente; dependências sinalizam bloqueio, mas não impedem alterações ou início manual. | Confirmada |
| D-026 | Todos os colaboradores podem criar e editar etiquetas. | Confirmada |
| D-027 | Estimativas e registros de tempo são individuais por tarefa e subtarefa. O tempo pode ser registrado por cronômetro ou lançamento manual. | Confirmada |
| D-028 | A equipe inicial terá até cinco pessoas, sem impor esse limite como teto técnico futuro. | Confirmada |
| D-029 | Somente administradores podem convidar ou cadastrar novos usuários. | Confirmada |
| D-030 | A visibilidade padrão é geral, mas projetos específicos podem ser configurados como restritos. | Confirmada |
| D-031 | Administradores e gestores podem excluir tarefas e projetos; criadores também podem excluir os próprios itens. | Confirmada |
| D-032 | Edição de tarefas é permitida a responsáveis, criadores, gestores e administradores. | Confirmada |
| D-033 | Os perfis e permissões devem ser personalizáveis; os quatro papéis-base não formam uma matriz rígida. | Confirmada |
| D-034 | Deve ser possível autorizar Claude e/ou ChatGPT a criar, editar e excluir tarefas. A integração deve ter identidade própria, auditoria, escopos configuráveis e revogação; detalhes de conexão e limites ainda serão especificados. | Requisito confirmado; desenho de segurança pendente |
| D-035 | O Dashboard deve reunir resumo operacional, visão por projeto/responsável e indicadores de produtividade, incluindo entregas no prazo e tempo estimado versus realizado. | Confirmada |
| D-036 | Notificações serão disponibilizadas dentro da plataforma e via WhatsApp. | Superada pela D-040; WhatsApp fora do escopo do MVP |
| D-037 | Os eventos notificáveis (atribuição, alteração de prazo/responsável, comentário/menção, prazo próximo e atraso) serão configuráveis pelo usuário. | Confirmada |
| D-038 | List, Board, Calendar e Workload Views fazem parte do MVP. | Confirmada |
| D-039 | Cada usuário poderá salvar filtros e visualizações personalizadas privadas; compartilhamento com a equipe não entra no MVP. | Confirmada |
| D-040 | Notificações do MVP serão exclusivamente internas à plataforma; WhatsApp fica fora do escopo por enquanto. | Confirmada |
| D-041 | Start date e Due date podem conter data e horário opcionais; não há obrigatoriedade de horário. | Confirmada |
| D-042 | Ao marcar uma tarefa como Done, registrar data/hora de conclusão com possibilidade de edição manual. Reabertura é permitida e deve preservar o histórico. | Confirmada |
| D-043 | Exclusão de tarefas deve enviar o item para uma lixeira, permitindo restauração; regras de exclusão definitiva ainda serão definidas. | Confirmada |
| D-044 | Recorrência personalizada deve permitir selecionar dias específicos da semana e do mês e configurar intervalos próprios (ex.: a cada 10 dias). | Confirmada |
| D-045 | Tarefas permanecem na lixeira por 60 dias; após esse prazo, são removidas definitivamente. | Confirmada |
| D-046 | Qualquer usuário com permissão para visualizar uma tarefa pode restaurá-la da lixeira. | Confirmada |
| D-047 | Ao editar uma tarefa recorrente, o usuário escolhe entre alterar somente a próxima ocorrência ou todas as ocorrências futuras. | Confirmada |
| D-048 | Excluir uma ocorrência recorrente remove somente aquela ocorrência; as próximas ocorrências permanecem ativas. | Confirmada |
| D-049 | Preferências de notificações internas permitem configurar tipos de evento, projetos acompanhados e horários/programação de recebimento, incluindo resumos periódicos. | Confirmada |
| D-050 | O sistema permitirá campos personalizados globais e campos personalizados específicos por projeto. | Confirmada; tipos e regras pendentes |
| D-051 | No MVP, tarefas aceitarão links externos relacionados; upload e armazenamento de arquivos ficam fora do escopo. | Confirmada |
| D-052 | O workspace terá um fuso horário padrão, e cada usuário visualizará datas/horários no próprio fuso. | Confirmada; regras de configuração e armazenamento pendentes |
| D-053 | Campos personalizados aceitarão texto curto/longo, número, data, seleção de opções, checkbox, URL e moeda; a arquitetura permitirá adicionar tipos futuramente. | Confirmada |
| D-054 | Criação, edição e exclusão de campos personalizados terão permissões configuráveis por projeto. | Confirmada; matriz operacional pendente |
| D-055 | O detalhe de uma tarefa exibirá listas das tarefas das quais ela depende e das tarefas que dependem dela. | Confirmada |
| D-056 | A visibilidade dos registros de tempo será controlada por permissões configuráveis. | Confirmada |
| D-057 | Cada registro de tempo terá responsável, data, duração e descrição; haverá relatórios por pessoa, projeto e período. | Confirmada |
| D-058 | O momento de criação da próxima ocorrência de uma tarefa recorrente será configurável por série. | Confirmada |
| D-059 | A obrigatoriedade de campos personalizados pode ser configurada globalmente ou por projeto. | Confirmada |
| D-060 | Campos personalizados podem ser arquivados, preservando valores/histórico, ou excluídos definitivamente. | Confirmada |
| D-061 | A geração da próxima ocorrência pode ocorrer imediatamente após a conclusão, em data/horário programados ou próximo ao vencimento, conforme configuração da série. | Confirmada |
| D-062 | O criador do apontamento, gestores e administradores podem editar registros de tempo. | Confirmada |
| D-063 | Gestores e administradores podem lançar registros de tempo em nome de outros usuários. | Confirmada |
| D-064 | Cada usuário pode manter um cronômetro ativo por tarefa e ter cronômetros simultâneos em tarefas diferentes. | Confirmada |
| D-065 | A visibilidade dos relatórios de tempo é configurável por usuário e projeto. | Confirmada |
| D-066 | Administradores e gestores podem criar novos projetos. | Confirmada |
| D-067 | Configurações de um projeto podem ser alteradas pelo criador do projeto, gestores e administradores. | Confirmada |
| D-068 | Em projetos restritos, usuários sem acesso podem ver que o projeto existe, mas não podem abri-lo nem visualizar suas tarefas. | Confirmada |
| D-069 | Claude e ChatGPT terão uma autorização geral individual por integração, com acesso limitado às tarefas e projetos que o usuário autorizador pode visualizar. | Confirmada |
| D-070 | Uma integração de IA nunca pode exceder as permissões do usuário que a autorizou. | Confirmada |
| D-071 | A exigência de confirmação humana para ações destrutivas executadas por IA será configurável por integração; execução automática só será permitida quando explicitamente autorizada. | Confirmada |
| D-072 | A consulta ao histórico de ações das IAs será controlada por permissões configuráveis. | Confirmada |
| D-073 | Comentários podem ser editados ou excluídos por quem os escreveu, gestores e administradores. | Confirmada |
| D-074 | Quem pode editar uma tarefa também pode gerenciar seus links externos associados. | Confirmada |
| D-075 | Criação, edição e exclusão de campos personalizados são permitidas a administradores, gestores e criador do projeto. | Confirmada |
| D-076 | Todos os usuários com permissão para visualizar uma tarefa podem visualizar seus registros de tempo. | Confirmada |
| D-077 | Cada pessoa pode consultar seus próprios dados de produtividade; gestores e administradores podem consultar os dados da equipe. | Confirmada |
| D-078 | A exclusão definitiva de tarefas pode ser realizada por administradores, gestores e criadores das tarefas. | Confirmada |
| D-079 | A exclusão de projetos é exclusiva de administradores. | Confirmada |
| D-080 | A organização da equipe terá equipes/departamentos e permitirá subequipes. | Confirmada |
| D-081 | Um usuário pode participar de múltiplos projetos, sem limite definido. | Confirmada |
| D-082 | O criador do projeto, gestores e administradores podem gerenciar os membros do projeto. | Confirmada |
| D-083 | O criador do projeto, gestores e administradores podem convidar membros para o projeto. | Confirmada |
| D-084 | As permissões dos usuários são globais e não variam entre projetos. | Confirmada |
| D-085 | A criação de tarefas oferecerá formulário rápido e formulário completo. | Confirmada |
| D-086 | Título, status e prioridade são obrigatórios na criação de uma tarefa. | Confirmada |
| D-087 | Ao criar tarefa dentro de um projeto, esse projeto será associado automaticamente, mas será possível adicionar outros projetos. | Confirmada |
| D-088 | A duplicação de tarefas permitirá configurar quais elementos serão copiados. | Confirmada |
| D-089 | O sistema terá modelos de tarefas globais, disponíveis para toda a equipe. | Confirmada |
| D-073 | Comentários podem ser editados e excluídos por seus autores, gestores e administradores. | Confirmada |
| D-074 | Qualquer usuário com permissão para editar uma tarefa pode gerenciar os links externos associados a ela. | Confirmada |
| D-075 | Administradores, gestores e criador do projeto podem criar, editar e excluir campos personalizados no projeto, respeitadas as configurações de permissão aplicáveis. | Confirmada |
| D-076 | Registros de tempo são visíveis a todos os usuários que têm permissão para visualizar a tarefa correspondente. | Confirmada |
| D-077 | Cada usuário pode consultar seus próprios dados de produtividade; gestores e administradores podem consultar os dados da equipe. | Confirmada |
| D-078 | A exclusão definitiva de tarefas pode ser realizada por administradores, gestores e criadores das respectivas tarefas. | Confirmada |
| D-079 | A exclusão de projetos é restrita a administradores. | Confirmada |

| D-090 | Lembretes de prazo próximo serão enviados por push dentro do app em dois momentos: 24 horas e 1 hora antes do vencimento. | Confirmada |
| D-091 | Alterações em tarefas notificam todos os participantes da tarefa. | Confirmada |
| D-092 | O calendário exibirá tarefas pela Start date e pela Due date. | Confirmada |
| D-093 | O calendário oferecerá visualizações diária, semanal e mensal. | Confirmada |
| D-094 | Dias úteis, fins de semana e feriados serão configuráveis individualmente por usuário. | Confirmada |

| D-095 | Dashboard terá estrutura padrão obrigatória com widgets personalizáveis (adicionar, remover e reorganizar). | Confirmada |
| D-096 | O período dos indicadores será selecionável, sem obrigação de salvar a última escolha do usuário. | Confirmada |
| D-097 | Visão por responsável exibirá tarefas por status, atrasos, carga estimada e tempo efetivamente registrado. | Confirmada |
| D-098 | Workload exibirá quantidade de tarefas e horas estimadas por pessoa, sem configuração de capacidade individual no MVP. | Confirmada |
| D-099 | Componentes do Dashboard poderão detalhar dados ou abrir All Tasks com filtros correspondentes, conforme o componente. | Confirmada |

| D-100 | All Tasks abrirá inicialmente na visualização Board. | Confirmada |
| D-101 | Os filtros de All Tasks serão apresentados em uma barra superior com filtros expansíveis. | Confirmada |
| D-102 | Tarefas compartilhadas entre projetos serão exibidas em uma única linha, mostrando todos os projetos associados. | Confirmada |
| D-103 | All Tasks oferecerá agrupamentos por status, responsável, prioridade, projeto e situação do prazo. | Confirmada |
| D-104 | A busca de All Tasks considerará título, descrição, comentários e valores dos campos personalizados. | Confirmada |

| D-105 | O Board View utilizará sempre os sete status padrão como colunas, sem agrupamento alternativo. | Confirmada |
| D-106 | Cartões do Board exibirão título, prioridade, responsáveis, Due date e projetos associados. | Confirmada |
| D-107 | Tarefas sem status definido serão tratadas como Backlog no Board. | Confirmada |
| D-108 | A movimentação de cartões no Board poderá ocorrer por drag-and-drop ou alteração de status pelo menu do cartão. | Confirmada |
| D-109 | Ações rápidas dos cartões do Board permitirão alterar status, prioridade e responsáveis. | Confirmada |

| D-110 | A List View terá colunas personalizáveis, permitindo adicionar, remover e reorganizar colunas. | Confirmada |
| D-111 | Colunas padrão da List View: título, status, prioridade, responsáveis, Due date, projetos, etiquetas e criador. | Confirmada |
| D-112 | A List View será sempre agrupada por status. | Confirmada |
| D-113 | A List View permitirá edição direta nas células para todos os campos exibidos e editáveis, respeitando as permissões. | Confirmada |
| D-114 | Subtarefas serão exibidas na List View como linhas independentes, identificadas como subtarefas. | Confirmada |

## Regras invariáveis de domínio

- All Tasks abre inicialmente em Board e apresenta filtros em uma barra superior expansível.
- A List View permite personalizar colunas, é agrupada por status, oferece edição direta dos campos exibidos e editáveis conforme permissões e apresenta subtarefas como linhas independentes identificadas.
- Colunas padrão da List View: título, status, prioridade, responsáveis, Due date, projetos, etiquetas e criador.
- O Board utiliza sempre os sete status padrão como colunas; tarefas sem status definido são tratadas como Backlog.
- Cartões do Board exibem título, prioridade, responsáveis, Due date e projetos associados.
- Cartões podem ser movidos por drag-and-drop ou pelo menu; ações rápidas permitem alterar status, prioridade e responsáveis.
- Tarefas compartilhadas são exibidas uma única vez em All Tasks, com todos os projetos associados visíveis.
- All Tasks permite agrupamento por status, responsável, prioridade, projeto e situação do prazo.
- A busca de All Tasks considera título, descrição, comentários e valores dos campos personalizados.
- Uma tarefa pode ter zero, um ou vários projetos.
- Relação tarefa–projeto é muitos-para-muitos.
- Nunca duplicar uma tarefa para representá-la em mais de um projeto.
- Status, prioridade, datas, descrição, responsáveis (até três), comentários, subtarefas e histórico pertencem à tarefa, não ao vínculo com o projeto.
- Subtarefas têm campos e acompanhamento próprios: título, descrição, até três responsáveis, status, prioridade, datas, comentários e histórico.
- O limite de até três responsáveis também se aplica individualmente a cada subtarefa.
- A hierarquia de subtarefas tem apenas um nível; não há subtarefas aninhadas.
- Descrições de tarefas principais e subtarefas podem conter checklists marcáveis; checklist não cria uma nova tarefa nem altera automaticamente o status.
- O status da tarefa principal é controlado manualmente e não muda automaticamente com base nas subtarefas.
- A interface pode exibir o progresso agregado das subtarefas (ex.: 3 de 5 concluídas), sem sincronização automática do status principal.
- Checklists nas descrições de tarefas e subtarefas exibem percentual de conclusão dos itens; não alteram o status da tarefa.
- Recorrência será suportada em frequências diárias, semanais, mensais e personalizadas. Ao concluir uma ocorrência, criar uma nova tarefa para a próxima ocorrência e preservar o histórico da anterior.
- Uma tarefa pode depender de várias tarefas simultaneamente. Dependências sinalizam bloqueio, mas não impedem alterações ou início manual.
- Tarefas poderão ter várias etiquetas, com cores e filtros; todos os colaboradores podem criar e editar etiquetas.
- Tarefas e subtarefas terão estimativa de duração e registro de tempo próprios. O apontamento poderá ser feito por cronômetro (iniciar/pausar/finalizar) ou lançamento manual. Cada registro guarda responsável, data, duração e descrição; relatórios abrangem pessoa, projeto e período, com visibilidade configurável.
- Start date e Due date são opcionais e independentes; cada um pode incluir data e horário opcionais.
- Ao concluir uma tarefa, registrar data/hora com edição manual permitida; reabertura mantém histórico.
- Exclusão de tarefas envia para lixeira restaurável; retenção de 60 dias e exclusão definitiva após o prazo.
- Campos personalizados podem ser globais ou específicos por projeto; tipos iniciais: texto curto/longo, número, data, seleção, checkbox, URL e moeda, com expansão futura.
- Criação, edição, arquivamento e exclusão de campos personalizados seguem permissões configuráveis por projeto; obrigatoriedade pode ser global ou por projeto; arquivamento preserva valores/histórico e exclusão definitiva é distinta.
- Dependências são exibidas no detalhe por listas de predecessoras (tarefas das quais depende) e sucessoras (tarefas que dependem dela).
- Registros de tempo incluem responsável, data, duração e descrição; relatórios podem ser consultados por pessoa, projeto e período.
- Visibilidade dos registros de tempo é configurável por permissões.
- A criação da próxima ocorrência recorrente é configurável por série: imediatamente após conclusão, em data/horário programados ou próximo ao vencimento.
- O criador do apontamento, gestores e administradores podem editar registros de tempo.
- Gestores e administradores podem registrar tempo em nome de terceiros.
- Cada usuário pode manter um cronômetro ativo por tarefa e vários cronômetros simultâneos em tarefas diferentes.
- A visibilidade de relatórios de tempo é configurável por usuário e projeto.
- No MVP, referências e anexos contextuais serão representados por links externos; não haverá upload/armazenamento de arquivos.
- O workspace define um fuso horário padrão; cada usuário visualiza datas e horários no próprio fuso.
- Notificações do MVP são exclusivamente internas; canais externos estão fora do escopo por enquanto.
- O Dashboard mantém uma estrutura padrão obrigatória, com widgets que o usuário pode adicionar, remover e reorganizar.
- O período dos indicadores é selecionável e não precisa ser persistido entre sessões.
- Indicadores por responsável incluem distribuição por status, atrasos, carga estimada e tempo efetivamente registrado.
- Workload apresenta quantidade de tarefas e horas estimadas por pessoa; capacidade individual não é configurada no MVP.
- Componentes do Dashboard podem exibir detalhamento ou abrir All Tasks com filtros correspondentes.
- Preferências de notificação abrangem tipos de evento, projetos acompanhados e programação/horários de recebimento.
- Lembretes de prazo próximo são enviados por push dentro do app 24 horas e 1 hora antes do vencimento.
- Alterações em tarefas notificam todos os participantes da tarefa.
- O calendário exibe Start date e Due date e oferece modos diário, semanal e mensal.
- Dias úteis, fins de semana e feriados são configuráveis individualmente por usuário.
- Tarefas permanecem na lixeira por 60 dias; após esse prazo, são removidas definitivamente.
- Qualquer usuário com permissão para visualizar a tarefa pode restaurá-la.
- Ao editar uma série recorrente, é possível alterar somente a próxima ocorrência ou todas as futuras.
- Excluir uma ocorrência recorrente não cancela as próximas ocorrências.
- Recorrência personalizada aceita dias específicos da semana/mês e intervalos definidos pelo usuário.
- Nenhuma data de entrega significa No deadline, não atraso.
- Os sete status e cinco prioridades listados acima são os valores padrão aprovados.
- Somente administradores convidam/cadastram usuários.
- A visibilidade padrão é geral, com possibilidade de restringir projetos.
- Administradores e gestores podem excluir tarefas e projetos; criadores também podem excluir os próprios itens.
- Responsáveis, criadores, gestores e administradores podem editar tarefas.
- Permissões são personalizáveis; os papéis-base não são rígidos.
- Claude e ChatGPT podem receber autorização explícita para criar, editar e excluir tarefas. Ações de IA devem ser atribuíveis a uma identidade de integração, auditáveis e revogáveis.

## Como registrar novas decisões

Adicionar uma linha com identificador sequencial, descrição objetiva e estado (Confirmada, Proposta ou Rejeitada). Para decisões que alterem o comportamento do produto, atualizar também `docs/PRODUCT_BRIEF.md`.


- Criação de projetos é permitida a administradores e gestores; configurações do projeto podem ser alteradas por seu criador, gestores e administradores.
- Em projetos restritos, usuários sem acesso podem identificar a existência do projeto, mas não abrir o projeto nem visualizar suas tarefas.
- Integrações de IA atuam com autorização geral por integração, limitada à visibilidade e às permissões do usuário autorizador; nunca podem excedê-las.
- A confirmação humana para ações destrutivas por IA é configurável por integração, e a execução automática exige autorização explícita.
- A consulta à auditoria das ações de IA segue permissões configuráveis.

- Comentários podem ser editados e excluídos por seus autores, gestores e administradores.
- Quem pode editar uma tarefa também pode gerenciar seus links externos.
- Administradores, gestores e criador do projeto podem gerenciar campos personalizados do projeto.
- Registros de tempo são visíveis a todos que podem visualizar a tarefa correspondente.
- Cada usuário consulta seus próprios dados de produtividade; gestores e administradores consultam os dados da equipe.
- A exclusão definitiva de tarefas cabe a administradores, gestores e criadores das tarefas.
- A exclusão de projetos é restrita a administradores.

- Comentários podem ser editados ou excluídos por seus autores, gestores e administradores.
- Usuários com permissão para editar uma tarefa também podem gerenciar os links externos associados.
- Administradores, gestores e criadores do projeto podem criar, editar e excluir campos personalizados.
- Todos que podem visualizar uma tarefa podem visualizar seus registros de tempo.
- Cada pessoa visualiza seus próprios dados de produtividade; gestores e administradores visualizam os dados da equipe.
- Administradores, gestores e criadores podem excluir definitivamente tarefas.
- Somente administradores podem excluir projetos.

- A estrutura organizacional permite equipes/departamentos e subequipes.
- Usuários podem participar de múltiplos projetos, sem limite definido.
- Criador do projeto, gestores e administradores gerenciam e convidam membros para o projeto.
- As permissões são globais por usuário e não variam entre projetos; o acesso a projetos restritos continua sendo controlado separadamente.

- A criação de tarefas oferece dois fluxos: formulário rápido e formulário completo.
- Título, status e prioridade são obrigatórios ao criar uma tarefa.
- A criação dentro de um projeto associa esse projeto automaticamente, permitindo adicionar outros projetos.
- A duplicação de tarefas permite configurar quais elementos serão copiados.
- Modelos de tarefas são globais e disponíveis para toda a equipe.

## Decisões adicionais — D-115 a D-124

- **D-115 — Custo zero:** MVP deve operar exclusivamente com plataformas e planos gratuitos, com custo recorrente de R$ 0. Nenhum serviço ou plano pago pode ser ativado sem aprovação explícita.
- **D-116 — Porte inicial:** equipe inicial de três pessoas; evitar infraestrutura e complexidade desnecessárias, mantendo arquitetura expansível.
- **D-117 — Identidade visual:** fundo off-white e azul escuro empoeirado/fechado para navegação, detalhes e destaques.
- **D-118 — Cores semânticas:** manter cores próprias para status, prioridades, etiquetas, alertas e indicadores; não substituir pelo azul institucional.
- **D-119 — Logo:** incorporar a logo oficial que será fornecida pelo usuário; não criar substituta antes do recebimento.
- **D-120 — Referências de UX:** inspiração em ClickUp e Notion para navegação, organização, hierarquia e facilidade de uso, sem reprodução literal.
- **D-121 — Calendar:** eventos respeitam horários cadastrados; Start date e Due date indicam início e entrega e podem representar período contínuo; tarefas sem horário ficam em área separada; cartão exibe título, status, prioridade, responsáveis, projetos e etiquetas; criação por clique e alteração de datas por arrastar, respeitando permissões.
- **D-122 — Workload e detalhe:** Workload por colaborador com quantidade, horas estimadas, expansão de tarefas, status, atrasos, modos semanal/mensal e filtros; detalhe da tarefa reúne campos, descrição/checklist, subtarefas, dependências, comentários, links, tempo e histórico.
- **D-123 — Formulários e campos:** criação rápida/completa com campos opcionais recolhidos, validação imediata, salvamento explícito e aviso de alterações não salvas; campos personalizados aceitam valores padrão e validação por tipo, filtros, arquivamento preservando histórico e exclusão definitiva confirmada.
- **D-124 — Operação e administração:** baseline de UX para cronômetros, relatórios, Dashboard, notificações, matriz de permissões, integração IA, departamentos e configurações gerais conforme detalhado no Product Brief. Implementação condicionada à viabilidade em planos gratuitos e sem custos adicionais.
- **D-125 — Aplicação da logo:** usar a logo oficial VALOR INTERNACIONAL fornecida pelo usuário no canto superior esquerdo do gerenciador, preservando proporção, transparência e cores originais. Por ser branca, posicioná-la sobre superfície escura com contraste adequado, sem criar fundo preto isolado.
- **D-126 — Arquitetura-base:** aprovada a combinação Cloudflare Pages + Supabase + React/Vite/TypeScript, mantendo custo recorrente de R$ 0 e usando somente recursos gratuitos. GitHub permanece como fonte de verdade do código e documentação.
- **D-127 — Endereço inicial:** publicar inicialmente em subdomínio gratuito da Cloudflare (`*.pages.dev`); domínio próprio não faz parte da primeira etapa.
- **D-128 — Limites e continuidade:** considerar limites do Supabase Free (500 MB de banco, 5 GB egress, 1 GB Storage, sem backups automáticos e pausa possível após sete dias de baixa atividade); prever exportação manual periódica e monitoramento. Nenhum upgrade ou serviço com cobrança sem autorização explícita.
- **D-129 — Justificativa do backend:** manter Supabase no MVP por integrar Auth, PostgreSQL, Data API, RLS e Realtime e reduzir a necessidade de backend próprio. Neon permanece alternativa válida, com vantagens em armazenamento gratuito e branching, mas exigiria camada intermediária de API/autorização para a SPA e maior esforço de implementação. Reavaliar se os requisitos mudarem; não provisionar serviços sem autorização.


## Revisão de arquitetura — D-130 a D-133

- **D-130 — Neon como backend PostgreSQL:** Neon substitui Supabase como provedor de banco de dados do MVP. Usar Neon Free, sem ativar plano pago ou serviço com cobrança sem autorização explícita. Esta decisão substitui a escolha anterior de Supabase registrada em D-126 e a justificativa D-129.
- **D-131 — Camada server-side:** a aplicação React/Vite não acessará Neon diretamente do navegador. Cloudflare Pages Functions será a camada intermediária proposta para API, autenticação de requisições, autorização por usuário/projeto e acesso ao banco. A viabilidade e limites gratuitos devem ser validados em protótipo antes da implementação completa.
- **D-132 — Neon Auth (superada por D-149):** a preferência anterior por Neon Managed Better Auth foi cancelada. O MVP usará três contas manuais com e-mail/senha e sessão server-side. A API continuará validando permissões em cada operação.
- **D-133 — Cotas e proteção contra cobrança:** operar somente dentro do Neon Free. Referência consultada em dezembro de 2026: 100 CU-hours/projeto/mês, 1 GB Postgres/projeto, 5 GB de transferência pública/projeto/mês, 10 branches/projeto, até 60.000 MAU em Managed Better Auth, scale-to-zero após 5 minutos, 6 horas de histórico de restauração e uma snapshot manual. Monitorar cotas; ao esgotá-las, aceitar indisponibilidade temporária até renovação ou solicitar aprovação antes de qualquer upgrade. Manter backup/exportação externa testada.

- **D-126 e D-128 — Supersedidas:** a arquitetura Supabase e suas limitações específicas deixam de ser vigentes. Permanecem válidas as decisões gerais de Cloudflare Pages, React/Vite/TypeScript, subdomínio gratuito, custo zero e monitoramento.


## Matriz de permissões — D-134 a D-138

- **D-134 — Perfis-base e permissões:** manter Admin, Manager/Leader, Collaborator e Viewer. Os perfis são personalizáveis por papel, mas não haverá exceções individuais por usuário no MVP. Permissões globais não variam entre projetos; acesso a projetos restritos é uma verificação contextual separada.
- **D-135 — Departamentos e subequipes:** somente gestores expressamente autorizados por um administrador podem administrar departamentos e subequipes. A autorização deve ser concedida pelo administrador e não decorre automaticamente do papel de gestor.
- **D-136 — Viewer:** o perfil Viewer tem acesso somente de leitura dentro da plataforma e não pode exportar relatórios ou dados.
- **D-137 — Regras contextuais:** edição de tarefas permanece permitida a responsáveis, criadores, gestores e administradores; comentários podem ser editados/excluídos por seus autores, gestores e administradores; gerenciamento de links acompanha a permissão de editar a tarefa. Criador do projeto, gestores e administradores podem configurar o projeto e gerenciar seus membros. Apenas administradores excluem projetos. Exclusão definitiva de tarefas cabe a administradores, gestores e criadores da tarefa; restauração da lixeira cabe a qualquer usuário com permissão de visualizar a tarefa.
- **D-138 — Segurança administrativa:** usuários não podem conceder a si próprios permissões nem conceder permissões superiores às suas. Remoção de acesso deve revogar imediatamente a autorização correspondente; desativação de usuário invalida suas sessões. Ações administrativas relevantes devem gerar auditoria. O último administrador ativo não pode ser removido/rebaixado sem que outro administrador seja definido.


## Bootstrap inicial e convites — D-139 a D-142

- **D-139 a D-142 — Bootstrap e convites (superados por D-149):** os fluxos de primeiro Admin, convites de plataforma e convites de projeto não serão implementados no MVP. Haverá três contas criadas manualmente. A associação dos três usuários aos projetos será feita na configuração inicial; mudanças posteriores serão administrativas.


## Integrações de IA e adiamento de notificações — D-143 a D-145

- **D-143 — Integrações de IA aprovadas:** Claude e ChatGPT poderão conectar-se à plataforma por uma integração remota baseada em MCP (Model Context Protocol), sujeita à validação de compatibilidade e segurança na POC. Cada integração terá identidade própria, credencial independente, autorização explícita, escopos configuráveis e possibilidade de revogação.
- **D-144 — Limites, custos e autorização de IA:** a plataforma não contratará nem custeará APIs de modelos da OpenAI ou Anthropic; a integração deverá utilizar os mecanismos e limites da própria conta/serviço do usuário, quando tecnicamente compatíveis. A IA poderá consultar projetos e tarefas e, conforme os escopos concedidos, criar/editar tarefas, subtarefas, status, prioridades e comentários, além de excluir itens quando autorizada. Toda operação respeitará os dados e as permissões do usuário autorizador, sem possibilidade de elevação. Ações executadas serão auditáveis. A confirmação humana para ações destrutivas será configurável por integração; execução sem confirmação só ocorrerá quando explicitamente habilitada.
- **D-145 — Notificações adiadas:** notificações, push, lembretes e resumos ficam fora do escopo de trabalho atual e não serão detalhados nem implementados nesta etapa. Decisões anteriores sobre notificações ficam suspensas até retomada explícita do tema; isso não representa aprovação de qualquer implementação ou custo relacionado.


## Validação de compatibilidade MCP — D-146

- **D-146 — Disponibilidade por plataforma e requisito de custo zero:** a pesquisa da documentação oficial em 17/12/2026 confirmou que conectores MCP remotos personalizados estão disponíveis no Claude Free, Pro, Max, Ultra, Team e Enterprise; no Free há limite de um conector personalizado. Para ChatGPT, a documentação oficial consultada descreve suporte a servidores MCP personalizados nos planos Business e Enterprise/Edu, com criação/publicação administrada no workspace. Não há confirmação de suporte equivalente em contas individuais Free, Plus ou Pro. Portanto, o requisito de conexão individual com Claude e ChatGPT permanece como objetivo de produto, mas a integração ChatGPT fica condicionada à disponibilidade do plano/workspace de cada usuário e não poderá exigir que a equipe contrate plano pago ou API. A POC deve validar o fluxo individual de autorização e revogação no ChatGPT Business/Enterprise/Edu antes de declarar suporte. A documentação oficial e os limites devem ser revalidados antes do lançamento.

- **D-147 — Arquitetura candidata para MCP remoto:** adotar como hipótese de POC um endpoint MCP remoto em Cloudflare Workers, com transporte Streamable HTTP e OAuth por usuário, integrado à camada server-side que aplica as permissões do workspace no Neon. A documentação Cloudflare apresenta implementação de servidor MCP remoto e OAuth com Workers; a viabilidade dentro do Free deve ser medida. Não é autorização para provisionar/deployar. O limite documentado de Workers Free inclui 100.000 requisições/dia e 10 ms de CPU por requisição; uso real, custo zero, compatibilidade de clientes e limites devem ser testados.


## Revisão do escopo de IA — D-148

- **D-148 — Somente Claude no MVP:** a integração com ChatGPT fica retirada do escopo atual. O MVP terá exclusivamente integração individual com Claude via MCP remoto. Cada usuário conecta sua própria conta Claude; permanecem válidas as regras de autorização explícita, escopos, limite às permissões do usuário, auditoria, revogação e confirmação configurável para ações destrutivas definidas em D-143/D-144. Não contratar nem custear API da Anthropic; utilizar os mecanismos e limites da conta/serviço do próprio usuário, sem presumir que uma assinatura inclui API. A arquitetura, a POC e os critérios de aceite devem considerar somente Claude. Qualquer retomada de ChatGPT exige nova decisão explícita.


## Revisão de acesso — 2026-12-17

| ID | Decisão | Estado |
|---|---|---|
| D-154 | Ao excluir um projeto **restrito**, as tarefas que só pertencem a ele vão para a lixeira (restauráveis por 60 dias) e ficam visíveis apenas para quem participava do projeto (`task_private_access`, gravada no momento da exclusão). Tarefas que também estão em outros projetos seguem neles. Restaurada, a tarefa volta sem projeto e visível para a equipe. Em projeto comum, nada muda: as tarefas só perdem o vínculo. Decidido pela responsável pelo produto em 17/12/2026. | Confirmada |
| D-155 | Campos de texto longo (descrições de tarefa, projeto, meta e sprint, comentários e campos personalizados de texto longo) têm atalhos de escrita no estilo Notion: “- ” vira tópico “•”, “1. ” numera, Enter continua a lista e Enter em item vazio encerra, Tab/Shift+Tab recuam, “[] ” cria item de checklist e “->”, “<-”, “=>”, “<->” viram setas. O conteúdo continua salvo como texto puro, sem editor rico nem dependência nova, e a exibição alinha tópicos, numeração e caixinhas. Pedido da responsável pelo produto em 18/12/2026. | Confirmada |
| D-156 | Refinamento visual aprovado pela responsável pelo produto em 18/12/2026, mantendo off-white e azul empoeirado: etiquetas translúcidas (fundo na cor com transparência e contorno de 1px) para status, prioridade, prazo, projetos e selos; avatares com iniciais coloridas sobre fundo claro; paleta de projetos de média saturação atribuída pela ordem de criação (sem repetição até o 9º projeto); filete com a cor do projeto nos cards do quadro e topo das colunas na cor do status; cabeçalhos com brilho suave e menu lateral em degradê. Fontes Inter (texto) e Plus Jakarta Sans (títulos e números) passam a ser empacotadas com o app via Fontsource, sem serviço externo. | Confirmada |
| D-161 | Atualização automática da tela, sem recarregar a página: um contador no banco (`data_revision`, migração 0009) avança por gatilho a cada alteração nos dados de trabalho (tarefas, comentários, projetos, sprints, metas, membros etc.; sessões, auditoria e tokens do Claude ficam de fora). O app consulta `GET /api/changes` a cada 15 s e, quando o número muda, recarrega tarefas, projetos, o detalhe da tarefa aberta e sprints/metas. Para poupar o Neon Free, só consulta com a aba visível e com a pessoa ativa nos últimos 5 minutos (volta a conferir na hora ao voltar), e adia a recarga enquanto a pessoa digita. Alternativa de tempo real com WebSocket (Durable Objects) fica para depois, se 15 s não bastar. Pedido da responsável pelo produto em 18/12/2026. | Confirmada |
| D-160 | Conexão individual com Claude por servidor MCP remoto no próprio Worker (`/mcp`, Streamable HTTP com respostas JSON, sem dependências novas) e OAuth 2.1 com PKCE S256 (`/oauth/*`, metadados em `/.well-known/*`, registro dinâmico só para endereços de retorno do Claude ou locais). Cada pessoa autoriza a própria conta numa tela de consentimento do app (`#/conectar-claude`) e escolhe os escopos: leitura (sempre), criar/editar/comentar (padrão ligado) e mover para a lixeira (padrão desligado), com “pedir minha confirmação antes” ligado por padrão. As ferramentas rodam pelas mesmas rotas da API em nome da pessoa, então o Claude nunca passa das permissões dela (Viewer: só leitura). Tokens de 1 hora, renovação de 60 dias com rotação, todos guardados só como hash; o token não abre a API REST e o cookie não abre o MCP. Revogar em Configurações corta o acesso na hora. Ações de escrita ficam na auditoria (`ai.tool_call`) e comentários levam a marca “— enviado pelo Claude”. Não altera D-149: o login das pessoas continua por e-mail e senha. Substitui a prova de conceito em `experiments/claude-mcp-poc`. Migração 0008. | Confirmada |
| D-159 | Cada pessoa da equipe tem uma cor fixa na bolinha do perfil, reconhecida pelo primeiro nome: Marina rosa (#d6487f), Vyctor verde (#2f9e7a) e Daniel azul (#3a6fd1). Outras pessoas continuam com a cor calculada pela paleta. Pedido da responsável pelo produto em 18/12/2026. | Confirmada |
| D-158 | Regras automáticas de subtarefas: quando uma subtarefa entra em Doing, Waiting, To Review ou Done e a tarefa mãe ainda está em Backlog, To plan ou To do, a mãe vai para Doing (as outras subtarefas não mudam). Concluir a mãe conclui as subtarefas em aberto; as descartadas continuam descartadas. Novo status cinza “Discarded”, depois de Done, para tarefas descartadas mas não apagadas: não conta como aberta nem atrasada, não entra nos percentuais de progresso (projetos, sprints, metas, subtarefas), não é levada para o próximo sprint e não bloqueia dependências. O nome é provisório (migração 0007). No detalhe, o painel de comentários pode ser recolhido; a preferência fica salva no navegador e começa recolhido. Pedido da responsável pelo produto em 18/12/2026. | Confirmada |
| D-157 | Subtarefas passam a ser tarefas completas (nome, status, prioridade, datas, responsáveis, projetos, comentários, tempo, dependências), ligadas à tarefa mãe por `tasks.parent_task_id` (migração 0006, que converte as subtarefas antigas preservando o id). Uma só camada: subtarefa não tem subtarefas. Elas aparecem em todas as visões (quadro, lista, calendário) com o selo “Subtarefa”, e os cartões mostram o selo de dependência “Bloqueada” (há dependência em aberto) ou “Liberada”. Subtarefas podem depender umas das outras. Enviar a mãe para a lixeira leva as subtarefas junto; restaurar a mãe as traz de volta; restaurar sozinha uma subtarefa cuja mãe está na lixeira a torna independente. Recorrência copia as subtarefas para a próxima ocorrência. No detalhe, o cronômetro fica no topo e as seções ganham cor. Pedido da responsável pelo produto em 18/12/2026. | Confirmada |
| D-153 | Sprints e metas passam a ser salvos no banco (migração 0004): sprints com no máximo um ativo por workspace, vínculo N:N tarefa ↔ sprint (a pendência levada adiante fica nos dois), metas com 1 a 5 resultados-chave, tarefas vinculadas e check-ins. A interface lê tudo por `GET /api/planning` e grava pelas rotas descritas em docs/SPRINTS_E_METAS.md. | Confirmada |
| D-152 | Cada pessoa troca a própria senha em Configurações (`POST /api/auth/password`, encerra as outras sessões). O Admin, em Equipe, muda perfil, define senha provisória e desativa/reativa contas (`PATCH /api/members/:id`); desativar encerra as sessões e libera vaga no limite de três contas ativas. O Admin não pode desativar a si mesmo nem retirar o próprio perfil de Admin. | Confirmada |
| D-151 | O bootstrap aceita de uma a três contas (ao menos um Admin). Contas restantes são criadas depois pelo Admin em Equipe (`POST /api/members`), respeitando o limite de três contas ativas por workspace; não há convite nem cadastro público. Refina D-149. | Confirmada |
| D-149 | O acesso ao MVP será fechado para exatamente três contas cadastradas manualmente por um administrador. Login por e-mail e senha; sem cadastro público, convites, OAuth ou provedor externo de identidade. E-mails não cadastrados não podem iniciar sessão. Senhas serão armazenadas somente como hashes seguros; sessões serão validadas no servidor. | Confirmada |

D-149 substitui, para o MVP, os fluxos anteriores de bootstrap, convites e Neon Managed Better Auth. A autorização funcional por papel e projeto continua válida; esta decisão simplifica somente a autenticação e o provisionamento das três contas.

## Hospedagem — D-150

- **D-150 — Cloudflare Workers com arquivos estáticos:** o repositório foi conectado a um Worker (Workers Builds), caminho atual recomendado pelo Cloudflare, em vez de um projeto Pages. A SPA é servida como assets e `/api/*` executa os mesmos handlers de `functions/api` por meio de `worker/` (roteador próprio, sem dependências novas). Continua no plano gratuito. PBKDF2 limitado a 100.000 iterações, o máximo do WebCrypto do Workers.
