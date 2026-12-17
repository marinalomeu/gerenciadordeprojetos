import { useCallback, useMemo, useRef, useState, type DragEvent } from "react";
import { CalendarRange, CheckCircle2, Flag, History, Inbox, ListTodo, Pencil, Play, Plus, Rocket, Search, Target, X } from "lucide-react";
import type { TaskSummary } from "../lib/api/contracts";
import { usePlanning } from "../app/planning";
import { openTask, useRoute } from "../app/router";
import { useWorkspace } from "../app/workspace";
import { PageHeader } from "../components/layout/AppShell";
import { Burndown } from "../components/planning/Burndown";
import { CloseSprintModal, SprintFormModal } from "../components/planning/SprintModals";
import { TaskViews } from "../components/tasks/TaskViews";
import { AvatarStack, DueLabel, EmptyState, PendingApiNotice, PriorityFlag, ProgressBar, Skeleton, StatusDot } from "../components/ui/atoms";
import { formatShort, normalizeDate } from "../utils/dates";
import { burndown, sprintDaysLeft, sprintStats, type Sprint } from "../utils/planning";
import { deadlineState, effectiveStatus, matchesSearch } from "../utils/tasks";
import { PRIORITY_META } from "../utils/tokens";

type Tab = "tasks" | "planning" | "history";
const TABS: { id: Tab; label: string; icon: typeof ListTodo }[] = [
  { id: "tasks", label: "Tarefas do sprint", icon: ListTodo },
  { id: "planning", label: "Planejamento", icon: CalendarRange },
  { id: "history", label: "Histórico", icon: History }
];

const range = (s: Sprint) => `${formatShort(s.startDate)} – ${formatShort(s.endDate)}`;

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "danger" }) {
  return <div className="rounded-xl bg-canvas px-3 py-2.5">
    <p className="text-[11px] text-muted">{label}</p>
    <p className={`text-xl font-semibold tabular-nums ${tone === "danger" && value ? "text-rose-700" : "text-navy-950"}`}>{value}</p>
  </div>;
}

