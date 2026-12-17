import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarX2, Flag, Play } from "lucide-react";
import type { TaskSummary } from "../../lib/api/contracts";
import { openTask, useRoute } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import {
  addDays, addMonths, diffDays, formatLong, formatMonth, formatShort, formatWeekday, isWeekend, normalizeDate, parseISODate,
  rangeDays, startOfMonth, startOfWeek, todayISO, type ISODate
} from "../../utils/dates";
import { effectiveStatus } from "../../utils/tasks";
import { PRIORITY_META, STATUS_META } from "../../utils/tokens";
import { AvatarStack, PriorityFlag, StatusBadge } from "../ui/atoms";

type Mode = "month" | "week" | "day";
type Kind = "single" | "start" | "due" | "span";
interface Entry { task: TaskSummary; kind: Kind }

/** Distribui as tarefas pelos dias: Start date, Due date e o período entre elas (D-092). */
function buildIndex(tasks: TaskSummary[], from: ISODate, to: ISODate): Map<ISODate, Entry[]> {
  const index = new Map<ISODate, Entry[]>();
  const push = (day: ISODate, entry: Entry) => { if (day >= from && day <= to) index.set(day, [...(index.get(day) ?? []), entry]); };
  for (const task of tasks) {
    const start = normalizeDate(task.start_date), due = normalizeDate(task.due_date);
    if (start && due && start < due) {
      const first = start < from ? from : start, last = due > to ? to : due;
      for (let day = first; day <= last; day = addDays(day, 1)) push(day, { task, kind: day === start ? "start" : day === due ? "due" : "span" });
    } else if (due) push(due, { task, kind: start === due ? "single" : "due" });
    else if (start) push(start, { task, kind: "start" });
  }
  for (const list of index.values()) list.sort((a, b) => PRIORITY_META[a.task.priority].rank - PRIORITY_META[b.task.priority].rank);
  return index;
}

const KIND_LABEL: Record<Kind, string> = { single: "Início e entrega", start: "Início", due: "Entrega", span: "Em andamento" };

function Chip({ entry, day, onDragStart, large, thin }: { entry: Entry; day: ISODate; onDragStart(e: React.DragEvent): void; large?: boolean; thin?: boolean }) {
  const { canEditTask } = useWorkspace();
  const { task, kind } = entry;
  if (thin) {
    // Dias intermediários do período: barra discreta, sem repetir o título.
    return <button type="button" draggable={canEditTask(task)} onDragStart={onDragStart} onClick={e => { e.stopPropagation(); openTask(task.id); }}
      title={`${task.title} · em andamento`} aria-label={`${task.title} (período em andamento)`}
      className="block h-1.5 w-full rounded-full opacity-60 transition hover:opacity-100" style={{ background: STATUS_META[effectiveStatus(task)].color }} />;
  }
  const color = STATUS_META[effectiveStatus(task)].color;
  const done = effectiveStatus(task) === "Done";
  return <button type="button" draggable={canEditTask(task)} onDragStart={onDragStart} onClick={e => { e.stopPropagation(); openTask(task.id); }}
    title={`${task.title} · ${KIND_LABEL[kind]} · ${effectiveStatus(task)} · ${task.priority}`} data-day={day}
    className={`flex w-full items-center gap-1.5 rounded-md border-l-[3px] text-left transition hover:brightness-95 ${large ? "px-2.5 py-2 text-[13px]" : "px-1.5 py-[3px] text-[11px]"} ${kind === "span" ? "opacity-70" : ""}`}
    style={{ borderLeftColor: color, background: kind === "span" ? `${STATUS_META[effectiveStatus(task)].soft}` : STATUS_META[effectiveStatus(task)].soft }}>
    {kind === "start" && <Play size={large ? 12 : 9} className="flex-none text-muted" aria-label="Início" />}
    {(kind === "due" || kind === "single") && <Flag size={large ? 12 : 9} className="flex-none" color={PRIORITY_META[task.priority].color} fill={task.priority === "None" ? "none" : PRIORITY_META[task.priority].color} aria-label="Entrega" />}
    <span className={`min-w-0 flex-1 truncate font-medium text-ink ${done ? "line-through opacity-60" : ""}`}>{task.title}</span>
    {large && <AvatarStack people={task.assignees} size={20} />}
  </button>;
}

