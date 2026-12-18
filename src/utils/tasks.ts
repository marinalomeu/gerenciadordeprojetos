import type { TaskPriority, TaskStatus, TaskSummary } from "../lib/api/contracts";
import { normalizeDate, todayISO, type ISODate } from "./dates";
import { DEADLINE_ORDER, PRIORITY_META, PRIORITY_ORDER, STATUS_ORDER, type DeadlineState } from "./tokens";

/** Status desconhecido ou ausente é tratado como Backlog (D-107). */
export function effectiveStatus(task: Pick<TaskSummary, "status">): TaskStatus {
  return STATUS_ORDER.includes(task.status) ? task.status : "Backlog";
}

/** Done ou Discarded: a tarefa não está mais em aberto (D-158). */
export function isClosed(task: Pick<TaskSummary, "status">): boolean {
  const s = effectiveStatus(task);
  return s === "Done" || s === "Discarded";
}

/** Classificação de prazo calculada a partir de Due date, conclusão e data corrente. */
export function deadlineState(task: Pick<TaskSummary, "status" | "due_date" | "completed_at" | "updated_at">, today: ISODate = todayISO()): DeadlineState {
  const due = normalizeDate(task.due_date);
  if (!due) return "No deadline";
  if (effectiveStatus(task) === "Discarded") return "No deadline";
  if (effectiveStatus(task) === "Done") {
    const completed = normalizeDate(task.completed_at ?? task.updated_at);
    return completed && completed > due ? "Done late" : "Done on time";
  }
  return due < today ? "Overdue" : "On time";
}

export type SortKey = "due" | "priority" | "created" | "title";
export type SortDir = "asc" | "desc";

export interface TaskFilters {
  search: string;
  statuses: TaskStatus[];
  priorities: TaskPriority[];
  assignees: string[]; // ids de membros; "none" = sem responsável
  projects: string[]; // ids de projetos; "none" = sem projeto; "shared" = compartilhadas
  deadlines: DeadlineState[];
  startFrom: string;
  startTo: string;
  dueFrom: string;
  dueTo: string;
  sort: SortKey;
  dir: SortDir;
}

export const EMPTY_FILTERS: TaskFilters = {
  search: "", statuses: [], priorities: [], assignees: [], projects: [], deadlines: [],
  startFrom: "", startTo: "", dueFrom: "", dueTo: "", sort: "due", dir: "asc"
};

export function activeFilterCount(filters: TaskFilters): number {
  return [filters.statuses, filters.priorities, filters.assignees, filters.projects, filters.deadlines]
    .filter(list => list.length).length
    + (filters.startFrom || filters.startTo ? 1 : 0)
    + (filters.dueFrom || filters.dueTo ? 1 : 0);
}

const LIST_KEYS = ["statuses", "priorities", "assignees", "projects", "deadlines"] as const;
const TEXT_KEYS = ["search", "startFrom", "startTo", "dueFrom", "dueTo"] as const;

export function filtersFromParams(params: URLSearchParams): TaskFilters {
  const filters: TaskFilters = { ...EMPTY_FILTERS };
  for (const key of LIST_KEYS) {
    const value = params.get(key);
    if (value) (filters[key] as string[]) = value.split(",").filter(Boolean);
  }
  for (const key of TEXT_KEYS) filters[key] = params.get(key) ?? "";
  filters.statuses = filters.statuses.filter(s => STATUS_ORDER.includes(s));
  filters.priorities = filters.priorities.filter(p => PRIORITY_ORDER.includes(p));
  filters.deadlines = filters.deadlines.filter(d => DEADLINE_ORDER.includes(d));
  const sort = params.get("sort");
  if (sort === "due" || sort === "priority" || sort === "created" || sort === "title") filters.sort = sort;
  if (params.get("dir") === "desc") filters.dir = "desc";
  return filters;
}

export function filtersToParams(filters: TaskFilters, base: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(base);
  for (const key of LIST_KEYS) {
    if (filters[key].length) params.set(key, filters[key].join(","));
    else params.delete(key);
  }
  for (const key of TEXT_KEYS) {
    if (filters[key]) params.set(key, filters[key]);
    else params.delete(key);
  }
  if (filters.sort !== EMPTY_FILTERS.sort) params.set("sort", filters.sort); else params.delete("sort");
  if (filters.dir !== EMPTY_FILTERS.dir) params.set("dir", filters.dir); else params.delete("dir");
  return params;
}

const normalizeText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

export function matchesSearch(task: TaskSummary, search: string, extraText = ""): boolean {
  if (!search.trim()) return true;
  const haystack = normalizeText(`${task.title} ${task.description ?? ""} ${extraText}`);
  return normalizeText(search).split(/\s+/).filter(Boolean).every(term => haystack.includes(term));
}

const inRange = (value: string | null, from: string, to: string) => {
  if (!from && !to) return true;
  if (!value) return false;
  return (!from || value >= from) && (!to || value <= to);
};

export function applyFilters(tasks: TaskSummary[], filters: TaskFilters, searchExtra?: (task: TaskSummary) => string): TaskSummary[] {
  const today = todayISO();
  return tasks.filter(task => {
    if (filters.statuses.length && !filters.statuses.includes(effectiveStatus(task))) return false;
    if (filters.priorities.length && !filters.priorities.includes(task.priority)) return false;
    if (filters.assignees.length) {
      const ids = task.assignees.map(a => a.id);
      const ok = filters.assignees.some(id => id === "none" ? ids.length === 0 : ids.includes(id));
      if (!ok) return false;
    }
    if (filters.projects.length) {
      const ids = task.projects.map(p => p.id);
      const ok = filters.projects.some(id =>
        id === "none" ? ids.length === 0 : id === "shared" ? ids.length > 1 : ids.includes(id));
      if (!ok) return false;
    }
    if (filters.deadlines.length && !filters.deadlines.includes(deadlineState(task, today))) return false;
    if (!inRange(normalizeDate(task.start_date), filters.startFrom, filters.startTo)) return false;
    if (!inRange(normalizeDate(task.due_date), filters.dueFrom, filters.dueTo)) return false;
    return matchesSearch(task, filters.search, searchExtra?.(task));
  });
}

export function sortTasks(tasks: TaskSummary[], sort: SortKey, dir: SortDir): TaskSummary[] {
  const factor = dir === "asc" ? 1 : -1;
  return [...tasks].sort((a, b) => {
    let result = 0;
    if (sort === "due") {
      const da = normalizeDate(a.due_date), db = normalizeDate(b.due_date);
      // Sem prazo sempre ao final, independentemente da direção.
      if (!da && !db) result = 0;
      else if (!da) return 1;
      else if (!db) return -1;
      else result = da.localeCompare(db) * factor;
    } else if (sort === "priority") {
      result = (PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank) * factor;
    } else if (sort === "created") {
      result = a.created_at.localeCompare(b.created_at) * factor;
    } else {
      result = a.title.localeCompare(b.title, "pt-BR") * factor;
    }
    return result || b.created_at.localeCompare(a.created_at);
  });
}

export function groupByStatus<T extends Pick<TaskSummary, "status">>(tasks: T[]): Record<TaskStatus, T[]> {
  const groups = Object.fromEntries(STATUS_ORDER.map(status => [status, [] as T[]])) as Record<TaskStatus, T[]>;
  for (const task of tasks) groups[effectiveStatus(task)].push(task);
  return groups;
}

export function taskCode(id: string): string {
  return id.replace(/-/g, "").slice(0, 6).toUpperCase();
}
