import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, ApiError } from "../lib/api/client";
import { createLiveSync, DATA_CHANGED_EVENT, LIVE_POLL_MS } from "./liveSync";
import type {
  CreateProjectInput, CreateTaskInput, ProjectDetailResponse, ProjectSummary, TaskDetailResponse, TaskSummary, UpdateProjectInput, UpdateTaskInput,
  WorkspaceMember
} from "../lib/api/contracts";
import { useToast } from "../components/ui/Toast";
import type { DemoTaskExtras, PersonRef } from "./extras";
import { useAuth, useSession } from "./session";
import type { WorkspaceSource } from "./sources";
import { assignProjectColors } from "../utils/tokens";

type LoadState = "loading" | "ready" | "error";

interface WorkspaceContextValue {
  mode: "api" | "demo";
  source: WorkspaceSource;
  tasks: TaskSummary[];
  projects: ProjectSummary[];
  projectDetails: Record<string, ProjectDetailResponse>;
  members: PersonRef[];
  /** Pessoas ativas do workspace (GET /api/members), com perfil; null enquanto não carregou. */
  directory: { members: WorkspaceMember[]; maxMembers: number } | null;
  reloadDirectory(): Promise<void>;
  status: LoadState;
  error: string | null;
  /** Recarrega tarefas e projetos; `details: false` pula o detalhe dos projetos (usado após mudar tarefas). */
  refresh(options?: { details?: boolean }): Promise<void>;
  createTask(input: CreateTaskInput): Promise<string | null>;
  updateTask(id: string, input: UpdateTaskInput, options?: { silent?: boolean }): Promise<boolean>;
  trashTask(id: string): Promise<boolean>;
  createProject(input: CreateProjectInput): Promise<string | null>;
  updateProject(id: string, input: UpdateProjectInput, successMessage?: string): Promise<boolean>;
  deleteProject(id: string): Promise<boolean>;
  /** Detalhes (subtarefas, comentários, etiquetas, links, tempo) já carregados via GET /api/tasks/:id. */
  details: Record<string, TaskDetailResponse>;
  loadDetail(id: string): Promise<TaskDetailResponse | null>;
  ensureDetails(ids: string[]): Promise<void>;
  /** Executa uma mutação de recurso da tarefa e recarrega o detalhe. */
  mutateDetail(taskId: string, action: () => Promise<unknown>, successMessage?: string): Promise<boolean>;
  /** Recursos sem endpoint (histórico, dependências, estimativa): null no modo API. */
  demoExtrasFor(taskId: string): DemoTaskExtras | null;
  handleError(error: unknown, fallback?: string): void;
  canCreateTask: boolean;
  canCreateProject: boolean;
  canEditTask(task: TaskSummary): boolean;
  memberName(id: string | null | undefined): string | null;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function errorMessage(error: unknown, fallback = "Não foi possível concluir a ação."): string {
  const status = error instanceof ApiError ? error.status : (error as { status?: number } | null)?.status;
  if (status === 403) return "Você não tem permissão para esta ação.";
  if (status === 404) return "O item não foi encontrado ou não está mais disponível.";
  if (status === 503) return "O servidor ainda não está disponível (banco não configurado).";
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** Aplica localmente um PATCH para atualização otimista. */
const NOT_STARTED = ["Backlog", "To plan", "To do"];
const STARTED = ["Doing", "Waiting", "To Review", "Done"];
/**
 * Prévia local das regras do servidor (D-158): iniciar uma subtarefa leva a mãe para Doing;
 * concluir a mãe conclui as subtarefas em aberto. O servidor continua sendo a fonte da verdade.
 */
function applySubtaskRules(list: TaskSummary[], id: string, input: UpdateTaskInput): TaskSummary[] {
  const task = list.find(t => t.id === id);
  if (!task || (input.status === undefined && input.parentTaskId === undefined)) return list;
  const now = new Date().toISOString();
  return list.map(t => {
    if (task.parent_task_id && t.id === task.parent_task_id && STARTED.includes(task.status) && NOT_STARTED.includes(t.status)) return { ...t, status: "Doing", completed_at: null };
    if (input.status === "Done" && t.parent_task_id === id && t.status !== "Done" && t.status !== "Discarded") return { ...t, status: "Done", completed_at: now };
    return t;
  });
}

function patchTask(task: TaskSummary, input: UpdateTaskInput, projects: ProjectSummary[], members: PersonRef[]): TaskSummary {
  const next = { ...task };
  if (input.title !== undefined) next.title = input.title;
  if (input.description !== undefined) next.description = input.description;
  if (input.status !== undefined) {
    if (input.status === "Done" && task.status !== "Done") next.completed_at = new Date().toISOString();
    if (input.status !== "Done") next.completed_at = null;
    next.status = input.status;
  }
  if (input.priority !== undefined) next.priority = input.priority;
  if (input.startDate !== undefined) next.start_date = input.startDate;
  if (input.dueDate !== undefined) next.due_date = input.dueDate;
  if (input.projectIds !== undefined) {
    next.projects = input.projectIds.map(id => ({ id, name: projects.find(p => p.id === id)?.name ?? task.projects.find(p => p.id === id)?.name ?? "Projeto" }));
  }
  if (input.parentTaskId !== undefined) next.parent_task_id = input.parentTaskId;
  if (input.assigneeIds !== undefined) {
    next.assignees = input.assigneeIds.map(id => members.find(m => m.id === id) ?? task.assignees.find(a => a.id === id) ?? { id, displayName: "Membro" });
  }
  return next;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, source } = useAuth();
  const { expire } = useSession();
  const { notify } = useToast();
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  assignProjectColors(projects);
  const [projectDetails, setProjectDetails] = useState<Record<string, ProjectDetailResponse>>({});
  const [details, setDetails] = useState<Record<string, TaskDetailResponse>>({});
  const [directory, setDirectory] = useState<{ members: WorkspaceMember[]; maxMembers: number } | null>(null);
  const [status, setStatus] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const detailsRef = useRef(details);
  detailsRef.current = details;

  const handleError = useCallback((err: unknown, fallback?: string) => {
    if (err instanceof ApiError && err.status === 401) { expire(); return; }
    notify("error", errorMessage(err, fallback));
  }, [expire, notify]);

  const loadDetail = useCallback(async (id: string) => {
    try {
      const detail = await source.getTask(id);
      if (!detail?.task) throw new Error("Resposta inesperada do servidor (detalhe da tarefa).");
      setDetails(map => ({ ...map, [id]: detail }));
      return detail;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) expire();
      return null;
    }
  }, [source, expire]);

