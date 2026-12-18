import type {
  WorkspaceMember,
  CustomFieldDefinition, ProjectDetailResponse, ProjectMember, ProjectSummary, SessionUser, TaskDetailResponse, TaskPriority, TaskRecurrence, TaskStatus, TaskSummary, WorkspaceTag
} from "../lib/api/contracts";
import { ApiError } from "../lib/api/client";
import { addDays, diffDays, normalizeDate, todayISO } from "../utils/dates";
import { validateDraft, type ApiValue } from "../utils/customFields";
import { nextOccurrence } from "../utils/recurrence";
import type { DemoTaskExtras, PersonRef } from "./extras";
import type { WorkspaceSource } from "./sources";

/**
 * MODO DEMONSTRAÇÃO — dados fictícios mantidos apenas em memória.
 * Implementa a mesma interface do cliente HTTP para permitir revisar a
 * experiência sem banco provisionado. Nada é enviado ao servidor nem salvo;
 * recarregar a página recria os dados iniciais.
 */

export const DEMO_USER: SessionUser = {
  id: "demo-ana", email: "ana@exemplo.com", displayName: "Ana Ribeiro", role: "Admin", timezone: "America/Sao_Paulo"
};

const people: ProjectMember[] = [
  { id: "demo-ana", displayName: "Ana Ribeiro", email: "ana@exemplo.com" },
  { id: "demo-bruno", displayName: "Bruno Costa", email: "bruno@exemplo.com" },
  { id: "demo-carla", displayName: "Carla Mendes", email: "carla@exemplo.com" }
];
/** Perfis e desativações da prévia (só em memória). */
const demoRoles: Record<string, WorkspaceMember["role"]> = { "demo-ana": "Admin", "demo-bruno": "Manager", "demo-carla": "Collaborator" };
const demoInactive = new Set<string>();
const ref = (id: string): PersonRef => {
  const p = people.find(x => x.id === id) ?? people[0];
  return { id: p.id, displayName: p.displayName };
};

interface DemoProject extends ProjectSummary { createdBy: string; memberIds: string[] }
type Detail = Omit<TaskDetailResponse, "task" | "permissions" | "subtasks" | "parent"> & { createdBy: string };
/** Campos de relação calculados a cada leitura (como a API faz). */
const NO_RELATIONS = { parent_task_id: null, parent_title: null, subtask_total: 0, subtask_done: 0, dependency_total: 0, blocked_by_count: 0 } as const;

function seedProjects(): DemoProject[] {
  const now = new Date().toISOString();
  return [
    { id: "demo-p-inst", name: "Institucional", description: "Materiais, apresentações e comunicação institucional.", isRestricted: false, canViewContent: true, createdAt: now, archivedAt: null, createdBy: "demo-ana", memberIds: ["demo-ana", "demo-bruno", "demo-carla"] },
    { id: "demo-p-op", name: "Operação", description: "Rotinas, indicadores e processos operacionais da equipe.", isRestricted: false, canViewContent: true, createdAt: now, archivedAt: null, createdBy: "demo-ana", memberIds: ["demo-ana", "demo-carla"] },
    { id: "demo-p-dir", name: "Diretoria", description: null, isRestricted: true, canViewContent: false, createdAt: now, archivedAt: null, createdBy: "demo-bruno", memberIds: ["demo-bruno"] }
  ];
}

type Seed = [title: string, status: TaskStatus, priority: TaskPriority, start: number | null, due: number | null, assignees: string[], projects: string[], description?: string];

const SEEDS: Seed[] = [
  ["Revisar apresentação institucional", "Doing", "High", -3, 0, ["demo-ana", "demo-bruno"], ["demo-p-inst"],
    "Atualizar números do último trimestre e revisar a narrativa.\n\n- [x] Coletar dados financeiros\n- [x] Atualizar gráficos\n- [ ] Revisar textos com a diretoria\n- [ ] Exportar versão final"],
  ["Consolidar indicadores da operação", "To do", "Urgent", null, 1, ["demo-carla"], ["demo-p-op"], "Indicadores semanais de produtividade e prazos."],
  ["Atualizar documentação do processo de compras", "To Review", "Medium", -6, -1, ["demo-bruno"], ["demo-p-op"]],
  ["Mapear oportunidades de automação", "Backlog", "Low", null, null, ["demo-ana"], ["demo-p-inst", "demo-p-op"], "Tarefa compartilhada entre os dois projetos."],
  ["Preparar pauta da reunião semanal", "Done", "None", -2, -1, ["demo-carla"], []],
  ["Renovar contrato de fornecedor de TI", "Waiting", "High", -10, -2, ["demo-bruno"], ["demo-p-op"], "Aguardando retorno jurídico."],
  ["Planejar evento de fim de ano", "To plan", "Medium", 3, 12, ["demo-ana", "demo-carla"], ["demo-p-inst"]],
  ["Revisar política de reembolso", "To do", "Medium", 2, 6, [], ["demo-p-op"]],
  ["Enviar relatório mensal aos sócios", "Done", "High", -12, -8, ["demo-ana"], ["demo-p-inst"]],
  ["Atualizar planilha de controle de férias", "Done", "Low", -9, -6, ["demo-carla"], []],
  ["Organizar arquivos do drive compartilhado", "Backlog", "None", null, null, [], []],
  ["Treinamento da nova ferramenta", "To plan", "Low", 7, 9, ["demo-ana", "demo-bruno", "demo-carla"], []],
  ["Ajustar layout do site institucional", "Doing", "Medium", -1, 4, ["demo-bruno"], ["demo-p-inst"]],
  ["Conferir notas fiscais de novembro", "Doing", "Urgent", -4, -1, ["demo-carla"], ["demo-p-op"]],
  ["Definir metas do próximo trimestre", "To Review", "High", -2, 3, ["demo-ana"], ["demo-p-inst", "demo-p-op"]],
  ["Responder pesquisa de satisfação", "To do", "None", null, 15, ["demo-bruno"], []]
];

