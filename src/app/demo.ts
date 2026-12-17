import type {
  ProjectDetailResponse, ProjectMember, ProjectSummary, SessionUser, TaskDetailResponse, TaskPriority, TaskStatus, TaskSummary, WorkspaceTag
} from "../lib/api/contracts";
import { addDays, todayISO } from "../utils/dates";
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
const ref = (id: string): PersonRef => {
  const p = people.find(x => x.id === id) ?? people[0];
  return { id: p.id, displayName: p.displayName };
};

interface DemoProject extends ProjectSummary { createdBy: string; memberIds: string[] }
type Detail = Omit<TaskDetailResponse, "task" | "permissions"> & { createdBy: string };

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
      assignees: assignees.map(ref)
    };
  });
  const trashed: (TaskSummary & { createdBy: string; deleted_at: string })[] = [];
  const details = new Map<string, Detail>();
  const extras = new Map<string, DemoTaskExtras>();

  tasks.forEach((task, index) => {
    const creator = index % 2 ? "demo-bruno" : "demo-ana";
    const sub = (title: string, done: boolean, position: number) => ({ id: demoId("s"), title, isCompleted: done, position, createdBy: creator, completedAt: done ? now() : null });
    details.set(task.id, {
      createdBy: creator,
      subtasks: index === 0 ? [sub("Validar dados com o financeiro", true, 0), sub("Revisar identidade visual dos slides", false, 1), sub("Enviar para aprovação", false, 2)]
        : index === 6 ? [sub("Levantar orçamento do espaço", false, 0), sub("Lista de convidados", false, 1)] : [],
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
      ],
      blockedBy: index === 0 ? [{ id: tasks[1].id, title: tasks[1].title, status: tasks[1].status }] : [],
      blocking: index === 1 ? [{ id: tasks[0].id, title: tasks[0].title, status: tasks[0].status }] : []
    });
  });

  const projectRefs = (ids: string[]) => ids.flatMap(id => { const p = projects.find(x => x.id === id); return p ? [{ id: p.id, name: p.name }] : []; });
  const personRefs = (ids: string[]) => ids.slice(0, 3).flatMap(id => people.some(p => p.id === id) ? [ref(id)] : []);
  const detailOf = (taskId: string) => { const d = details.get(taskId); if (!d) throw notFound("Tarefa"); return d; };
  const log = (taskId: string, text: string) => extras.get(taskId)?.activity.push({ id: demoId("a"), actor: ref(DEMO_USER.id), text, at: now() });
  const strip = ({ createdBy: _c, memberIds: _m, ...p }: DemoProject): ProjectSummary => ({ ...p });

  const source: WorkspaceSource = {
    mode: "demo",
    listTasks: () => delay(tasks.map(t => ({ ...t }))),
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
      return delay<TaskDetailResponse>({
        task: { ...task, created_by: d.createdBy, is_assignee: task.assignees.some(a => a.id === DEMO_USER.id), can_view: true },
        subtasks: d.subtasks.map(s => ({ ...s })), comments: d.comments.map(c => ({ ...c })), tags: d.tags.map(t => ({ ...t })),
        externalLinks: d.externalLinks.map(l => ({ ...l })), timeEntries: d.timeEntries.map(e => ({ ...e })),
        permissions: { canEdit: true, canDelete: true }
      }, 120);
    },
    async createTask(input) {
      const id = demoId("t");
      const created = now();
      const status = input.status ?? "Backlog";
      tasks = [{
        id, title: input.title.trim(), description: input.description ?? null, status, priority: input.priority ?? "None",
        start_date: input.startDate ?? null, due_date: input.dueDate ?? null,
        completed_at: status === "Done" ? created : null, created_at: created, updated_at: created,
        projects: projectRefs(input.projectIds ?? []), assignees: personRefs(input.assigneeIds ?? [])
      }, ...tasks];
      details.set(id, { createdBy: DEMO_USER.id, subtasks: [], comments: [], tags: [], externalLinks: [], timeEntries: [] });
      extras.set(id, { estimateMinutes: null, blockedBy: [], blocking: [], activity: [{ id: demoId("a"), actor: ref(DEMO_USER.id), text: "criou a tarefa", at: created }] });
      return delay({ id, created: true as const });
    },
    async updateTask(id, input) {
      tasks = tasks.map(task => {
        if (task.id !== id) return task;
        const next: TaskSummary = { ...task, updated_at: now() };
        if (input.title !== undefined) next.title = input.title.trim();
        if (input.description !== undefined) next.description = input.description;
        if (input.priority !== undefined && input.priority !== task.priority) { next.priority = input.priority; log(id, `alterou a prioridade para ${input.priority}`); }
        if (input.startDate !== undefined) next.start_date = input.startDate;
        if (input.dueDate !== undefined) next.due_date = input.dueDate;
        if (input.projectIds !== undefined) next.projects = projectRefs(input.projectIds);
        if (input.assigneeIds !== undefined) { next.assignees = personRefs(input.assigneeIds); log(id, "alterou os responsáveis"); }
        if (input.status !== undefined && input.status !== task.status) {
          next.status = input.status;
          next.completed_at = input.status === "Done" ? now() : null;
          log(id, `alterou o status de ${task.status} para ${input.status}`);
        }
        return next;
      });
      return delay({ updated: true as const }, 100);
    },
    async moveTaskToTrash(id) {
      const task = tasks.find(t => t.id === id);
      if (task) trashed.unshift({ ...task, createdBy: details.get(id)?.createdBy ?? DEMO_USER.id, deleted_at: now() });
      tasks = tasks.filter(t => t.id !== id);
      return delay({ deleted: true as const, retentionDays: 60 as const });
    },
    listTrash: () => delay({ tasks: trashed.map(t => ({ ...t })) }),
    async restoreTask(id) {
      const index = trashed.findIndex(t => t.id === id);
      if (index < 0) throw notFound("Tarefa");
      const { createdBy: _c, deleted_at: _d, ...task } = trashed.splice(index, 1)[0];
      tasks = [task, ...tasks];
      return delay({ restored: true as const });
    },
    async permanentlyDeleteTask(id) {
      const index = trashed.findIndex(t => t.id === id);
      if (index >= 0) trashed.splice(index, 1);
      details.delete(id);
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
    async createSubtask(taskId, input) {
      const d = detailOf(taskId);
      const id = demoId("s");
      d.subtasks.push({ id, title: input.title.trim(), isCompleted: false, position: input.position ?? d.subtasks.length, createdBy: DEMO_USER.id, completedAt: null });
      return delay({ id, created: true as const }, 80);
    },
    async updateSubtask(taskId, subtaskId, input) {
      const s = detailOf(taskId).subtasks.find(x => x.id === subtaskId);
      if (!s) throw notFound("Subtarefa");
      if (input.title !== undefined) s.title = input.title.trim();
      if (input.isCompleted !== undefined) { s.isCompleted = input.isCompleted; s.completedAt = input.isCompleted ? now() : null; }
      if (input.position !== undefined) s.position = input.position;
      return delay({ updated: true as const }, 80);
    },
    async deleteSubtask(taskId, subtaskId) {
      const d = detailOf(taskId);
      d.subtasks = d.subtasks.filter(s => s.id !== subtaskId);
      return delay({ deleted: true as const }, 80);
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
    demoExtras: {
      get: taskId => extras.get(taskId) ?? { activity: [], blockedBy: [], blocking: [], estimateMinutes: null }
    }
  };
  return source;
}