function ActiveSprint({ sprint, onEdit, onClose }: { sprint: Sprint; onEdit(): void; onClose(): void }) {
  const { tasksIn, canManage } = usePlanning();
  const list = tasksIn(sprint.id);
  const s = sprintStats(list, sprint);
  const left = sprintDaysLeft(sprint);
  return <section className="card grid gap-6 p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-navy-950">{sprint.name}</h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"><span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> Ativo</span>
      </div>
      <p className="mt-1 text-[13px] text-muted">{range(sprint)} · <strong className={`font-medium ${left <= 2 ? "text-rose-700" : "text-ink"}`}>{left === 0 ? "termina hoje" : `${left} dia${left === 1 ? "" : "s"} restante${left === 1 ? "" : "s"}`}</strong></p>
      {sprint.goal && <p className="mt-3 flex gap-2 rounded-xl border border-line px-3 py-2.5 text-[13px] leading-5 text-ink"><Target size={15} className="mt-0.5 flex-none text-navy-700" />{sprint.goal}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Tarefas" value={s.total} /><Stat label="Concluídas" value={s.done} /><Stat label="Em andamento" value={s.doing} /><Stat label="Atrasadas" value={s.overdue} tone="danger" />
      </div>
      <div className="mt-4"><ProgressBar value={s.pct} color="#16a34a" label="Concluído no sprint" /></div>
      {canManage && <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-secondary" onClick={onEdit}><Pencil size={14} /> Editar</button>
        <button className="btn-primary" onClick={onClose}><Flag size={14} /> Encerrar sprint</button>
      </div>}
    </div>
    <div className="min-w-0">
      <h3 className="section-title mb-2">Burndown</h3>
      {s.total ? <Burndown points={burndown(list, sprint)} /> : <p className="text-[13px] text-muted">Adicione tarefas ao sprint no Planejamento para acompanhar o burndown.</p>}
    </div>
  </section>;
}

function TaskLine({ task, onRemove, draggable, onDragStart, note }: { task: TaskSummary; onRemove?(): void; draggable?: boolean; onDragStart?(id: string): void; note?: string | null }) {
  const due = normalizeDate(task.due_date);
  return <div draggable={draggable} onDragStart={e => { e.dataTransfer.setData("text/task-id", task.id); e.dataTransfer.effectAllowed = "move"; onDragStart?.(task.id); }}
    className={`group flex items-center gap-2.5 px-3 py-2 ${draggable ? "cursor-grab active:cursor-grabbing" : ""}`}>
    <StatusDot status={effectiveStatus(task)} size={8} />
    <button className="min-w-0 flex-1 truncate text-left text-[13px] hover:underline" onClick={() => openTask(task.id)}>{task.title}</button>
    {note && <span className="hidden flex-none rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 sm:inline">{note}</span>}
    {task.priority !== "None" && <span title={task.priority} className="hidden sm:inline-flex"><PriorityFlag priority={task.priority} showLabel={false} /></span>}
    {due && <span className="hidden sm:inline"><DueLabel date={due} state={deadlineState(task)} compact /></span>}
    <AvatarStack people={task.assignees} size={20} />
    {onRemove && <button className="icon-button h-7 w-7 opacity-60 group-hover:opacity-100" aria-label={`Remover ${task.title} do sprint`} title="Devolver ao backlog" onClick={onRemove}><X size={14} /></button>}
  </div>;
}

function Planning({ onCreate }: { onCreate(): void }) {
  const { tasks } = useWorkspace();
  const { sprints, sprintOf, sprintsOf, tasksIn, setTaskSprint, startSprint, canManage, activeSprint } = usePlanning();
  const carriedFrom = (taskId: string) => { const past = sprintsOf(taskId).filter(x => x.state === "closed"); return past.length ? `veio do ${past[past.length - 1].name}` : null; };
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);
  const open = sprints.filter(s => s.state !== "closed").sort((a, b) => a.startDate.localeCompare(b.startDate));
  const backlog = tasks.filter(t => effectiveStatus(t) !== "Done" && !sprintOf(t.id) && matchesSearch(t, search))
    .sort((a, b) => PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank);
  const move = (ids: string[], sprintId: string | null) => { setTaskSprint(ids, sprintId); setSelected(new Set()); };
  const drop = (sprintId: string | null) => (e: DragEvent) => { e.preventDefault(); setDropTarget(null); const id = e.dataTransfer.getData("text/task-id") || dragId.current; dragId.current = null; if (id && canManage) move([id], sprintId); };
  const over = (key: string) => (e: DragEvent) => { if (!canManage) return; e.preventDefault(); setDropTarget(key); };

  return <div className="grid gap-4 lg:grid-cols-2">
    <section className={`card flex min-h-[320px] flex-col ${dropTarget === "backlog" ? "ring-2 ring-navy-600/40" : ""}`} onDragOver={over("backlog")} onDragLeave={() => setDropTarget(null)} onDrop={drop(null)}>
      <header className="border-b border-line px-4 py-3">
        <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-[13px] font-semibold"><Inbox size={15} /> Backlog</h2><span className="text-[12px] tabular-nums text-muted">{backlog.length} tarefas abertas sem sprint</span></div>
        <div className="relative mt-2.5"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="field-input py-1.5 pl-8" placeholder="Buscar no backlog…" value={search} onChange={e => setSearch(e.target.value)} /></div>
        {canManage && selected.size > 0 && <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg bg-navy-50 px-3 py-2 text-[12px]">
          <span className="font-medium">{selected.size} selecionada{selected.size === 1 ? "" : "s"}</span>
          {open.map(s => <button key={s.id} className="btn-secondary py-1 text-[12px]" onClick={() => move([...selected], s.id)}>Mover para {s.name}</button>)}
        </div>}
      </header>
      <div className="flex-1 divide-y divide-line/70 overflow-y-auto scroll-thin" style={{ maxHeight: 520 }}>
        {backlog.length === 0 ? <EmptyState compact icon={<CheckCircle2 size={20} />} title={search ? "Nada encontrado" : "Backlog vazio"} description={search ? "Tente outro termo." : "Todas as tarefas abertas já estão em um sprint."} />
          : backlog.map(t => <div key={t.id} className="flex items-center pl-3">
            {canManage && <input type="checkbox" aria-label={`Selecionar ${t.title}`} className="h-3.5 w-3.5 rounded border-slate-300 text-navy-800" checked={selected.has(t.id)}
              onChange={e => setSelected(prev => { const next = new Set(prev); if (e.target.checked) next.add(t.id); else next.delete(t.id); return next; })} />}
            <div className="min-w-0 flex-1"><TaskLine task={t} draggable={canManage} onDragStart={id => { dragId.current = id; }} /></div>
          </div>)}
      </div>
      {canManage && <p className="border-t border-line px-4 py-2 text-[11px] text-muted">Arraste tarefas para um sprint ou selecione várias e mova de uma vez.</p>}
    </section>

    <div className="space-y-4">
      {open.length === 0 && <div className="card"><EmptyState compact icon={<Rocket size={20} />} title="Nenhum sprint planejado" description="Crie o próximo sprint para começar a planejar." action={canManage && <button className="btn-primary" onClick={onCreate}><Plus size={15} /> Novo sprint</button>} /></div>}
      {open.map(s => {
        const list = tasksIn(s.id);
        return <section key={s.id} className={`card ${dropTarget === s.id ? "ring-2 ring-navy-600/40" : ""}`} onDragOver={over(s.id)} onDragLeave={() => setDropTarget(null)} onDrop={drop(s.id)}>
          <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
            <h2 className="text-[13px] font-semibold">{s.name}</h2>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.state === "active" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{s.state === "active" ? "Ativo" : "Planejado"}</span>
            <span className="text-[12px] text-muted">{range(s)} · {list.length} tarefa{list.length === 1 ? "" : "s"}</span>
            {canManage && s.state === "planned" && <button className="btn-secondary ml-auto py-1 text-[12px]" disabled={!!activeSprint} title={activeSprint ? `Encerre ${activeSprint.name} antes` : undefined} onClick={() => startSprint(s.id)}><Play size={13} /> Iniciar</button>}
          </header>
          <div className="divide-y divide-line/70">
            {list.length === 0 ? <p className="px-4 py-6 text-center text-[13px] text-muted">Arraste tarefas do backlog para cá.</p>
              : list.map(t => <TaskLine key={t.id} task={t} note={carriedFrom(t.id)} onRemove={canManage ? () => setTaskSprint([t.id], null) : undefined} />)}
          </div>
        </section>;
      })}
    </div>
  </div>;
}