  /** Carrega detalhes em lote com concorrência limitada (usado sob demanda na List View). */
  const ensureDetails = useCallback(async (ids: string[]) => {
    const queue = ids.filter(id => !detailsRef.current[id]);
    const worker = async () => { for (let id = queue.shift(); id; id = queue.shift()) await loadDetail(id); };
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  }, [loadDetail]);

  const reloadDirectory = useCallback(async () => {
    try {
      const result = await source.listMembers();
      if (result?.members) setDirectory({ members: result.members, maxMembers: result.maxMembers ?? 3 });
    } catch { /* lista derivada continua disponível */ }
  }, [source]);

  const refresh = useCallback(async ({ details = true }: { details?: boolean } = {}) => {
    if (details) void reloadDirectory();
    try {
      const [nextTasks, nextProjects] = await Promise.all([source.listTasks(), source.listProjects()]);
      setTasks(nextTasks);
      setProjects(nextProjects);
      setStatus("ready");
      setError(null);
      if (!details) return;
      // Detalhes (membros/permissões) dos projetos visíveis, para seleção de responsáveis.
      const results = await Promise.allSettled(nextProjects.filter(p => p.canViewContent).map(p => source.getProject(p.id)));
      const map: Record<string, ProjectDetailResponse> = {};
      results.forEach(result => { if (result.status === "fulfilled" && result.value?.project) map[result.value.project.id] = result.value; });
      setProjectDetails(map);
      // Na demonstração o detalhe é local; carregá-lo permite exibir contadores nos cartões.
      if (source.mode === "demo") {
        const all = await Promise.all(nextTasks.map(t => source.getTask(t.id)));
        setDetails(Object.fromEntries(all.map(d => [d.task.id, d])));
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { expire(); return; }
      setStatus(current => current === "ready" ? current : "error");
      setError(errorMessage(err, "Não foi possível carregar o workspace."));
    }
  }, [source, expire, reloadDirectory]);

  useEffect(() => { void refresh(); }, [refresh]);

  /**
   * D-161: atualização automática. Quando alguém (ou o Claude) muda algo, recarrega tarefas e
   * projetos, o detalhe da tarefa aberta e avisa o planejamento (sprints e metas).
   */
  useEffect(() => {
    if (source.mode !== "api") return;
    const sync = createLiveSync({
      getRevision: async () => (await api.getRevision()).revision,
      onChange: async () => {
        await refresh({ details: false });
        const openTask = new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("task");
        if (openTask && detailsRef.current[openTask]) await loadDetail(openTask);
        window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
      }
    });
    void sync.tick();
    const timer = window.setInterval(() => void sync.tick(), LIVE_POLL_MS);
    const onActivity = () => { if (sync.activity()) void sync.tick(); };
    const onVisible = () => { if (!document.hidden) { sync.activity(); void sync.tick(); } };
    const activityEvents = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    activityEvents.forEach(e => window.addEventListener(e, onActivity, { passive: true }));
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      activityEvents.forEach(e => window.removeEventListener(e, onActivity));
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [source.mode, refresh, loadDetail]);

  /**
   * Pessoas do workspace: a lista oficial (GET /api/members) somada às conhecidas por projetos,
   * tarefas e comentários (por exemplo, quem foi desativado mas ainda aparece no histórico).
   */
  const members = useMemo(() => {
    const map = new Map<string, PersonRef>([[user.id, { id: user.id, displayName: user.displayName }]]);
    directory?.members.filter(m => m.isActive !== false).forEach(m => map.set(m.id, { id: m.id, displayName: m.displayName }));
    Object.values(projectDetails).forEach(d => d.members?.forEach(m => map.set(m.id, { id: m.id, displayName: m.displayName })));
    tasks.forEach(t => t.assignees.forEach(a => map.set(a.id, a)));
    Object.values(details).forEach(d => d.comments.forEach(c => { if (!map.has(c.authorId)) map.set(c.authorId, { id: c.authorId, displayName: c.authorName }); }));
    return [...map.values()].sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));
  }, [user, projectDetails, tasks, details, directory]);

