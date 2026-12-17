import { useMemo, useState } from "react";
import { Activity, CalendarDays, FolderKanban, List, Plus, SearchX } from "lucide-react";
import type { TaskSummary } from "../../lib/api/contracts";
import { useRoute } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { applyFilters, EMPTY_FILTERS, filtersFromParams, filtersToParams, sortTasks, type TaskFilters } from "../../utils/tasks";
import { EmptyState, ErrorState, Skeleton } from "../ui/atoms";
import { ConfirmDialog } from "../ui/Modal";
import { BoardView } from "./BoardView";
import { CalendarView } from "./CalendarView";
import { FilterBar } from "./FilterBar";
import { ListView } from "./ListView";
import { WorkloadView } from "./WorkloadView";
import { useTaskCreator } from "./TaskCreateModal";
import type { TaskScope } from "./QuickAdd";

export type ViewId = "board" | "list" | "calendar" | "workload";
const VIEWS: { id: ViewId; label: string; icon: typeof List }[] = [
  { id: "board", label: "Board", icon: FolderKanban },
  { id: "list", label: "List", icon: List },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "workload", label: "Workload", icon: Activity }
];

export function ViewTabs() {
  const { params, setParams } = useRoute();
  const view = currentView(params);
  return <nav role="tablist" aria-label="Visualizações" className="scroll-thin -mb-px flex gap-1 overflow-x-auto">
    {VIEWS.map(v => <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => setParams(p => { p.set("view", v.id); }, { replace: false })}
      className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 pb-2.5 pt-1 text-[13px] font-medium transition ${view === v.id ? "border-navy-900 text-navy-950" : "border-transparent text-muted hover:text-ink"}`}>
      <v.icon size={15} />{v.label}
    </button>)}
  </nav>;
}

export function currentView(params: URLSearchParams): ViewId {
  const v = params.get("view");
  return v === "list" || v === "calendar" || v === "workload" ? v : "board"; // Board é a visualização inicial (D-100)
}

export function useTrashConfirm() {
  const { trashTask } = useWorkspace();
  const [target, setTarget] = useState<TaskSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const dialog = <ConfirmDialog open={!!target} danger busy={busy} title="Mover tarefa para a lixeira?" confirmLabel="Mover para a lixeira"
    message={<>
      <p><strong className="font-semibold">{target?.title}</strong> sairá de todas as visualizações e projetos associados.</p>
      <p className="mt-2 text-muted">A tarefa fica na lixeira por 60 dias e pode ser restaurada nesse período.</p>
    </>}
    onCancel={() => setTarget(null)}
    onConfirm={async () => { if (!target) return; setBusy(true); await trashTask(target.id); setBusy(false); setTarget(null); }} />;
  return { ask: setTarget, dialog };
}

function LoadingBoard() {
  return <div className="flex gap-3 overflow-hidden px-4 pt-4 md:px-8">
    {Array.from({ length: 5 }, (_, i) => <div key={i} className="w-[272px] flex-none space-y-2 rounded-2xl bg-[#eeefea] p-2">
      <Skeleton className="h-5 w-24" />{Array.from({ length: 3 - (i % 2) }, (_, j) => <Skeleton key={j} className="h-24 w-full bg-white" />)}
    </div>)}
  </div>;
}

/**
 * Conjunto Board/List/Calendar/Workload sobre os MESMOS registros de tarefa.
 * Usado por All Tasks, My Tasks e pela página de cada projeto (com escopo).
 */
export function TaskViews({ scope, baseFilter, emptyTitle, emptyDescription }: { scope: TaskScope; baseFilter?: (t: TaskSummary) => boolean; emptyTitle: string; emptyDescription: string }) {
  const { tasks, status, error, refresh, canCreateTask, details } = useWorkspace();
  const { params, setParams } = useRoute();
  const { openCreate } = useTaskCreator();
  const { ask, dialog } = useTrashConfirm();
  const view = currentView(params);
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const setFilters = (next: TaskFilters) => setParams(p => filtersToParams(next, p));

  const scoped = useMemo(() => baseFilter ? tasks.filter(baseFilter) : tasks, [tasks, baseFilter]);
  // Busca também em comentários e etiquetas dos detalhes já carregados (D-104).
  const visible = useMemo(() => {
    const searchExtra = (t: TaskSummary) => { const d = details[t.id]; return d ? [...d.comments.map(c => c.body), ...d.tags.map(g => g.name), ...d.subtasks.map(s => s.title)].join(" ") : ""; };
    return sortTasks(applyFilters(scoped, filters, searchExtra), filters.sort, filters.dir);
  }, [scoped, filters, details]);
  const createDefaults = { projectIds: scope.projectId ? [scope.projectId] : undefined, lockedProjectId: scope.projectId, assigneeIds: scope.assigneeId ? [scope.assigneeId] : undefined };

  if (status === "loading") return <LoadingBoard />;
  if (status === "error") return <ErrorState message={error ?? "Erro desconhecido."} onRetry={() => void refresh()} />;

  const filtersActive = JSON.stringify({ ...filters, sort: "", dir: "" }) !== JSON.stringify({ ...EMPTY_FILTERS, sort: "", dir: "" });

  return <div>
    <FilterBar filters={filters} onChange={setFilters} resultCount={visible.length} hide={[...(scope.projectId ? ["projects" as const] : []), ...(scope.assigneeId ? ["assignees" as const] : [])]} />
    {scoped.length === 0 ? <EmptyState icon={<FolderKanban size={22} />} title={emptyTitle} description={emptyDescription}
      action={canCreateTask && <button className="btn-primary" onClick={() => openCreate(createDefaults)}><Plus size={16} /> Criar tarefa</button>} />
      : visible.length === 0 && filtersActive && view !== "calendar" && view !== "workload" ? <EmptyState icon={<SearchX size={22} />} title="Nenhuma tarefa corresponde aos filtros" description="Ajuste a busca ou limpe os filtros para ver mais resultados."
        action={<button className="btn-secondary" onClick={() => setFilters({ ...EMPTY_FILTERS, sort: filters.sort, dir: filters.dir })}>Limpar filtros</button>} />
      : <>
        {view === "board" && <BoardView tasks={visible} scope={scope} onTrash={ask} />}
        {view === "list" && <ListView tasks={visible} scope={scope} onTrash={ask} />}
        {view === "calendar" && <CalendarView tasks={visible} onCreateAt={date => openCreate({ ...createDefaults, dueDate: date })} />}
        {view === "workload" && <WorkloadView tasks={visible} />}
      </>}
    {dialog}
  </div>;
}
