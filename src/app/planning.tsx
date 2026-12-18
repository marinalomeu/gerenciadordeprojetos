import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { TaskSummary } from "../lib/api/contracts";
import { api } from "../lib/api/client";
import { useToast } from "../components/ui/Toast";
import { addDays, startOfWeek, todayISO } from "../utils/dates";
import { expectedProgress, nextSprintDates, nextSprintName, quarterOf, SPRINT_LENGTH_DAYS, type CheckIn, type Goal, type KeyResult, type Sprint } from "../utils/planning";
import { effectiveStatus, isClosed } from "../utils/tasks";
import { DATA_CHANGED_EVENT } from "./liveSync";
import { useAuth } from "./session";
import { useWorkspace } from "./workspace";

/*
 * Sprints e metas. No modo API tudo é salvo pelo servidor (GET /api/planning + rotas de
 * sprints e metas, docs/SPRINTS_E_METAS.md); no modo demonstração o estado vive só em memória.
 */

export type GoalInput = Omit<Goal, "id" | "checkIns" | "createdBy" | "createdAt">;
export type SprintInput = Pick<Sprint, "name" | "goal" | "startDate" | "endDate">;

interface PlanningContextValue {
  available: boolean;
  sprints: Sprint[];
  goals: Goal[];
  activeSprint: Sprint | null;
  /** Sprint aberto (planejado ou ativo) da tarefa; null = backlog. */
  sprintOf(taskId: string): Sprint | null;
  /** Todos os sprints por que a tarefa passou, do mais antigo ao atual. */
  sprintsOf(taskId: string): Sprint[];
  tasksIn(sprintId: string): TaskSummary[];
  canManage: boolean;
  canCheckIn(goal: Goal): boolean;
  createSprint(input: SprintInput): string | null;
  updateSprint(id: string, input: Partial<SprintInput>): void;
  startSprint(id: string): void;
  closeSprint(id: string, carryTo: "next" | "backlog"): void;
  setTaskSprint(taskIds: string[], sprintId: string | null): void;
  createGoal(input: GoalInput): string | null;
  updateGoal(id: string, input: Partial<GoalInput>): void;
  deleteGoal(id: string): void;
  checkIn(goalId: string, keyResultId: string, value: number, note: string | null): void;
  linkTasks(goalId: string, keyResultId: string, taskIds: string[]): void;
}

const PlanningContext = createContext<PlanningContextValue | null>(null);
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/*
 * Vínculo tarefa ↔ sprint (taskId → ids de sprint em ordem). Regras:
 * - a tarefa pode não ter sprint nenhum (backlog);
 * - pertence a no máximo UM sprint aberto (planejado ou ativo);
 * - ao encerrar um sprint, a tarefa continua registrada nele e, se levada adiante,
 *   passa a ser compartilhada com o próximo — o histórico dos dois sprints a inclui.
 */
type Membership = Record<string, string[]>;