  const memberName = useCallback((id: string | null | undefined) => id ? members.find(m => m.id === id)?.displayName ?? null : null, [members]);

  const createTask = useCallback(async (input: CreateTaskInput) => {
    try {
      const result = await source.createTask(input);
      await refresh({ details: false });
      notify("success", "Tarefa criada.");
      return result.id;
    } catch (err) { handleError(err, "Não foi possível criar a tarefa."); return null; }
  }, [source, refresh, notify, handleError]);

  const updateTask = useCallback(async (id: string, input: UpdateTaskInput, options: { silent?: boolean } = {}) => {
    const previous = tasksRef.current;
    setTasks(list => applySubtaskRules(list.map(t => t.id === id ? patchTask(t, input, projects, members) : t), id, input));
    try {
      await source.updateTask(id, input);
      void refresh({ details: false });
      if (detailsRef.current[id]) void loadDetail(id);
      if (!options.silent) notify("success", "Alterações salvas.");
      return true;
    } catch (err) {
      setTasks(previous);
      handleError(err, "Não foi possível salvar a tarefa.");
      return false;
    }
  }, [source, refresh, loadDetail, notify, handleError, projects, members]);

  const trashTask = useCallback(async (id: string) => {
    const previous = tasksRef.current;
    // Subtarefas vão para a lixeira junto com a tarefa mãe (D-157).
    setTasks(list => list.filter(t => t.id !== id && t.parent_task_id !== id));
    try {
      const result = await source.moveTaskToTrash(id);
      notify("success", `Tarefa enviada para a lixeira (restauração possível por ${result.retentionDays} dias).`);
      void refresh({ details: false });
      return true;
    } catch (err) {
      setTasks(previous);
      handleError(err, "Não foi possível excluir a tarefa.");
      return false;
    }
  }, [source, refresh, notify, handleError]);

  const mutateDetail = useCallback(async (taskId: string, action: () => Promise<unknown>, successMessage?: string) => {
    try {
      await action();
      await loadDetail(taskId);
      if (successMessage) notify("success", successMessage);
      return true;
    } catch (err) {
      handleError(err);
      void loadDetail(taskId);
      return false;
    }
  }, [loadDetail, notify, handleError]);

  const createProject = useCallback(async (input: CreateProjectInput) => {
    try {
      const result = await source.createProject(input);
      await refresh();
      notify("success", "Projeto criado.");
      return result.id;
    } catch (err) { handleError(err, "Não foi possível criar o projeto."); return null; }
  }, [source, refresh, notify, handleError]);

  const updateProject = useCallback(async (id: string, input: UpdateProjectInput, successMessage = "Projeto atualizado.") => {
    try {
      await source.updateProject(id, input);
      await refresh();
      notify("success", successMessage);
      return true;
    } catch (err) { handleError(err, "Não foi possível atualizar o projeto."); return false; }
  }, [source, refresh, notify, handleError]);

  const deleteProject = useCallback(async (id: string) => {
    try {
      const result = await source.deleteProject(id);
      await refresh();
      const trashed = result?.trashedTasks ?? 0;
      notify("success", trashed ? `Projeto excluído. ${trashed} tarefa${trashed === 1 ? "" : "s"} do projeto ${trashed === 1 ? "foi" : "foram"} para a lixeira.` : "Projeto excluído.");
      return true;
    } catch (err) { handleError(err, "Não foi possível excluir o projeto."); return false; }
  }, [source, refresh, notify, handleError]);

  const demoExtrasFor = useCallback((taskId: string) => source.demoExtras ? source.demoExtras.get(taskId) : null, [source]);

  const value = useMemo<WorkspaceContextValue>(() => ({
    mode: source.mode, source, tasks, projects, projectDetails, members, directory, reloadDirectory, status, error, refresh,
    createTask, updateTask, trashTask, createProject, updateProject, deleteProject,
    details, loadDetail, ensureDetails, mutateDetail, demoExtrasFor, handleError,
    canCreateTask: user.role !== "Viewer",
    canCreateProject: user.role === "Admin" || user.role === "Manager",
    // Regra final é do servidor; a UI usa a permissão contextual do detalhe quando disponível.
    canEditTask: task => user.role !== "Viewer" && (details[task.id]?.permissions.canEdit ?? true),
    memberName
  }), [source, tasks, projects, projectDetails, members, directory, reloadDirectory, status, error, refresh, createTask, updateTask, trashTask,
    createProject, updateProject, deleteProject, details, loadDetail, ensureDetails, mutateDetail, demoExtrasFor, handleError, user.role, memberName]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace fora do WorkspaceProvider");
  return ctx;
}