function HistoryList() {
  const { sprints, tasksIn, sprintsOf } = usePlanning();
  const closed = sprints.filter(s => s.state === "closed").sort((a, b) => b.endDate.localeCompare(a.endDate));
  if (!closed.length) return <div className="card"><EmptyState compact icon={<History size={20} />} title="Nenhum sprint encerrado" description="Os resumos aparecem aqui ao encerrar cada sprint." /></div>;
  return <div className="card divide-y divide-line">
    {closed.map(s => {
      const sum = s.closedSummary;
      const pct = sum && sum.total ? (sum.done / sum.total) * 100 : 0;
      const list = tasksIn(s.id);
      const sharedWith = (taskId: string) => { const later = sprintsOf(taskId).filter(x => x.startDate > s.startDate); return later.length ? `também em ${later.map(x => x.name).join(", ")}` : null; };
      return <details key={s.id} className="group/h">
        <summary className="grid cursor-pointer list-none items-center gap-3 px-5 py-3.5 hover:bg-canvas/60 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_auto]">
          <div className="min-w-0"><p className="text-[13px] font-medium">{s.name} <span className="font-normal text-muted">· {range(s)}</span></p>{s.goal && <p className="truncate text-[12px] text-muted">{s.goal}</p>}</div>
          <ProgressBar value={pct} color="#16a34a" label="Concluído" />
          <p className="text-[12px] tabular-nums text-muted">{sum ? <><strong className="font-semibold text-ink">{sum.done}</strong> de {sum.total} concluídas{sum.carriedOver ? ` · ${sum.carriedOver} levadas adiante` : ""}</> : "—"}</p>
        </summary>
        <div className="divide-y divide-line/70 border-t border-line/70 bg-canvas/40">
          {list.length ? list.map(t => <TaskLine key={t.id} task={t} note={sharedWith(t.id)} />) : <p className="px-5 py-3 text-[12px] text-muted">As tarefas deste sprint não estão mais disponíveis.</p>}
        </div>
      </details>;
    })}
  </div>;
}