function seed(tasks: TaskSummary[]): { sprints: Sprint[]; goals: Goal[]; membership: Membership } {
  const today = todayISO();
  const activeStart = addDays(startOfWeek(today), -7);
  const sprints: Sprint[] = [
    { id: "sp-13", name: "Sprint 13", goal: "Fechar pendências do semestre", startDate: addDays(activeStart, -SPRINT_LENGTH_DAYS), endDate: addDays(activeStart, -1), state: "closed", closedSummary: { total: 9, done: 7, carriedOver: 2, closedAt: `${addDays(activeStart, -1)}T18:00:00.000Z` } },
    { id: "sp-14", name: "Sprint 14", goal: "Entregar o relatório anual e preparar o evento de fim de ano", startDate: activeStart, endDate: addDays(activeStart, SPRINT_LENGTH_DAYS - 1), state: "active", closedSummary: null },
    { id: "sp-15", name: "Sprint 15", goal: null, startDate: addDays(activeStart, SPRINT_LENGTH_DAYS), endDate: addDays(activeStart, 2 * SPRINT_LENGTH_DAYS - 1), state: "planned", closedSummary: null }
  ];
  const membership: Membership = {};
  const open = tasks.filter(t => !isClosed(t));
  const done = tasks.filter(t => effectiveStatus(t) === "Done");
  open.slice(0, 7).forEach(t => { membership[t.id] = ["sp-14"]; });
  done.forEach(t => { membership[t.id] = ["sp-14"]; });
  open.slice(7, 9).forEach(t => { membership[t.id] = ["sp-15"]; });
  // Duas pendências do Sprint 13 foram levadas adiante: aparecem nos dois sprints.
  open.slice(0, 2).forEach(t => { membership[t.id] = ["sp-13", "sp-14"]; });

  const { year, quarter } = quarterOf(today);
  const q = { kind: "quarter" as const, year, quarter };
  const byProject = (id: string) => tasks.filter(t => t.projects.some(p => p.id === id)).map(t => t.id);
  const kr = (patch: Partial<KeyResult> & Pick<KeyResult, "title">): KeyResult => ({ id: uid("kr"), type: "number", start: 0, target: 100, current: 0, unit: null, taskIds: [], ...patch });
  const created = `${addDays(today, -40)}T12:00:00.000Z`;
  const check = (keyResultId: string, value: number, daysAgo: number, note: string, authorId = "demo-ana"): CheckIn => ({ id: uid("ci"), keyResultId, value, note, authorId, createdAt: `${addDays(today, -daysAgo)}T14:00:00.000Z` });

  // Valores relativos ao ritmo esperado de hoje, para a demonstração mostrar metas no ritmo, em risco e atrasadas.
  const exp = expectedProgress(q, today) / 100;
  const at = (start: number, target: number, ratio: number, round = 1) => Math.round((start + (target - start) * Math.max(0, Math.min(1, ratio))) / round) * round;
  const partnerships = kr({ title: "Parcerias internacionais formalizadas", target: 10, current: at(0, 10, exp + 0.05), unit: "parcerias" });
  const fundraising = kr({ title: "Recursos captados", target: 50000, current: at(0, 50000, exp - 0.2, 1000), unit: "R$" });
  const response = kr({ title: "Tempo médio de resposta a solicitações", start: 72, target: 24, current: at(72, 24, exp - 0.03), unit: "horas" });
  const instTasks = kr({ title: "Entregas do projeto concluídas", type: "tasks", taskIds: byProject("demo-p-inst") });
  const opTasks = kr({ title: "Processos da operação revisados", type: "tasks", taskIds: byProject("demo-p-op").slice(0, 4) });
  const nps = kr({ title: "Satisfação dos parceiros (NPS)", start: 40, target: 70, current: at(40, 70, exp), unit: null });

  const goals: Goal[] = [
    { id: "g-1", title: "Ampliar a rede de parceiros internacionais", description: "Meta geral da área, envolve todos os projetos.", kind: "area", projectId: null,
      owner: { kind: "role", role: "Coordenação de parcerias" }, period: q, keyResults: [partnerships, nps],
      checkIns: [check(partnerships.id, Math.max(0, partnerships.current - 2), 30, "Duas parcerias assinadas no início do trimestre."), check(partnerships.id, partnerships.current, 9, "Acordos com duas universidades."), check(nps.id, nps.current, 12, "Pesquisa trimestral.")], createdBy: "demo-ana", createdAt: created },
    { id: "g-2", title: "Captar recursos para o programa de 2027", description: null, kind: "area", projectId: null,
      owner: { kind: "person", memberId: "demo-ana" }, period: q, keyResults: [fundraising],
      checkIns: [check(fundraising.id, fundraising.current, 6, "Primeiro aporte confirmado; segundo em negociação.")], createdBy: "demo-ana", createdAt: created },
    { id: "g-3", title: "Lançar a nova identidade institucional", description: "Relatório, site e materiais com a nova marca.", kind: "project", projectId: "demo-p-inst",
      owner: { kind: "person", memberId: "demo-bruno" }, period: q, keyResults: [instTasks], checkIns: [], createdBy: "demo-ana", createdAt: created },
    { id: "g-4", title: "Padronizar os processos da operação", description: null, kind: "project", projectId: "demo-p-op",
      owner: { kind: "role", role: "Gestão operacional" }, period: { kind: "custom", startDate: addDays(today, -60), endDate: addDays(today, 45) }, keyResults: [opTasks], checkIns: [], createdBy: "demo-ana", createdAt: created },
    { id: "g-5", title: "Responder solicitações em até 24 horas", description: "Meta individual de atendimento.", kind: "individual", projectId: null,
      owner: { kind: "person", memberId: "demo-carla" }, period: q, keyResults: [response],
      checkIns: [check(response.id, at(72, 24, exp / 2), 25, "Novo fluxo de triagem.", "demo-carla"), check(response.id, response.current, 5, "Modelos de resposta prontos.", "demo-carla")], createdBy: "demo-ana", createdAt: created }
  ];
  return { sprints, goals, membership };
}