let counter = 0;
const demoId = (prefix: string) => `demo-${prefix}-${(++counter).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const delay = <T,>(value: T, ms = 180) => new Promise<T>(resolve => setTimeout(() => resolve(value), ms));
const notFound = (what: string) => Object.assign(new Error(`${what} não encontrado(a).`), { status: 404 });

export function createDemoSource(): WorkspaceSource {
  const now = () => new Date().toISOString();
  const hour = 3_600_000;
  const projects = seedProjects();
  const tags: WorkspaceTag[] = [
    { id: "tag-fin", name: "financeiro", color: "#0f766e", createdBy: "demo-ana", createdAt: now() },
    { id: "tag-cli", name: "cliente", color: "#7c3aed", createdBy: "demo-ana", createdAt: now() },
    { id: "tag-int", name: "interno", color: "#b45309", createdBy: "demo-bruno", createdAt: now() }
  ];
  const today = todayISO();
  let tasks: TaskSummary[] = SEEDS.map(([title, status, priority, start, due, assignees, projectIds, description], index) => {
    const created = new Date(Date.now() - (SEEDS.length - index) * 26 * hour).toISOString();
    const dueDate = due === null ? null : addDays(today, due);
    return {
      id: demoId("t"), title, description: description ?? null, status, priority,
      start_date: start === null ? null : addDays(today, start), due_date: dueDate,
      completed_at: status === "Done" ? `${addDays(dueDate ?? today, index % 3 === 0 ? 1 : 0)}T15:00:00.000Z` : null,
      created_at: created, updated_at: created,
      projects: projectIds.map(id => ({ id, name: projects.find(p => p.id === id)!.name })),
      assignees: assignees.map(ref), ...NO_RELATIONS
    };
  });
  // Subtarefas são tarefas completas ligadas a uma tarefa mãe (D-157).
  const child = (parent: TaskSummary, title: string, status: TaskStatus, due: number | null, assigneeIds: string[]): TaskSummary => {
    const dueDate = due === null ? null : addDays(today, due);
    return { ...parent, id: demoId("t"), title, description: null, status, priority: "None", start_date: null, due_date: dueDate,
      completed_at: status === "Done" ? `${today}T12:00:00.000Z` : null, assignees: assigneeIds.map(ref), parent_task_id: parent.id };
  };
  const children = [
    child(tasks[0], "Validar dados com o financeiro", "Done", -1, ["demo-carla"]),
    child(tasks[0], "Revisar identidade visual dos slides", "Doing", 0, ["demo-bruno"]),
    child(tasks[0], "Enviar para aprovação", "To do", 2, ["demo-ana"]),
    child(tasks[6], "Levantar orçamento do espaço", "To do", 5, ["demo-carla"]),
    child(tasks[6], "Lista de convidados", "Backlog", 8, [])
  ];
  const seededCount = tasks.length;
  tasks = [...tasks, ...children];
  const trashed: (TaskSummary & { createdBy: string; deleted_at: string })[] = [];
  const details = new Map<string, Detail>();
  const extras = new Map<string, DemoTaskExtras>();

  tasks.forEach((task, index) => {
    const creator = index % 2 ? "demo-bruno" : "demo-ana";
    if (index >= seededCount) { details.set(task.id, { createdBy: creator, comments: [], tags: [], externalLinks: [], timeEntries: [] }); extras.set(task.id, { estimateMinutes: null, activity: [{ id: demoId("a"), actor: ref(creator), text: "criou a subtarefa", at: task.created_at }] }); return; }
    details.set(task.id, {
      createdBy: creator,
      comments: index % 3 === 0 ? [
        { id: demoId("c"), body: "Atualizei os dados da planilha, podem conferir?", authorId: "demo-bruno", authorName: "Bruno Costa", createdAt: new Date(Date.now() - 20 * hour).toISOString(), editedAt: null },
        { id: demoId("c"), body: "Conferido. Seguimos com a revisão amanhã cedo.", authorId: "demo-ana", authorName: "Ana Ribeiro", createdAt: new Date(Date.now() - 3 * hour).toISOString(), editedAt: null }
      ] : [],
      tags: (index % 4 === 0 ? [tags[0], tags[2]] : index % 4 === 1 ? [tags[1]] : []).map(({ id, name, color }) => ({ id, name, color })),
      externalLinks: index === 0 ? [{ id: demoId("l"), url: "https://example.com/apresentacao", label: "Apresentação (rascunho)", createdBy: creator, createdAt: now() }] : [],
      timeEntries: index % 2 && index % 4 ? [{ id: demoId("te"), memberId: task.assignees[0]?.id ?? creator, memberName: task.assignees[0]?.displayName ?? ref(creator).displayName, startedAt: new Date(Date.now() - 26 * hour).toISOString(), endedAt: new Date(Date.now() - 25 * hour).toISOString(), durationSeconds: 2700 * (index % 4), description: "Execução" }] : []
    });
    extras.set(task.id, {
      estimateMinutes: index % 3 === 2 ? null : 60 * ((index % 5) + 1),
      activity: [
        { id: demoId("a"), actor: ref(creator), text: "criou a tarefa", at: task.created_at },
        ...(task.status !== "Backlog" ? [{ id: demoId("a"), actor: ref("demo-ana"), text: `alterou o status para ${task.status}`, at: new Date(Date.now() - (index + 2) * hour).toISOString() }] : [])
      ]
    });
  });

  // Dependências (lista "depende de" por tarefa), recorrência e campos personalizados.
  const dependencies = new Map<string, string[]>([[tasks[0].id, [tasks[1].id]], [tasks[6].id, [tasks[0].id, tasks[3].id]], [children[2].id, [children[0].id, children[1].id]]]);
  const withRelations = (t: TaskSummary): TaskSummary => {
    const kids = tasks.filter(c => c.parent_task_id === t.id);
    const deps = (dependencies.get(t.id) ?? []).flatMap(id => tasks.filter(x => x.id === id));
    return { ...t, parent_title: t.parent_task_id ? tasks.find(x => x.id === t.parent_task_id)?.title ?? null : null,
      subtask_total: kids.filter(c => c.status !== "Discarded").length, subtask_done: kids.filter(c => c.status === "Done").length,
      dependency_total: deps.length, blocked_by_count: deps.filter(d => d.status !== "Done" && d.status !== "Discarded").length };
  };
  const checkParent = (parentId: string | null | undefined, childId?: string) => {
    if (!parentId) return;
    if (parentId === childId) throw badRequest("Uma tarefa não pode ser subtarefa dela mesma.");
    const parent = tasks.find(t => t.id === parentId);
    if (!parent) throw notFound("Tarefa mãe");
    if (parent.parent_task_id) throw badRequest("Uma subtarefa não pode ter subtarefas.");
    if (childId && tasks.some(t => t.parent_task_id === childId)) throw badRequest("Uma tarefa com subtarefas não pode virar subtarefa.");
  };
  const recurrences = new Map<string, TaskRecurrence>();
  const weeklyTask = tasks.find(t => t.title.startsWith("Preparar pauta"));
  if (weeklyTask) {
    const occ = normalizeDate(weeklyTask.due_date) ?? today;
    recurrences.set(weeklyTask.id, { id: demoId("rr"), series_id: demoId("rs"), frequency: "weekly", interval_count: 1, weekdays: [1], ends_at: null, next_occurrence: nextOccurrence(occ, "weekly", 1, [1]), is_active: true, occurrence_date: occ, sequence: 3 });
  }
  const monthlyTask = tasks.find(t => t.title.startsWith("Enviar relatório mensal"));
  if (monthlyTask) {
    const occ = normalizeDate(monthlyTask.due_date) ?? today;
    recurrences.set(monthlyTask.id, { id: demoId("rr"), series_id: demoId("rs"), frequency: "monthly", interval_count: 1, weekdays: null, ends_at: null, next_occurrence: nextOccurrence(occ, "monthly", 1), is_active: true, occurrence_date: occ, sequence: 11 });
  }
  const field = (name: string, fieldType: CustomFieldDefinition["fieldType"], extra: Partial<CustomFieldDefinition> = {}): CustomFieldDefinition =>
    ({ id: demoId("cf"), projectId: null, name, fieldType, isRequired: false, options: null, archivedAt: null, createdBy: "demo-ana", createdAt: now(), ...extra });
  let customFields: CustomFieldDefinition[] = [
    field("Centro de custo", "select", { options: ["Administrativo", "Comercial", "Projetos", "Institucional"] }),
    field("Valor envolvido", "currency"),
    field("Documento de referência", "url"),
    field("Aprovado pela diretoria", "checkbox"),
    field("Público-alvo", "short_text", { projectId: "demo-p-inst", isRequired: true }),
    field("Data de publicação", "date", { projectId: "demo-p-inst" }),
    field("Fornecedor", "short_text", { projectId: "demo-p-op" }),
    field("Código legado", "short_text", { archivedAt: now() })
  ];
  const fieldValues = new Map<string, Record<string, ApiValue>>();
  const instTask = tasks.find(t => t.projects.some(p => p.id === "demo-p-inst"));
  if (instTask) fieldValues.set(instTask.id, { [customFields[0].id]: "Institucional", [customFields[1].id]: 18500, [customFields[4].id]: "Parceiros e conselho" });
  const badRequest = (message: string, details?: unknown) => new ApiError(message, 400, details);
  const fieldsFor = (task: TaskSummary) => customFields.filter(f => !f.archivedAt && (f.projectId === null || task.projects.some(p => p.id === f.projectId)));
  const checkOptions = (type: string, options: string[] | null | undefined) => {
    if (type === "select" && !options?.length) throw badRequest("Campos de seleção precisam de opções.");
    if (type !== "select" && options?.length) throw badRequest("Somente campos de seleção aceitam opções.");
    if (options && new Set(options).size !== options.length) throw badRequest("As opções não podem se repetir.");
  };
  const wouldCycle = (taskId: string, deps: string[]) => {
    const seen = new Set<string>();
    const visit = (id: string): boolean => id === taskId || (!seen.has(id) && (seen.add(id), (dependencies.get(id) ?? []).some(visit)));
    return deps.some(visit);
  };

  const projectRefs = (ids: string[]) => ids.flatMap(id => { const p = projects.find(x => x.id === id); return p ? [{ id: p.id, name: p.name }] : []; });
  const personRefs = (ids: string[]) => ids.slice(0, 3).flatMap(id => people.some(p => p.id === id) ? [ref(id)] : []);
  const detailOf = (taskId: string) => { const d = details.get(taskId); if (!d) throw notFound("Tarefa"); return d; };
  const log = (taskId: string, text: string) => extras.get(taskId)?.activity.push({ id: demoId("a"), actor: ref(DEMO_USER.id), text, at: now() });
  const strip = ({ createdBy: _c, memberIds: _m, ...p }: DemoProject): ProjectSummary => ({ ...p });

  const source: WorkspaceSource = {
    mode: "demo",
    listTasks: () => delay(tasks.map(withRelations)),
    listProjects: (includeArchived = false) => delay(projects.filter(p => includeArchived || !p.archivedAt).map(strip)),
    async getProject(id) {
      const p = projects.find(x => x.id === id);
      if (!p) throw notFound("Projeto");
      if (!p.canViewContent) return delay<ProjectDetailResponse>({ project: { id: p.id, name: p.name, isRestricted: true, canViewContent: false } });
      return delay<ProjectDetailResponse>({
        project: { id: p.id, name: p.name, description: p.description, isRestricted: p.isRestricted, createdBy: p.createdBy, createdAt: p.createdAt, archivedAt: p.archivedAt, isMember: p.memberIds.includes(DEMO_USER.id), canViewContent: true },
        members: people.filter(m => p.memberIds.includes(m.id)),
        permissions: { canManage: true, canDelete: true }
      });
    },
    async getTask(id) {
      const task = tasks.find(t => t.id === id);
      if (!task) throw notFound("Tarefa");
      const d = detailOf(id);
      const parent = task.parent_task_id ? tasks.find(t => t.id === task.parent_task_id) : undefined;
      return delay<TaskDetailResponse>({
        task: { ...withRelations(task), created_by: d.createdBy, is_assignee: task.assignees.some(a => a.id === DEMO_USER.id), can_view: true },
        parent: parent ? { id: parent.id, title: parent.title, status: parent.status } : null,
        subtasks: tasks.filter(t => t.parent_task_id === id).map(withRelations).sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map(({ id, title, status, priority, start_date, due_date, completed_at, created_at, assignees, blocked_by_count }) => ({ id, title, status, priority, start_date, due_date, completed_at, created_at, assignees, blocked_by_count })),
        comments: d.comments.map(c => ({ ...c })), tags: d.tags.map(t => ({ ...t })),
        externalLinks: d.externalLinks.map(l => ({ ...l })), timeEntries: d.timeEntries.map(e => ({ ...e })),
        permissions: { canEdit: true, canDelete: true }
      }, 120);
    },
    async createTask(input) {
      checkParent(input.parentTaskId);
      const id = demoId("t");
      const created = now();
      const status = input.status ?? "Backlog";
      tasks = [{
        id, title: input.title.trim(), description: input.description ?? null, status, priority: input.priority ?? "None",
        start_date: input.startDate ?? null, due_date: input.dueDate ?? null,
        completed_at: status === "Done" ? created : null, created_at: created, updated_at: created,
        projects: projectRefs(input.projectIds ?? []), assignees: personRefs(input.assigneeIds ?? []),
        ...NO_RELATIONS, parent_task_id: input.parentTaskId ?? null
      }, ...tasks];
      details.set(id, { createdBy: DEMO_USER.id, comments: [], tags: [], externalLinks: [], timeEntries: [] });
      extras.set(id, { estimateMinutes: null, activity: [{ id: demoId("a"), actor: ref(DEMO_USER.id), text: "criou a tarefa", at: created }] });
      return delay({ id, created: true as const });
    },
    async updateTask(id, input) {
      checkParent(input.parentTaskId, id);
      tasks = tasks.map(task => {
        if (task.id !== id) return task;
        const next: TaskSummary = { ...task, updated_at: now() };
        if (input.title !== undefined) next.title = input.title.trim();
        if (input.description !== undefined) next.description = input.description;
        if (input.priority !== undefined && input.priority !== task.priority) { next.priority = input.priority; log(id, `alterou a prioridade para ${input.priority}`); }
        if (input.startDate !== undefined) next.start_date = input.startDate;
        if (input.dueDate !== undefined) next.due_date = input.dueDate;
        if (input.projectIds !== undefined) next.projects = projectRefs(input.projectIds);
        if (input.parentTaskId !== undefined) next.parent_task_id = input.parentTaskId;
        if (input.assigneeIds !== undefined) { next.assignees = personRefs(input.assigneeIds); log(id, "alterou os responsáveis"); }
        if (input.status !== undefined && input.status !== task.status) {
          next.status = input.status;
          next.completed_at = input.status === "Done" ? now() : null;
          log(id, `alterou o status de ${task.status} para ${input.status}`);
        }
        return next;
      });
      // Regras de subtarefas (D-158), iguais às da API.
      const edited = tasks.find(t => t.id === id);
      if (edited && (input.status !== undefined || input.parentTaskId) && edited.parent_task_id && ["Doing", "Waiting", "To Review", "Done"].includes(edited.status))
        tasks = tasks.map(t => t.id === edited.parent_task_id && ["Backlog", "To plan", "To do"].includes(t.status) ? { ...t, status: "Doing", completed_at: null, updated_at: now() } : t);
      if (input.status === "Done")
        tasks = tasks.map(t => t.parent_task_id === id && t.status !== "Done" && t.status !== "Discarded" ? { ...t, status: "Done", completed_at: now(), updated_at: now() } : t);
      // Recorrência: concluir uma ocorrência cria a próxima (mesma regra da API).
      const rule = recurrences.get(id);
      const done = tasks.find(t => t.id === id);
      if (input.status === "Done" && rule?.is_active && rule.next_occurrence && done) {
        const shift = diffDays(rule.next_occurrence, rule.occurrence_date);
        const nextId = demoId("t");
        const created = now();
        const move = (v: string | null) => { const d = normalizeDate(v); return d ? addDays(d, shift) : null; };
        const copies = tasks.filter(t => t.parent_task_id === id).map(c => ({ ...c, id: demoId("t"), parent_task_id: nextId, status: "To do" as const, completed_at: null, created_at: created, updated_at: created, start_date: move(c.start_date), due_date: move(c.due_date) }));
        tasks = [{ ...done, id: nextId, status: "To do", completed_at: null, created_at: created, updated_at: created, start_date: move(done.start_date), due_date: move(done.due_date) }, ...copies, ...tasks];
        copies.forEach(c => details.set(c.id, { createdBy: DEMO_USER.id, comments: [], tags: [], externalLinks: [], timeEntries: [] }));
        const prev = details.get(id);
        details.set(nextId, { createdBy: prev?.createdBy ?? DEMO_USER.id, comments: [], tags: (prev?.tags ?? []).map(t => ({ ...t })), externalLinks: [], timeEntries: [] });
        extras.set(nextId, { estimateMinutes: extras.get(id)?.estimateMinutes ?? null, activity: [{ id: demoId("a"), actor: ref(DEMO_USER.id), text: "criou a próxima ocorrência da série", at: created }] });
        const anchor = rule.frequency === "monthly" ? Number(rule.occurrence_date.slice(8, 10)) : undefined;
        const following = nextOccurrence(rule.next_occurrence, rule.frequency, rule.interval_count, rule.weekdays, anchor);
        recurrences.set(nextId, { ...rule, occurrence_date: rule.next_occurrence, sequence: rule.sequence + 1, next_occurrence: rule.ends_at && following > rule.ends_at ? null : following });
        recurrences.set(id, { ...rule, next_occurrence: null });
      }
      return delay({ updated: true as const }, 100);
    },
    async moveTaskToTrash(id) {
      const at = now();
      // A tarefa mãe leva as subtarefas junto para a lixeira (D-157).
      const moving = tasks.filter(t => t.id === id || t.parent_task_id === id);
      moving.forEach(t => trashed.unshift({ ...t, createdBy: details.get(t.id)?.createdBy ?? DEMO_USER.id, deleted_at: at }));
      tasks = tasks.filter(t => !moving.includes(t));
      return delay({ deleted: true as const, retentionDays: 60 as const });
    },
    listTrash: () => delay({ tasks: trashed
      .filter(t => !trashed.some(p => p.id === t.parent_task_id && p.deleted_at === t.deleted_at))
      .map(t => ({ ...t, trashed_subtasks: trashed.filter(c => c.parent_task_id === t.id && c.deleted_at === t.deleted_at).length })) }),
    async restoreTask(id) {
      const main = trashed.find(t => t.id === id);
      if (!main) throw notFound("Tarefa");
      const back = trashed.filter(t => t === main || (t.parent_task_id === id && t.deleted_at === main.deleted_at));
      const restored = back.map(({ createdBy: _c, deleted_at: _d, ...task }) => task.id === id && task.parent_task_id && !tasks.some(t => t.id === task.parent_task_id) ? { ...task, parent_task_id: null } : task);
      back.forEach(t => trashed.splice(trashed.indexOf(t), 1));
      tasks = [...restored, ...tasks];
      return delay({ restored: true as const });
    },
    async permanentlyDeleteTask(id) {
      const main = trashed.find(t => t.id === id);
      const gone = trashed.filter(t => t === main || (main && t.parent_task_id === id && t.deleted_at === main.deleted_at));
      gone.forEach(t => { trashed.splice(trashed.indexOf(t), 1); details.delete(t.id); });
      return delay({ deleted: true as const });
    },
    async createProject(input) {
      const id = demoId("p");
      projects.push({ id, name: input.name.trim(), description: input.description ?? null, isRestricted: !!input.isRestricted, canViewContent: true, createdAt: now(), archivedAt: null, createdBy: DEMO_USER.id, memberIds: [DEMO_USER.id, ...(input.memberIds ?? []).filter(m => m !== DEMO_USER.id)].slice(0, 3) });
      return delay({ id, created: true as const });
    },
    async updateProject(id, input) {
      const p = projects.find(x => x.id === id);
      if (!p) throw notFound("Projeto");
      if (input.name !== undefined) p.name = input.name.trim();
      if (input.description !== undefined) p.description = input.description;
      if (input.isRestricted !== undefined) p.isRestricted = input.isRestricted;
      if (input.memberIds !== undefined) p.memberIds = input.memberIds.slice(0, 3);
      if (input.archived !== undefined) p.archivedAt = input.archived ? now() : null;
      tasks = tasks.map(t => ({ ...t, projects: t.projects.map(tp => tp.id === id ? { id, name: p.name } : tp) }));
      return delay({ updated: true as const });
    },
    async deleteProject(id) {
      const index = projects.findIndex(x => x.id === id);
      if (index >= 0) projects.splice(index, 1);
      tasks = tasks.map(t => ({ ...t, projects: t.projects.filter(p => p.id !== id) }));
      return delay({ deleted: true as const });
    },
    async createComment(taskId, body) {
      const id = demoId("c");
      detailOf(taskId).comments.push({ id, body, authorId: DEMO_USER.id, authorName: DEMO_USER.displayName, createdAt: now(), editedAt: null });
      return delay({ id, created: true as const }, 80);
    },
    async updateComment(taskId, commentId, body) {
      const c = detailOf(taskId).comments.find(x => x.id === commentId);
      if (!c) throw notFound("Comentário");
      c.body = body; c.editedAt = now();
      return delay({ updated: true as const }, 80);
    },
    async deleteComment(taskId, commentId) {
      const d = detailOf(taskId);
      d.comments = d.comments.filter(c => c.id !== commentId);
      return delay({ deleted: true as const }, 80);
    },
    async createExternalLink(taskId, input) {
      const id = demoId("l");
      detailOf(taskId).externalLinks.push({ id, url: input.url, label: input.label ?? null, createdBy: DEMO_USER.id, createdAt: now() });
      return delay({ id, created: true as const }, 80);
    },
    async deleteExternalLink(taskId, linkId) {
      const d = detailOf(taskId);
      d.externalLinks = d.externalLinks.filter(l => l.id !== linkId);
      return delay({ deleted: true as const }, 80);
    },
    listTags: () => delay({ tags: tags.map(t => ({ ...t })) }, 80),
    async createTag(input) {
      const id = demoId("tag");
      tags.push({ id, name: input.name.trim(), color: input.color ?? "#456174", createdBy: DEMO_USER.id, createdAt: now() });
      return delay({ id, created: true as const }, 80);
    },
    async setTaskTags(taskId, tagIds) {
      detailOf(taskId).tags = tags.filter(t => tagIds.includes(t.id)).map(({ id, name, color }) => ({ id, name, color }));
      return delay({ updated: true as const }, 80);
    },
    async createTimeEntry(taskId, input) {
      const d = detailOf(taskId);
      const id = demoId("te");
      if (input.mode === "timer") {
        if (d.timeEntries.some(e => e.memberId === DEMO_USER.id && !e.endedAt)) throw Object.assign(new Error("Já existe um cronômetro ativo desta pessoa para esta tarefa."), { status: 409 });
        d.timeEntries.unshift({ id, memberId: DEMO_USER.id, memberName: DEMO_USER.displayName, startedAt: now(), endedAt: null, durationSeconds: null, description: input.description ?? null });
        return delay({ id, created: true as const, started: true as const }, 80);
      }
      const seconds = input.durationSeconds ?? Math.round((Date.parse(input.endedAt) - Date.parse(input.startedAt)) / 1000);
      const person = ref(input.memberId ?? DEMO_USER.id);
      d.timeEntries.unshift({ id, memberId: person.id, memberName: person.displayName, startedAt: input.startedAt, endedAt: input.endedAt, durationSeconds: seconds, description: input.description ?? null });
      return delay({ id, created: true as const }, 80);
    },
    async stopTimer(taskId, entryId) {
      const e = detailOf(taskId).timeEntries.find(x => x.id === entryId);
      if (!e) throw notFound("Registro");
      e.endedAt = now(); e.durationSeconds = Math.max(1, Math.round((Date.parse(e.endedAt) - Date.parse(e.startedAt)) / 1000));
      return delay({ stopped: true as const }, 80);
    },
    async deleteTimeEntry(taskId, entryId) {
      const d = detailOf(taskId);
      d.timeEntries = d.timeEntries.filter(e => e.id !== entryId);
      return delay({ deleted: true as const }, 80);
    },
    // ---------- Campos personalizados ----------
    async listCustomFields(projectId, includeArchived = false) {
      return delay({ fields: customFields.filter(f => (includeArchived || !f.archivedAt) && (!projectId || f.projectId === null || f.projectId === projectId)).map(f => ({ ...f, options: f.options ? [...f.options] : null })) });
    },
    async createCustomField(input) {
      if (!input.name.trim()) throw badRequest("Informe o nome do campo.");
      checkOptions(input.fieldType, input.options);
      const created = field(input.name.trim(), input.fieldType, { projectId: input.projectId ?? null, isRequired: input.isRequired ?? false, options: input.fieldType === "select" ? input.options ?? null : null, createdBy: DEMO_USER.id });
      customFields = [...customFields, created];
      return delay({ id: created.id, created: true as const });
    },
    async updateCustomField(id, input) {
      const current = customFields.find(f => f.id === id);
      if (!current) throw notFound("Campo");
      if (input.options !== undefined) checkOptions(current.fieldType, input.options);
      customFields = customFields.map(f => f.id !== id ? f : {
        ...f, name: input.name?.trim() || f.name, isRequired: input.isRequired ?? f.isRequired,
        options: input.options !== undefined ? input.options : f.options,
        archivedAt: input.archived === undefined ? f.archivedAt : input.archived ? (f.archivedAt ?? now()) : null
      });
      return delay({ updated: true as const });
    },
    async deleteCustomField(id) {
      customFields = customFields.filter(f => f.id !== id);
      fieldValues.forEach(values => { delete values[id]; });
      return delay({ deleted: true as const });
    },
    async getTaskCustomFields(taskId) {
      const task = tasks.find(t => t.id === taskId);
      if (!task) throw notFound("Tarefa");
      const values = fieldValues.get(taskId) ?? {};
      return delay({ fields: fieldsFor(task).map(f => ({ fieldId: f.id, name: f.name, fieldType: f.fieldType, isRequired: f.isRequired, options: f.options, projectId: f.projectId, value: values[f.id] ?? null })) });
    },
    async setTaskCustomFieldValues(taskId, values) {
      const task = tasks.find(t => t.id === taskId);
      if (!task) throw notFound("Tarefa");
      const allowed = fieldsFor(task);
      for (const [fieldId, value] of Object.entries(values)) {
        const def = allowed.find(f => f.id === fieldId);
        if (!def) throw badRequest("Campo não disponível para esta tarefa.");
        const numeric = def.fieldType === "number" || def.fieldType === "currency";
        const typeOk = value === null || (def.fieldType === "checkbox" ? typeof value === "boolean" : numeric ? typeof value === "number" && Number.isFinite(value) : typeof value === "string");
        const draft = typeof value === "boolean" ? value : value === null ? "" : numeric ? String(value).replace(".", ",") : String(value);
        if (!typeOk || validateDraft({ ...def, isRequired: false }, draft)) throw badRequest("Valor incompatível com o tipo do campo.", { fieldId });
      }
      const combined = { ...(fieldValues.get(taskId) ?? {}), ...values };
      const missing = allowed.filter(f => f.isRequired && (combined[f.id] === null || combined[f.id] === undefined || combined[f.id] === ""));
      if (missing.length) throw badRequest("Preencha todos os campos obrigatórios antes de salvar.", { fieldIds: missing.map(f => f.id) });
      Object.keys(combined).forEach(k => { if (combined[k] === null || combined[k] === "") delete combined[k]; });
      fieldValues.set(taskId, combined);
      log(taskId, "atualizou campos personalizados");
      return delay({ updated: true as const });
    },
    // ---------- Recorrência ----------
    async getTaskRecurrence(taskId) {
      const rule = recurrences.get(taskId);
      return delay({ recurrence: rule ? { ...rule } : null }, 100);
    },
    async setTaskRecurrence(taskId, input) {
      const task = tasks.find(t => t.id === taskId);
      if (!task) throw notFound("Tarefa");
      const current = recurrences.get(taskId);
      if (input.scope === "next") {
        if (!current?.is_active) throw badRequest("A tarefa não pertence a uma série ativa.");
        if (input.nextOccurrence <= current.occurrence_date) throw badRequest("A próxima data deve ser posterior à ocorrência atual.");
        if (current.ends_at && input.nextOccurrence > current.ends_at) throw badRequest("A próxima data ultrapassa o fim da série.");
        recurrences.set(taskId, { ...current, next_occurrence: input.nextOccurrence });
        log(taskId, "alterou a próxima ocorrência");
        return delay({ updated: true as const });
      }
      if (!input.frequency || !input.intervalCount) throw badRequest("Informe a frequência e o intervalo.");
      const occurrence = current?.occurrence_date ?? normalizeDate(task.due_date) ?? todayISO();
      if (input.nextOccurrence <= occurrence) throw badRequest("A próxima data deve ser posterior à ocorrência atual.");
      if (input.endsAt && input.nextOccurrence > input.endsAt) throw badRequest("A próxima data ultrapassa o fim da série.");
      recurrences.set(taskId, {
        id: current?.id ?? demoId("rr"), series_id: current?.series_id ?? demoId("rs"), frequency: input.frequency, interval_count: input.intervalCount,
        weekdays: input.frequency === "weekly" ? input.weekdays ?? null : null, ends_at: input.endsAt ?? null, next_occurrence: input.nextOccurrence,
        is_active: true, occurrence_date: occurrence, sequence: current?.sequence ?? 1
      });
      log(taskId, current ? "alterou a programação da recorrência" : "tornou a tarefa recorrente");
      return current ? delay({ updated: true as const }) : delay({ id: taskId, created: true as const });
    },
    async cancelTaskRecurrence(taskId) {
      const current = recurrences.get(taskId);
      if (!current) throw notFound("Recorrência");
      recurrences.set(taskId, { ...current, is_active: false, next_occurrence: null });
      log(taskId, "cancelou a recorrência");
      return delay({ deleted: true as const });
    },
    // ---------- Dependências ----------
    async listMembers() {
      return { maxMembers: 3, members: people.map(p => ({ id: p.id, displayName: p.displayName, email: p.email, isActive: !demoInactive.has(p.id), role: demoRoles[p.id] ?? "Collaborator", createdAt: "2026-11-01T12:00:00.000Z" })) };
    },
    async createMember(input) {
      if (people.filter(p => !demoInactive.has(p.id)).length >= 3) throw new ApiError("O workspace já tem 3 pessoas, o limite atual.", 409);
      if (people.some(p => p.email === input.email.toLowerCase())) throw new ApiError("Já existe uma pessoa com este e-mail.", 409);
      const id = `demo-m-${Date.now().toString(36)}`;
      people.push({ id, displayName: input.displayName, email: input.email.toLowerCase() });
      demoRoles[id] = input.role;
      return { id, created: true };
    },
    async updateMember(id, input) {
      const person = people.find(p => p.id === id);
      if (!person) throw new ApiError("Pessoa não encontrada.", 404);
      if (input.displayName) person.displayName = input.displayName;
      if (input.role) demoRoles[id] = input.role;
      if (input.isActive === false) demoInactive.add(id);
      if (input.isActive === true) demoInactive.delete(id);
      return { updated: true as const };
    },
    async changePassword() {
      throw new ApiError("Na prévia demonstrativa não há senha para alterar.", 400);
    },
    async listTaskDependencies(taskId) {
      return delay({ dependencies: (dependencies.get(taskId) ?? []).flatMap(id => {
        const t = tasks.find(x => x.id === id);
        return t ? [{ id: t.id, title: t.title, status: t.status, due_date: t.due_date, is_satisfied: t.status === "Done" || t.status === "Discarded" }] : [];
      }) }, 100);
    },
    async setTaskDependencies(taskId, ids) {
      if (ids.includes(taskId)) throw badRequest("Uma tarefa não pode depender de si mesma.");
      if (new Set(ids).size !== ids.length) throw badRequest("Dependências duplicadas.");
      if (ids.some(id => !tasks.some(t => t.id === id))) throw badRequest("Tarefa predecessora não encontrada.");
      if (wouldCycle(taskId, ids)) throw badRequest("Esta dependência criaria um ciclo entre tarefas.");
      dependencies.set(taskId, [...ids]);
      log(taskId, "alterou as dependências");
      return delay({ updated: true as const });
    },
    demoExtras: {
      get: taskId => extras.get(taskId) ?? { activity: [], estimateMinutes: null }
    }
  };
  return source;
}
