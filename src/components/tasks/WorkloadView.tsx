import { Fragment, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, ChevronDown, UserX } from "lucide-react";
import type { TaskSummary } from "../../lib/api/contracts";
import type { PersonRef } from "../../app/extras";
import { openTask } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { addDays, addMonths, endOfMonth, formatShort, formatWeekday, isWeekend, normalizeDate, parseISODate, rangeDays, startOfMonth, startOfWeek, todayISO, type ISODate } from "../../utils/dates";
import { deadlineState, effectiveStatus } from "../../utils/tasks";
import { STATUS_META, STATUS_ORDER } from "../../utils/tokens";
import { Avatar, DueLabel, PendingApiBadge, PriorityFlag, StatusBadge } from "../ui/atoms";

type Mode = "week" | "month";

/** Uma tarefa ocupa o período se Start/Due date tocarem o intervalo. */
function touches(task: TaskSummary, from: ISODate, to: ISODate): boolean {
  const start = normalizeDate(task.start_date), due = normalizeDate(task.due_date);
  if (!start && !due) return false;
  const a = start ?? due!, b = due ?? start!;
  return a <= to && b >= from;
}

function StatusStack({ tasks }: { tasks: TaskSummary[] }) {
  if (!tasks.length) return <div className="h-2 rounded-full bg-slate-100" />;
  const counts = STATUS_ORDER.map(s => ({ s, n: tasks.filter(t => effectiveStatus(t) === s).length })).filter(x => x.n);
  return <div className="flex h-2 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={counts.map(c => `${c.s}: ${c.n}`).join(", ")}>
    {counts.map(c => <span key={c.s} title={`${c.s}: ${c.n}`} style={{ flex: c.n, background: STATUS_META[c.s].color }} />)}
  </div>;
}

/** Cor sequencial (uma matiz) pela quantidade de tarefas na célula. */
function loadTone(count: number) {
  if (!count) return { background: "transparent", color: "#a3adb5" };
  const steps = ["#e3eaee", "#c4d3db", "#8faab8", "#5f7a8b", "#2d4a5e"];
  const bg = steps[Math.min(count, steps.length) - 1];
  return { background: bg, color: count >= 3 ? "#fff" : "#20384a" };
}