export function PlanningProvider({ children }: { children: ReactNode }) {
  const { mode, tasks, status, handleError } = useWorkspace();
  const { user } = useAuth();
  const { notify } = useToast();
  const isApi = mode === "api";
  const [available, setAvailable] = useState(!isApi);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [membership, setMembership] = useState<Membership>({});
  const seeded = useRef(false);

  /** Modo API: o retrato completo vem de GET /api/planning e é recarregado após cada alteração. */
  const reload = useCallback(async () => {
    if (!isApi) return;
    try {
      const snapshot = await api.getPlanning();
      const map: Membership = {};
      snapshot.taskSprints.forEach(link => { (map[link.taskId] ??= []).push(link.sprintId); });
      setSprints(snapshot.sprints);
      setGoals(snapshot.goals);
      setMembership(map);
      setAvailable(true);
    } catch (err) {
      handleError(err, "Não foi possível carregar sprints e metas.");
    }
  }, [isApi, handleError]);

  // D-161: mudanças feitas por outra pessoa (ou pelo Claude) também atualizam sprints e metas.
  useEffect(() => {
    if (!isApi) return;
    const onChanged = () => { if (seeded.current) void reload(); };
    window.addEventListener(DATA_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onChanged);
  }, [isApi, reload]);

  useEffect(() => {
    if (isApi) { if (status === "ready" && !seeded.current) { seeded.current = true; void reload(); } return; }
    if (seeded.current || status !== "ready" || !tasks.length) return;
    seeded.current = true;
    const data = seed(tasks);
    setSprints(data.sprints); setGoals(data.goals); setMembership(data.membership);
  }, [isApi, status, tasks, reload]);

  /** Executa a alteração no servidor e recarrega; em caso de erro avisa e recarrega o estado real. */
  const run = useCallback(async (action: () => Promise<unknown>, success?: string | ((result: unknown) => string)) => {
    try {
      const result = await action();
      await reload();
      if (success) notify("success", typeof success === "function" ? success(result) : success);
    } catch (err) {
      handleError(err);
      void reload();
    }
  }, [reload, notify, handleError]);

  const canManage = available && (user.role === "Admin" || user.role === "Manager");
  const canCheckIn = useCallback((goal: Goal) => canManage || (available && user.role !== "Viewer" && goal.owner?.kind === "person" && goal.owner.memberId === user.id), [canManage, available, user]);

  const sprintById = useMemo(() => new Map(sprints.map(s => [s.id, s])), [sprints]);
  const sprintsOf = useCallback((taskId: string) => (membership[taskId] ?? []).map(id => sprintById.get(id)).filter((s): s is Sprint => !!s).sort((a, b) => a.startDate.localeCompare(b.startDate)), [membership, sprintById]);
  const sprintOf = useCallback((taskId: string) => sprintsOf(taskId).find(s => s.state !== "closed") ?? null, [sprintsOf]);
  const tasksIn = useCallback((sprintId: string) => tasks.filter(t => membership[t.id]?.includes(sprintId)), [tasks, membership]);
  const isOpen = useCallback((id: string) => sprintById.get(id)?.state !== "closed", [sprintById]);
  const activeSprint = sprints.find(s => s.state === "active") ?? null;

  /** Formato enviado à API (sem campos calculados pelo servidor). */
  const goalPayload = (input: GoalInput) => ({ ...input, keyResults: input.keyResults.map(kr => ({ ...kr, taskIds: kr.type === "tasks" ? kr.taskIds : [] })) });

  const value = useMemo<PlanningContextValue>(() => ({
    available, sprints, goals, activeSprint, sprintOf, sprintsOf, tasksIn, canManage, canCheckIn,
    createSprint(input) {
      if (!available) return null;
      if (isApi) { void run(() => api.createSprint(input), `${input.name} criado.`); return null; }
      const id = uid("sp");
      setSprints(list => [...list, { ...input, id, state: "planned", closedSummary: null }]);
      notify("success", `${input.name} criado.`);
      return id;
    },
    updateSprint(id, input) {
      if (isApi) { void run(() => api.updateSprint(id, input), "Sprint atualizado."); return; }
      setSprints(list => list.map(s => s.id === id ? { ...s, ...input } : s)); notify("success", "Sprint atualizado.");
    },
    startSprint(id) {
      if (sprints.some(s => s.state === "active")) { notify("error", "Encerre o sprint ativo antes de iniciar outro."); return; }
      if (isApi) { void run(() => api.updateSprint(id, { action: "start" }), "Sprint iniciado."); return; }
      setSprints(list => list.map(s => s.id === id ? { ...s, state: "active" } : s));
      notify("success", "Sprint iniciado.");
    },
    closeSprint(id, carryTo) {
      if (isApi) {
        void run(() => api.closeSprint(id, carryTo), result => {
          const r = result as Awaited<ReturnType<typeof api.closeSprint>>;
          const pending = r.summary.total - r.summary.done;
          return r.nextSprint ? `Sprint encerrado. ${pending} pendente(s) também em ${r.nextSprint.name}.` : `Sprint encerrado. ${pending} pendente(s) voltaram ao backlog.`;
        });
        return;
      }
      const inSprint = tasks.filter(t => membership[t.id]?.includes(id));
      const pending = inSprint.filter(t => !isClosed(t));
      let next = [...sprints].filter(s => s.state === "planned").sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
      // Sem sprint planejado: cria automaticamente o próximo ciclo de 2 semanas para receber as pendências.
      const created = carryTo === "next" && !next ? { id: uid("sp"), name: nextSprintName(sprints), goal: null, ...nextSprintDates(sprints), state: "planned" as const, closedSummary: null } : null;
      if (created) next = created;
      setSprints(list => [...list.map(s => s.id === id ? { ...s, state: "closed" as const, closedSummary: { total: inSprint.length, done: inSprint.length - pending.length, carriedOver: carryTo === "next" ? pending.length : 0, closedAt: new Date().toISOString() } } : s), ...(created ? [created] : [])]);
      setMembership(map => {
        const copy = { ...map };
        // A tarefa permanece no sprint encerrado (histórico) e, se levada adiante, também entra no próximo.
        if (carryTo === "next" && next) pending.forEach(t => { const list = copy[t.id] ?? []; if (!list.includes(next.id)) copy[t.id] = [...list, next.id]; });
        return copy;
      });
      notify("success", carryTo === "next" && next ? `Sprint encerrado. ${pending.length} pendente(s) também em ${next.name}.` : `Sprint encerrado. ${pending.length} pendente(s) voltaram ao backlog.`);
    },
    setTaskSprint(taskIds, sprintId) {
      if (!taskIds.length) return;
      // Só troca o sprint aberto; sprints encerrados por que a tarefa passou ficam no histórico.
      const apply = (map: Membership) => {
        const copy = { ...map };
        taskIds.forEach(id => {
          const list = [...(copy[id] ?? []).filter(s => !isOpen(s)), ...(sprintId ? [sprintId] : [])];
          if (list.length) copy[id] = list; else delete copy[id];
        });
        return copy;
      };
      setMembership(apply);
      if (isApi) void run(() => api.setSprintTasks(taskIds, sprintId));
    },
    createGoal(input) {
      if (!available) return null;
      if (isApi) { void run(() => api.createGoal(goalPayload(input)), "Meta criada."); return null; }
      const id = uid("g");
      setGoals(list => [...list, { ...input, id, checkIns: [], createdBy: user.id, createdAt: new Date().toISOString() }]);
      notify("success", "Meta criada.");
      return id;
    },
    updateGoal(id, input) {
      if (isApi) {
        const current = goals.find(g => g.id === id);
        if (!current) return;
        const { id: _id, checkIns: _c, createdBy: _b, createdAt: _a, ...rest } = current;
        void run(() => api.updateGoal(id, goalPayload({ ...rest, ...input })), "Meta atualizada.");
        return;
      }
      setGoals(list => list.map(g => g.id === id ? { ...g, ...input } : g)); notify("success", "Meta atualizada.");
    },
    deleteGoal(id) {
      if (isApi) { void run(() => api.deleteGoal(id), "Meta excluída."); return; }
      setGoals(list => list.filter(g => g.id !== id)); notify("success", "Meta excluída.");
    },
    checkIn(goalId, keyResultId, value, note) {
      if (isApi) { void run(() => api.goalCheckIn(goalId, { keyResultId, value, note }), "Progresso atualizado."); return; }
      setGoals(list => list.map(g => g.id !== goalId ? g : {
        ...g,
        keyResults: g.keyResults.map(kr => kr.id === keyResultId ? { ...kr, current: value } : kr),
        checkIns: [...g.checkIns, { id: uid("ci"), keyResultId, value, note, authorId: user.id, createdAt: new Date().toISOString() }]
      }));
      notify("success", "Progresso atualizado.");
    },
    linkTasks(goalId, keyResultId, taskIds) {
      setGoals(list => list.map(g => g.id !== goalId ? g : { ...g, keyResults: g.keyResults.map(kr => kr.id === keyResultId ? { ...kr, taskIds } : kr) }));
      if (isApi) void run(() => api.setKeyResultTasks(goalId, keyResultId, taskIds));
    }
  }), [available, sprints, goals, activeSprint, sprintOf, tasksIn, canManage, canCheckIn, tasks, membership, notify, user.id, sprintsOf, isOpen, isApi, run]);

  return <PlanningContext.Provider value={value}>{children}</PlanningContext.Provider>;
}

export function usePlanning() {
  const ctx = useContext(PlanningContext);
  if (!ctx) throw new Error("usePlanning fora do PlanningProvider");
  return ctx;
}