export function SprintsPage() {
  const { status } = useWorkspace();
  const { available, activeSprint, sprintOf, canManage, sprints } = usePlanning();
  const { params, setParams } = useRoute();
  const tab = (TABS.some(t => t.id === params.get("tab")) ? params.get("tab") : "tasks") as Tab;
  const [form, setForm] = useState<{ sprint?: Sprint } | null>(null);
  const [closing, setClosing] = useState<Sprint | null>(null);
  const activeId = activeSprint?.id;
  const inSprint = useCallback((t: TaskSummary) => !!activeId && sprintOf(t.id)?.id === activeId, [activeId, sprintOf]);
  const scope = useMemo(() => ({}), []);
  const nextPlanned = sprints.filter(s => s.state === "planned").sort((a, b) => a.startDate.localeCompare(b.startDate))[0];

  return <>
    <PageHeader breadcrumb={<span>Workspace</span>} title="Sprints" description="Ciclos de 2 semanas da área, com tarefas de qualquer projeto."
      actions={canManage && <button className="btn-primary" onClick={() => setForm({})}><Plus size={16} /> Novo sprint</button>}>
      <nav role="tablist" aria-label="Seções de sprints" className="scroll-thin -mb-px flex gap-1 overflow-x-auto">
        {TABS.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setParams(p => { p.set("tab", t.id); p.delete("view"); })}
          className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 pb-2.5 pt-1 text-[13px] font-medium ${tab === t.id ? "border-navy-900 text-navy-950" : "border-transparent text-muted hover:text-ink"}`}><t.icon size={15} />{t.label}</button>)}
      </nav>
    </PageHeader>
    {!available ? <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8"><div className="card p-6">
      <PendingApiNotice feature="Sprints">Ainda não há endpoints para sprints. A proposta de contrato está em docs/SPRINTS_E_METAS.md; nada é salvo enquanto isso.</PendingApiNotice>
    </div></div>
    : status === "loading" ? <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8"><Skeleton className="h-64" /></div>
    : <>
      {tab !== "history" && <div className="mx-auto max-w-[1500px] px-4 pt-6 md:px-8">
        {activeSprint ? <ActiveSprint sprint={activeSprint} onEdit={() => setForm({ sprint: activeSprint })} onClose={() => setClosing(activeSprint)} />
          : <div className="card"><EmptyState compact icon={<Rocket size={20} />} title="Nenhum sprint ativo"
            description={nextPlanned ? `${nextPlanned.name} está planejado para ${range(nextPlanned)}.` : "Crie um sprint e planeje as tarefas das próximas 2 semanas."}
            action={canManage && (nextPlanned ? <button className="btn-primary" onClick={() => setParams(p => { p.set("tab", "planning"); })}><CalendarRange size={15} /> Planejar {nextPlanned.name}</button> : <button className="btn-primary" onClick={() => setForm({})}><Plus size={15} /> Novo sprint</button>)} /></div>}
      </div>}
      {tab === "tasks" && (activeSprint ? <TaskViews scope={scope} baseFilter={inSprint} emptyTitle="Nenhuma tarefa neste sprint" emptyDescription="Use a aba Planejamento para trazer tarefas do backlog." /> : null)}
      {tab === "planning" && <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8"><Planning onCreate={() => setForm({})} /></div>}
      {tab === "history" && <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8"><HistoryList /></div>}
    </>}
    {form && <SprintFormModal sprint={form.sprint} onClose={() => setForm(null)} />}
    {closing && <CloseSprintModal sprint={closing} onClose={() => setClosing(null)} />}
  </>;
}