export function WorkloadView({ tasks }: { tasks: TaskSummary[] }) {
  const { members, demoExtrasFor, mode: dataMode } = useWorkspace();
  const [mode, setMode] = useState<Mode>("week");
  const [cursor, setCursor] = useState(todayISO());
  const [includeDone, setIncludeDone] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const from = mode === "week" ? startOfWeek(cursor) : startOfMonth(cursor);
  const to = mode === "week" ? addDays(from, 6) : endOfMonth(cursor);
  const buckets: { label: string; sub: string; from: ISODate; to: ISODate; weekend?: boolean }[] = mode === "week"
    ? rangeDays(from, 7).map(d => ({ label: formatWeekday(d), sub: String(parseISODate(d).getDate()), from: d, to: d, weekend: isWeekend(d) }))
    : Array.from({ length: 6 }, (_, i) => addDays(startOfWeek(from), i * 7)).filter(w => w <= to).map(w => ({ label: `Sem. ${formatShort(w < from ? from : w)}`, sub: `até ${formatShort(addDays(w, 6) > to ? to : addDays(w, 6))}`, from: w < from ? from : w, to: addDays(w, 6) > to ? to : addDays(w, 6) }));

  const pool = tasks.filter(t => includeDone || effectiveStatus(t) !== "Done");
  const inPeriod = pool.filter(t => touches(t, from, to));
  const rows: { person: PersonRef | null; tasks: TaskSummary[]; undated: number }[] = [
    ...members.map(person => ({
      person,
      tasks: inPeriod.filter(t => t.assignees.some(a => a.id === person.id)),
      undated: pool.filter(t => !t.start_date && !t.due_date && t.assignees.some(a => a.id === person.id)).length
    })),
    { person: null, tasks: inPeriod.filter(t => !t.assignees.length), undated: pool.filter(t => !t.start_date && !t.due_date && !t.assignees.length).length }
  ];
  const hours = (list: TaskSummary[]) => {
    if (dataMode === "api") return null;
    const minutes = list.reduce((sum, t) => sum + (demoExtrasFor(t.id)?.estimateMinutes ?? 0), 0);
    return Math.round(minutes / 6) / 10;
  };
  const toggle = (key: string) => setExpanded(prev => { const next = new Set(prev); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  const step = (dir: number) => setCursor(c => mode === "week" ? addDays(c, dir * 7) : addMonths(c, dir));
  const gridCols = `minmax(220px,1.6fr) repeat(${buckets.length}, minmax(${mode === "week" ? 56 : 92}px,1fr)) 90px 96px 150px`;

  return <div className="px-4 pb-8 pt-4 md:px-8">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <button className="btn-secondary px-3 py-1.5" onClick={() => setCursor(todayISO())}>Hoje</button>
        <button className="icon-button h-8 w-8" aria-label="Período anterior" onClick={() => step(-1)}><ChevronLeft size={16} /></button>
        <button className="icon-button h-8 w-8" aria-label="Próximo período" onClick={() => step(1)}><ChevronRight size={16} /></button>
        <h2 className="ml-1 text-[14px] font-semibold text-navy-950">{formatShort(from)} – {formatShort(to)}</h2>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[12px] text-muted"><input type="checkbox" className="rounded border-slate-300 text-navy-800 focus:ring-navy-600" checked={includeDone} onChange={e => setIncludeDone(e.target.checked)} /> Incluir concluídas</label>
        <div role="tablist" className="flex rounded-lg border border-line bg-canvas p-0.5">
          {([["week", "Semanal"], ["month", "Mensal"]] as [Mode, string][]).map(([m, label]) =>
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`rounded-md px-3 py-1 text-[12px] font-medium ${mode === m ? "bg-white text-navy-950 shadow-card" : "text-muted hover:text-ink"}`}>{label}</button>)}
        </div>
      </div>
    </div>

    <div className="card overflow-hidden">
      <div className="scroll-thin overflow-x-auto">
        <div className="min-w-[860px]" role="table" aria-label="Carga de trabalho por pessoa">
          <div role="row" className="grid items-end border-b border-line bg-canvas/70 text-[11px] font-semibold uppercase tracking-wide text-muted" style={{ gridTemplateColumns: gridCols }}>
            <div className="px-4 py-2.5">Pessoa</div>
            {buckets.map(b => <div key={b.from} className={`px-1 py-2 text-center ${b.weekend ? "text-slate-400" : ""}`}><div>{b.label}</div><div className="font-normal normal-case tracking-normal">{b.sub}</div></div>)}
            <div className="px-2 py-2.5 text-right">Tarefas</div>
            <div className="px-2 py-2.5 text-right">Horas est.</div>
            <div className="px-4 py-2.5">Status</div>
          </div>
          {rows.map(row => {
            const key = row.person?.id ?? "none";
            const open = expanded.has(key);
            const overdue = row.tasks.filter(t => deadlineState(t) === "Overdue").length;
            const h = hours(row.tasks);
            return <Fragment key={key}>
              <div role="row" className="grid items-center border-b border-line/70 bg-white hover:bg-[#fafbf9]" style={{ gridTemplateColumns: gridCols }}>
                <button onClick={() => toggle(key)} aria-expanded={open} className="flex min-w-0 items-center gap-2.5 px-4 py-3 text-left">
                  <ChevronDown size={14} className={`flex-none text-muted transition ${open ? "" : "-rotate-90"}`} />
                  {row.person ? <Avatar id={row.person.id} name={row.person.displayName} size={28} /> : <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserX size={14} /></span>}
                  <span className="min-w-0"><span className="block truncate text-[13px] font-medium">{row.person?.displayName ?? "Sem responsável"}</span>
                    <span className="flex items-center gap-2 text-[11px] text-muted">{overdue > 0 && <span className="inline-flex items-center gap-0.5 font-medium text-rose-700"><AlertTriangle size={11} />{overdue} atrasada{overdue > 1 ? "s" : ""}</span>}{row.undated > 0 && <span>{row.undated} sem data</span>}</span></span>
                </button>
                {buckets.map(b => {
                  const count = row.tasks.filter(t => touches(t, b.from, b.to)).length;
                  const tone = loadTone(count);
                  return <div key={b.from} className={`flex justify-center px-1 py-2 ${b.weekend ? "bg-[#fafaf7]" : ""}`}>
                    <span title={`${count} tarefa(s)`} className="inline-flex h-7 min-w-[34px] items-center justify-center rounded-md text-[12px] font-semibold tabular-nums" style={tone}>{count || "·"}</span>
                  </div>;
                })}
                <div className="px-2 text-right text-[13px] font-semibold tabular-nums">{row.tasks.length}</div>
                <div className="px-2 text-right text-[13px] tabular-nums text-muted">{h === null ? <span title="Estimativas aguardando API">—</span> : `${h} h`}</div>
                <div className="px-4"><StatusStack tasks={row.tasks} /></div>
              </div>
              {open && <div className="border-b border-line/70 bg-[#fbfbf9] px-4 py-2 pl-12">
                {row.tasks.length ? row.tasks.map(t => <button key={t.id} onClick={() => openTask(t.id)} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-white">
                  <span className="min-w-0 flex-1 truncate text-[13px]">{t.title}</span>
                  <StatusBadge status={effectiveStatus(t)} compact /><PriorityFlag priority={t.priority} compact showLabel={false} />
                  <span className="w-20 text-right"><DueLabel date={normalizeDate(t.due_date)} state={deadlineState(t)} compact /></span>
                </button>) : <p className="py-2 text-[12px] text-muted">Nenhuma tarefa no período.</p>}
              </div>}
            </Fragment>;
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-2.5 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">Carga por dia:{[1, 2, 3, 4, 5].map(n => <span key={n} className="inline-flex h-4 w-5 items-center justify-center rounded text-[9px] font-semibold" style={loadTone(n)}>{n === 5 ? "5+" : n}</span>)}</span>
        {STATUS_ORDER.map(s => <span key={s} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: STATUS_META[s].color }} />{s}</span>)}
        {dataMode === "api" && <PendingApiBadge label="Horas estimadas: aguardando API" />}
      </div>
    </div>
    <p className="mt-2 text-[11px] text-muted">Sem configuração de capacidade individual no MVP. Tarefas contam em cada dia entre Start date e Due date.</p>
  </div>;
}