export function CalendarView({ tasks, onCreateAt }: { tasks: TaskSummary[]; onCreateAt(date: ISODate): void }) {
  const { updateTask, canCreateTask } = useWorkspace();
  const { params, setParams } = useRoute();
  const mode = (["month", "week", "day"].includes(params.get("cal") ?? "") ? params.get("cal") : "month") as Mode;
  const today = todayISO();
  const [cursor, setCursor] = useState<ISODate>(params.get("date") && /^\d{4}-\d{2}-\d{2}$/.test(params.get("date")!) ? params.get("date")! : today);
  const [overDay, setOverDay] = useState<ISODate | null>(null);

  const setMode = (m: Mode) => setParams(p => { p.set("cal", m); });
  const go = (date: ISODate) => { setCursor(date); setParams(p => { p.set("date", date); }); };

  const days = mode === "month" ? rangeDays(startOfWeek(startOfMonth(cursor)), 42) : mode === "week" ? rangeDays(startOfWeek(cursor), 7) : [cursor];
  const index = useMemo(() => buildIndex(tasks, days[0], days[days.length - 1]), [tasks, days[0], days[days.length - 1]]);
  const unscheduled = tasks.filter(t => !t.start_date && !t.due_date);

  const step = (dir: number) => go(mode === "month" ? addMonths(cursor, dir) : addDays(cursor, dir * (mode === "week" ? 7 : 1)));
  const title = mode === "month" ? formatMonth(cursor) : mode === "week" ? `${formatShort(days[0])} – ${formatShort(days[6])}` : formatLong(cursor);

  function onDragStart(e: React.DragEvent, taskId: string, day: ISODate | "") {
    e.dataTransfer.setData("text/calendar", JSON.stringify({ taskId, day }));
    e.dataTransfer.effectAllowed = "move";
  }

  /** Mover uma tarefa desloca Start e Due date juntos, preservando a duração. */
  function onDrop(e: React.DragEvent, target: ISODate) {
    e.preventDefault();
    setOverDay(null);
    try {
      const { taskId, day } = JSON.parse(e.dataTransfer.getData("text/calendar")) as { taskId: string; day: ISODate | "" };
      const task = tasks.find(t => t.id === taskId);
      if (!task) return;
      const start = normalizeDate(task.start_date), due = normalizeDate(task.due_date);
      if (!day) { void updateTask(taskId, { dueDate: target }, { silent: true }); return; }
      const delta = diffDays(target, day);
      if (!delta) return;
      void updateTask(taskId, { ...(start ? { startDate: addDays(start, delta) } : {}), ...(due ? { dueDate: addDays(due, delta) } : {}) }, { silent: true });
    } catch { /* arraste de outra origem */ }
  }

  const dropProps = (day: ISODate) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes("text/calendar")) { e.preventDefault(); setOverDay(day); } },
    onDragLeave: () => setOverDay(d => d === day ? null : d),
    onDrop: (e: React.DragEvent) => onDrop(e, day)
  });

  return <div className="flex flex-col gap-4 px-4 pb-8 pt-4 md:px-8 xl:flex-row">
    <div className="card min-w-0 flex-1 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <button className="btn-secondary px-3 py-1.5" onClick={() => go(today)}>Hoje</button>
          <button className="icon-button h-8 w-8" aria-label="Anterior" onClick={() => step(-1)}><ChevronLeft size={16} /></button>
          <button className="icon-button h-8 w-8" aria-label="Próximo" onClick={() => step(1)}><ChevronRight size={16} /></button>
          <h2 className="ml-1 text-[15px] font-semibold text-navy-950">{title}</h2>
        </div>
        <div role="tablist" aria-label="Modo do calendário" className="flex rounded-lg border border-line bg-canvas p-0.5">
          {([["day", "Dia"], ["week", "Semana"], ["month", "Mês"]] as [Mode, string][]).map(([m, label]) =>
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`rounded-md px-3 py-1 text-[12px] font-medium transition ${mode === m ? "bg-white text-navy-950 shadow-card" : "text-muted hover:text-ink"}`}>{label}</button>)}
        </div>
      </div>

      {mode !== "day" && <div className="grid grid-cols-7 border-b border-line bg-canvas/60">
        {days.slice(0, 7).map(d => <div key={d} className="px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted">{formatWeekday(d)}</div>)}
      </div>}

      {mode === "month" && <div className="grid grid-cols-7">
        {days.map(day => {
          const all = index.get(day) ?? [];
          const entries = all.filter(e => e.kind !== "span");
          const spans = all.filter(e => e.kind === "span");
          const inMonth = day.slice(0, 7) === cursor.slice(0, 7);
          return <div key={day} {...dropProps(day)} onClick={() => canCreateTask && onCreateAt(day)}
            className={`group min-h-[104px] cursor-pointer border-b border-r border-line/80 p-1.5 transition md:min-h-[120px] ${overDay === day ? "bg-navy-50" : isWeekend(day) ? "bg-[#fafaf7]" : "bg-white"} ${inMonth ? "" : "opacity-55"} hover:bg-[#f8faf9]`}>
            <div className="mb-1 flex items-center justify-between">
              <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12px] ${day === today ? "bg-navy-900 font-semibold text-white" : "text-ink/80"}`}>{parseISODate(day).getDate()}</span>
              {canCreateTask && <span className="text-[11px] text-muted opacity-0 group-hover:opacity-100">+ tarefa</span>}
            </div>
            <div className="space-y-1">
              {entries.slice(0, 3).map(entry => <Chip key={entry.task.id} entry={entry} day={day} onDragStart={e => onDragStart(e, entry.task.id, day)} />)}
              {entries.length > 3 && <button onClick={e => { e.stopPropagation(); go(day); setMode("day"); }} className="px-1 text-[11px] font-medium text-navy-700 hover:underline">+{entries.length - 3} mais</button>}
              {spans.length > 0 && <div className="space-y-[3px] pt-0.5">{spans.slice(0, 3).map(entry => <Chip key={entry.task.id} thin entry={entry} day={day} onDragStart={e => onDragStart(e, entry.task.id, day)} />)}</div>}
            </div>
          </div>;
        })}
      </div>}

      {mode === "week" && <div className="grid min-h-[420px] grid-cols-7">
        {days.map(day => <div key={day} {...dropProps(day)} className={`border-r border-line/80 p-2 ${overDay === day ? "bg-navy-50" : isWeekend(day) ? "bg-[#fafaf7]" : ""}`}>
          <div className="mb-2 flex items-center justify-between">
            <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full text-[13px] font-semibold ${day === today ? "bg-navy-900 text-white" : "text-navy-950"}`}>{parseISODate(day).getDate()}</span>
            {canCreateTask && <button onClick={() => onCreateAt(day)} className="rounded px-1 text-[11px] text-muted hover:bg-canvas hover:text-ink" aria-label={`Criar tarefa em ${formatShort(day)}`}>+</button>}
          </div>
          <div className="space-y-1">{(index.get(day) ?? []).map(entry => <Chip key={entry.task.id} entry={entry} day={day} onDragStart={e => onDragStart(e, entry.task.id, day)} />)}</div>
        </div>)}
      </div>}

      {mode === "day" && <div {...dropProps(cursor)} className={`min-h-[360px] p-4 ${overDay === cursor ? "bg-navy-50" : ""}`}>
        <div className="mb-3 flex items-center justify-between">
          <p className="section-title">Sem horário definido</p>
          {canCreateTask && <button className="btn-ghost py-1 text-[12px]" onClick={() => onCreateAt(cursor)}>+ Nova tarefa neste dia</button>}
        </div>
        <div className="space-y-1.5">
          {(index.get(cursor) ?? []).map(entry => <div key={entry.task.id} className="flex items-center gap-3">
            <div className="flex-1"><Chip large entry={entry} day={cursor} onDragStart={e => onDragStart(e, entry.task.id, cursor)} /></div>
            <span className="hidden w-28 text-[11px] text-muted sm:block">{KIND_LABEL[entry.kind]}</span>
            <span className="hidden sm:block"><StatusBadge status={effectiveStatus(entry.task)} compact /></span>
          </div>)}
          {!(index.get(cursor) ?? []).length && <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-[13px] text-muted">Nenhuma tarefa neste dia.</p>}
        </div>
        <p className="mt-6 text-[11px] text-muted">A distribuição por horário será exibida quando a API aceitar horário em Start/Due date.</p>
      </div>}
    </div>

    <aside className="card w-full flex-none self-start xl:w-[270px]" aria-label="Tarefas sem data">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3"><CalendarX2 size={16} className="text-muted" /><h3 className="text-[13px] font-semibold">Sem data</h3><span className="text-[12px] text-muted">{unscheduled.length}</span></div>
      <div className="scroll-thin max-h-[420px] space-y-1.5 overflow-y-auto p-3">
        {unscheduled.map(task => <div key={task.id} draggable onDragStart={e => onDragStart(e, task.id, "")} onClick={() => openTask(task.id)}
          className="cursor-pointer rounded-lg border border-line bg-white px-2.5 py-2 text-[12px] transition hover:border-slate-300">
          <p className="font-medium text-ink">{task.title}</p>
          <div className="mt-1 flex items-center justify-between"><PriorityFlag priority={task.priority} compact /><AvatarStack people={task.assignees} size={18} /></div>
        </div>)}
        {!unscheduled.length && <p className="px-1 py-4 text-center text-[12px] text-muted">Todas as tarefas têm data.</p>}
        {unscheduled.length > 0 && <p className="px-1 pt-1 text-[11px] text-muted">Arraste para um dia para definir a Due date.</p>}
      </div>
    </aside>
  </div>;
}
