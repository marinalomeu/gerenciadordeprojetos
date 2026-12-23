import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Clock3, Eye, EyeOff, Hourglass, LayoutGrid, ListTodo, Plus, RotateCcw, Timer, UserX, Zap
} from "lucide-react";
import type { TaskSummary } from "../lib/api/contracts";
import { hrefTo, openTask } from "../app/router";
import { useAuth } from "../app/session";
import { useWorkspace } from "../app/workspace";
import { PageHeader } from "../components/layout/AppShell";
import { Avatar, DueLabel, EmptyState, ErrorState, PendingApiNotice, PriorityFlag, Skeleton, StatusBadge } from "../components/ui/atoms";
import { useTaskCreator } from "../components/tasks/TaskCreateModal";
import { addDays, normalizeDate, startOfMonth, todayISO } from "../utils/dates";
import { deadlineState, effectiveStatus, isClosed } from "../utils/tasks";
import { STATUS_META, STATUS_ORDER, projectColor } from "../utils/tokens";

type Period = "7d" | "30d" | "month" | "all";
const PERIODS: [Period, string][] = [["7d", "7 dias"], ["30d", "30 dias"], ["month", "Este mês"], ["all", "Tudo"]];

type WidgetId = "status" | "projects" | "team" | "punctuality" | "mine" | "time" | "activity";
const WIDGETS: Record<WidgetId, string> = {
  mine: "Minha operação", status: "Tarefas por status", punctuality: "Pontualidade", projects: "Projetos",
  team: "Equipe", time: "Tempo estimado × registrado", activity: "Atividade recente"
};
const DEFAULT_WIDGETS: { id: WidgetId; visible: boolean }[] = (["mine", "status", "punctuality", "projects", "team", "time", "activity"] as WidgetId[]).map(id => ({ id, visible: true }));
const STORAGE_KEY = "valor.ui.dashboard-widgets.v1";

function periodStart(period: Period): string | null {
  const today = todayISO();
  if (period === "7d") return addDays(today, -6);
  if (period === "30d") return addDays(today, -29);
  if (period === "month") return startOfMonth(today);
  return null;
}

function Widget({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`card flex flex-col ${className}`}>
    <header className="flex items-center justify-between gap-2 border-b border-line px-5 py-3.5"><h2 className="text-[13px] font-semibold text-navy-950">{title}</h2>{action}</header>
    <div className="flex-1 p-5">{children}</div>
  </section>;
}

function Kpi({ label, value, hint, icon, tone, href }: { label: string; value: number; hint: string; icon: ReactNode; tone: string; href: string }) {
  return <a href={href} className="card group relative flex items-start gap-3 overflow-hidden p-4 transition hover:-translate-y-px hover:shadow-soft md:p-5"
    style={{ background: `linear-gradient(135deg, ${tone}14 0%, #ffffff 55%)` }}>
    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: `${tone}1f`, boxShadow: `inset 0 0 0 1px ${tone}33`, color: tone }}>{icon}</span>
    <span className="min-w-0">
      <span className="block text-[12px] font-medium text-muted">{label}</span>
      <span className="font-display mt-0.5 block text-[30px] font-bold leading-tight text-navy-950 tabular-nums">{value}</span>
      <span className="block text-[11px] text-muted group-hover:text-navy-700">{hint} →</span>
    </span>
  </a>;
}

/** Barra segmentada por status com legenda e contagens (identidade nunca só pela cor). */
function StatusDistribution({ tasks }: { tasks: TaskSummary[] }) {
  const total = tasks.length;
  const rows = STATUS_ORDER.map(s => ({ s, n: tasks.filter(t => effectiveStatus(t) === s).length }));
  if (!total) return <p className="text-[13px] text-muted">Sem tarefas.</p>;
  return <div>
    <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={rows.map(r => `${r.s}: ${r.n}`).join(", ")}>
      {rows.filter(r => r.n).map(r => <a key={r.s} href={hrefTo("/tasks", { view: "list", statuses: r.s })} title={`${r.s}: ${r.n}`} style={{ flex: r.n, background: STATUS_META[r.s].color }} className="transition hover:brightness-90" />)}
    </div>
    <table className="mt-4 w-full text-[13px]">
      <caption className="sr-only">Tarefas por status</caption>
      <tbody>{rows.map(r => <tr key={r.s} className="group">
        <td className="py-1"><a href={hrefTo("/tasks", { view: "list", statuses: r.s })} className="inline-flex items-center gap-2 hover:underline"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_META[r.s].color }} />{r.s}</a></td>
        <td className="w-12 py-1 text-right font-medium tabular-nums">{r.n}</td>
        <td className="w-14 py-1 text-right text-[12px] tabular-nums text-muted">{Math.round((r.n / total) * 100)}%</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function Punctuality({ tasks, from }: { tasks: TaskSummary[]; from: string | null }) {
  const done = tasks.filter(t => effectiveStatus(t) === "Done" && t.due_date && (!from || (normalizeDate(t.completed_at) ?? "") >= from));
  const onTime = done.filter(t => deadlineState(t) === "Done on time").length;
  const late = done.length - onTime;
  const pct = done.length ? Math.round((onTime / done.length) * 100) : null;
  return <div>
    <div className="flex items-end gap-3">
      <span className="text-[40px] font-semibold leading-none tracking-tight text-navy-950 tabular-nums">{pct === null ? "—" : `${pct}%`}</span>
      <span className="pb-1 text-[12px] text-muted">das entregas com prazo foram<br />concluídas no prazo</span>
    </div>
    <div className="mt-5 space-y-2.5 text-[13px]">
      {[["Done on time", onTime, "#16a34a"], ["Done late", late, "#ea580c"]].map(([label, n, color]) => <div key={label as string}>
        <div className="mb-1 flex justify-between"><span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color as string }} />{label}</span><span className="font-medium tabular-nums">{n}</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: done.length ? `${((n as number) / done.length) * 100}%` : 0, background: color as string }} /></div>
      </div>)}
    </div>
    <p className="mt-4 text-[11px] text-muted">{done.length} tarefa{done.length === 1 ? "" : "s"} concluída{done.length === 1 ? "" : "s"} com Due date no período.</p>
  </div>;
}

function ProjectsWidget({ tasks }: { tasks: TaskSummary[] }) {
  const { projects } = useWorkspace();
  const rows = [
    ...projects.filter(p => p.canViewContent).map(p => ({ id: p.id, name: p.name, list: tasks.filter(t => t.projects.some(x => x.id === p.id)), href: hrefTo(`/projects/${p.id}`) })),
    { id: "none", name: "Sem projeto", list: tasks.filter(t => !t.projects.length), href: hrefTo("/tasks", { view: "list", projects: "none" }) }
  ];
  return <div className="-mx-5 -my-2 overflow-x-auto">
    <table className="w-full min-w-[420px] text-[13px]">
      <thead><tr className="text-left text-[11px] uppercase tracking-wide text-muted"><th className="px-5 py-2 font-semibold">Projeto</th><th className="px-2 py-2 text-right font-semibold">Abertas</th><th className="px-2 py-2 text-right font-semibold">Atrasadas</th><th className="w-[34%] px-5 py-2 font-semibold">Concluídas</th></tr></thead>
      <tbody>{rows.map(r => {
        const done = r.list.filter(t => effectiveStatus(t) === "Done").length;
        const overdue = r.list.filter(t => deadlineState(t) === "Overdue").length;
        const counted = r.list.filter(t => effectiveStatus(t) !== "Discarded").length;
        const pct = counted ? (done / counted) * 100 : 0;
        return <tr key={r.id} className="border-t border-line/70 hover:bg-canvas/60">
          <td className="px-5 py-2.5"><a href={r.href} className="inline-flex items-center gap-2 font-medium hover:underline">{r.id !== "none" ? <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: projectColor(r.id) }} /> : <span className="h-2.5 w-2.5 rounded-[3px] border border-dashed border-slate-400" />}{r.name}</a></td>
          <td className="px-2 py-2.5 text-right tabular-nums">{r.list.length - done}</td>
          <td className={`px-2 py-2.5 text-right tabular-nums ${overdue ? "font-semibold text-rose-700" : "text-muted"}`}>{overdue}</td>
          <td className="px-5 py-2.5"><div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} /></div><span className="w-16 text-right text-[11px] tabular-nums text-muted">{done}/{r.list.length}</span></div></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function TeamWidget({ tasks }: { tasks: TaskSummary[] }) {
  const { members, mode, demoExtrasFor, details } = useWorkspace();
  const rows = [...members.map(m => ({ person: m, list: tasks.filter(t => t.assignees.some(a => a.id === m.id)) })), { person: null, list: tasks.filter(t => !t.assignees.length) }];
  // Estimativas ainda não têm endpoint; tempo registrado exige relatório agregado (não disponível na listagem).
  const hours = (list: TaskSummary[], key: "estimate" | "logged") => {
    if (mode === "api") return "—";
    const minutes = key === "estimate" ? list.reduce((s, t) => s + (demoExtrasFor(t.id)?.estimateMinutes ?? 0), 0)
      : list.reduce((s, t) => s + (details[t.id]?.timeEntries.reduce((x, e) => x + (e.durationSeconds ?? 0), 0) ?? 0), 0) / 60;
    return `${Math.round(minutes / 6) / 10} h`;
  };
  return <div className="-mx-5 -my-2 overflow-x-auto">
    <table className="w-full min-w-[560px] text-[13px]">
      <thead><tr className="text-left text-[11px] uppercase tracking-wide text-muted"><th className="px-5 py-2 font-semibold">Pessoa</th><th className="w-[32%] px-2 py-2 font-semibold">Por status</th><th className="px-2 py-2 text-right font-semibold">Abertas</th><th className="px-2 py-2 text-right font-semibold">Atrasadas</th><th className="px-2 py-2 text-right font-semibold">Estimado</th><th className="px-5 py-2 text-right font-semibold">Registrado</th></tr></thead>
      <tbody>{rows.map(({ person, list }) => {
        const open = list.filter(t => !isClosed(t));
        const overdue = list.filter(t => deadlineState(t) === "Overdue").length;
        const counts = STATUS_ORDER.map(s => ({ s, n: list.filter(t => effectiveStatus(t) === s).length })).filter(c => c.n);
        return <tr key={person?.id ?? "none"} className="border-t border-line/70 hover:bg-canvas/60">
          <td className="px-5 py-2.5"><a href={hrefTo("/tasks", { view: "list", assignees: person?.id ?? "none" })} className="inline-flex items-center gap-2 hover:underline">
            {person ? <Avatar id={person.id} name={person.displayName} size={24} /> : <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserX size={12} /></span>}{person?.displayName ?? "Sem responsável"}</a></td>
          <td className="px-2 py-2.5">{counts.length ? <div className="flex h-2 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={counts.map(c => `${c.s}: ${c.n}`).join(", ")}>{counts.map(c => <span key={c.s} title={`${c.s}: ${c.n}`} style={{ flex: c.n, background: STATUS_META[c.s].color }} />)}</div> : <span className="text-[12px] text-muted">—</span>}</td>
          <td className="px-2 py-2.5 text-right tabular-nums">{open.length}</td>
          <td className={`px-2 py-2.5 text-right tabular-nums ${overdue ? "font-semibold text-rose-700" : "text-muted"}`}>{overdue}</td>
          <td className="px-2 py-2.5 text-right tabular-nums text-muted" title={mode === "api" ? "Aguardando API de tempo" : undefined}>{hours(open, "estimate")}</td>
          <td className="px-5 py-2.5 text-right tabular-nums text-muted" title={mode === "api" ? "Aguardando API de tempo" : undefined}>{hours(list, "logged")}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function MyWork({ tasks }: { tasks: TaskSummary[] }) {
  const { user } = useAuth();
  const today = todayISO();
  const mine = tasks.filter(t => t.assignees.some(a => a.id === user.id) && !isClosed(t));
  const groups: [string, TaskSummary[]][] = [
    ["Atrasadas", mine.filter(t => deadlineState(t) === "Overdue")],
    ["Hoje", mine.filter(t => normalizeDate(t.due_date) === today)],
    ["Próximos 7 dias", mine.filter(t => { const d = normalizeDate(t.due_date); return !!d && d > today && d <= addDays(today, 7); })]
  ];
  if (!mine.length) return <EmptyState compact icon={<CheckCircle2 size={20} />} title="Nada pendente com você" description="Tarefas atribuídas a você aparecerão aqui." />;
  return <div className="space-y-4">
    {groups.map(([label, list]) => <div key={label}>
      <p className={`section-title mb-1.5 ${label === "Atrasadas" && list.length ? "text-rose-700" : ""}`}>{label} · {list.length}</p>
      {list.length ? <ul>{list.slice(0, 5).map(t => <li key={t.id}><button onClick={() => openTask(t.id)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-canvas">
        <PriorityFlag priority={t.priority} showLabel={false} compact />
        <span className="min-w-0 flex-1 truncate text-[13px]">{t.title}</span>
        <span className="hidden sm:inline"><StatusBadge status={effectiveStatus(t)} compact /></span>
        <span className="w-16 text-right"><DueLabel date={normalizeDate(t.due_date)} state={deadlineState(t)} compact /></span>
      </button></li>)}</ul> : <p className="px-2 text-[12px] text-muted">Nenhuma.</p>}
    </div>)}
    <a href={hrefTo("/my-tasks")} className="inline-block text-[12px] font-medium text-navy-800 hover:underline">Ver todas as minhas tarefas ({mine.length}) →</a>
  </div>;
}

function TimeWidget({ tasks }: { tasks: TaskSummary[] }) {
  const { demoExtrasFor, details, mode } = useWorkspace();
  if (mode === "api") return <PendingApiNotice feature="Comparação de tempo estimado e registrado">Depende do campo de estimativa e de um relatório agregado de tempo. Os registros individuais já aparecem no detalhe de cada tarefa.</PendingApiNotice>;
  const est = tasks.reduce((s, t) => s + (demoExtrasFor(t.id)?.estimateMinutes ?? 0), 0) / 60;
  const logged = tasks.reduce((s, t) => s + (details[t.id]?.timeEntries.reduce((x, e) => x + (e.durationSeconds ?? 0), 0) ?? 0), 0) / 3600;
  const max = Math.max(est, logged, 1);
  return <div className="space-y-3 text-[13px]">
    {[["Estimado", est, "#5f7a8b"], ["Registrado", logged, "#20384a"]].map(([label, h, color]) => <div key={label as string}>
      <div className="mb-1 flex justify-between"><span>{label}</span><span className="font-medium tabular-nums">{(h as number).toFixed(1)} h</span></div>
      <div className="h-3 overflow-hidden rounded bg-slate-100"><div className="h-full rounded" style={{ width: `${((h as number) / max) * 100}%`, background: color as string }} /></div>
    </div>)}
    <p className="text-[11px] text-muted">Dados demonstrativos.</p>
  </div>;
}

function ActivityWidget() {
  const { tasks, demoExtrasFor, mode } = useWorkspace();
  if (mode === "api") return <PendingApiNotice feature="Atividade recente" />;
  const items = tasks.flatMap(t => (demoExtrasFor(t.id)?.activity ?? []).map(a => ({ ...a, task: t }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  return <ul className="space-y-2.5">{items.map(a => <li key={a.id} className="flex items-start gap-2.5 text-[12px]">
    <Avatar id={a.actor.id} name={a.actor.displayName} size={22} />
    <span className="min-w-0 flex-1"><span className="font-medium">{a.actor.displayName}</span> <span className="text-muted">{a.text} em</span> <button className="font-medium text-navy-800 hover:underline" onClick={() => openTask(a.task.id)}>{a.task.title}</button></span>
  </li>)}</ul>;
}

function useWidgetLayout() {
  const [layout, setLayout] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as typeof DEFAULT_WIDGETS | null;
      if (saved && saved.length === DEFAULT_WIDGETS.length && saved.every(w => w.id in WIDGETS)) return saved;
    } catch { /* ignora */ }
    return DEFAULT_WIDGETS;
  });
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(layout)); } catch { /* sem armazenamento */ } }, [layout]);
  return [layout, setLayout] as const;
}

export function DashboardPage() {
  const { tasks, status, error, refresh, canCreateTask } = useWorkspace();
  const { user } = useAuth();
  const { openCreate } = useTaskCreator();
  const [period, setPeriod] = useState<Period>("30d");
  const [layout, setLayout] = useWidgetLayout();
  const [customizing, setCustomizing] = useState(false);
  const from = periodStart(period);

  const stats = useMemo(() => ({
    done: tasks.filter(t => effectiveStatus(t) === "Done" && (!from || (normalizeDate(t.completed_at ?? t.updated_at) ?? "") >= from)).length,
    overdue: tasks.filter(t => deadlineState(t) === "Overdue").length,
    doing: tasks.filter(t => effectiveStatus(t) === "Doing").length,
    pending: tasks.filter(t => !["Done", "Doing", "Discarded"].includes(effectiveStatus(t))).length
  }), [tasks, from]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const move = (i: number, d: number) => { const next = [...layout]; const [x] = next.splice(i, 1); next.splice(i + d, 0, x); setLayout(next); };

  const render = (id: WidgetId) => {
    switch (id) {
      case "mine": return <Widget key={id} title={WIDGETS[id]} className="xl:col-span-2"><MyWork tasks={tasks} /></Widget>;
      case "status": return <Widget key={id} title={WIDGETS[id]} action={<a href={hrefTo("/tasks", { view: "list" })} className="text-[12px] text-navy-800 hover:underline">Abrir lista</a>}><StatusDistribution tasks={tasks} /></Widget>;
      case "punctuality": return <Widget key={id} title={WIDGETS[id]}><Punctuality tasks={tasks} from={from} /></Widget>;
      case "projects": return <Widget key={id} title={WIDGETS[id]} className="xl:col-span-2" action={<a href={hrefTo("/projects")} className="text-[12px] text-navy-800 hover:underline">Ver projetos</a>}><ProjectsWidget tasks={tasks} /></Widget>;
      case "team": return <Widget key={id} title={WIDGETS[id]} className="xl:col-span-3" action={<a href={hrefTo("/tasks", { view: "workload" })} className="text-[12px] text-navy-800 hover:underline">Abrir Workload</a>}><TeamWidget tasks={tasks} /></Widget>;
      case "time": return <Widget key={id} title={WIDGETS[id]}><TimeWidget tasks={tasks} /></Widget>;
      case "activity": return <Widget key={id} title={WIDGETS[id]} className="xl:col-span-2"><ActivityWidget /></Widget>;
    }
  };

  return <>
    <PageHeader breadcrumb={<span>Workspace</span>} title={`${greeting}, ${user.displayName.split(" ")[0]}`} description="Resumo operacional, projetos, equipe e produtividade."
      actions={<>
        <div role="tablist" aria-label="Período dos indicadores" className="flex rounded-lg border border-line bg-white p-0.5">
          {PERIODS.map(([p, label]) => <button key={p} role="tab" aria-selected={period === p} onClick={() => setPeriod(p)} className={`rounded-md px-2.5 py-1 text-[12px] font-medium ${period === p ? "bg-navy-900 text-white" : "text-muted hover:text-ink"}`}>{label}</button>)}
        </div>
        <button className="chip-button" data-active={customizing} onClick={() => setCustomizing(c => !c)}><LayoutGrid size={14} /> Personalizar</button>
        {canCreateTask && <button className="btn-primary" onClick={() => openCreate()}><Plus size={16} /> Nova tarefa</button>}
      </>} />
    <div className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 md:px-8">
      {status === "error" ? <div className="card"><ErrorState message={error ?? ""} onRetry={() => void refresh()} /></div> : status === "loading" ? <>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px]" />)}</div>
        <div className="grid gap-4 xl:grid-cols-3"><Skeleton className="h-72 xl:col-span-2" /><Skeleton className="h-72" /></div>
      </> : <>
        <section aria-label="Resumo operacional" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Kpi label="Concluídas no período" value={stats.done} hint="Ver concluídas" icon={<CheckCircle2 size={18} />} tone="#16a34a" href={hrefTo("/tasks", { view: "list", statuses: "Done" })} />
          <Kpi label="Atrasadas" value={stats.overdue} hint="Ver atrasadas" icon={<AlertTriangle size={18} />} tone="#dc2626" href={hrefTo("/tasks", { view: "list", deadlines: "Overdue" })} />
          <Kpi label="Em andamento" value={stats.doing} hint="Ver em Doing" icon={<Zap size={18} />} tone="#b45309" href={hrefTo("/tasks", { view: "board", statuses: "Doing" })} />
          <Kpi label="Pendentes" value={stats.pending} hint="Ver pendentes" icon={<ListTodo size={18} />} tone="#20384a" href={hrefTo("/tasks", { view: "list", statuses: "Backlog,To plan,To do,Waiting,To Review" })} />
        </section>
        <p className="-mt-2 flex items-center gap-1.5 text-[11px] text-muted"><Clock3 size={12} /> O período afeta concluídas e pontualidade; atrasadas, em andamento e pendentes refletem a situação atual.</p>

        {customizing && <div className="card p-4 animate-fade">
          <div className="mb-2 flex items-center justify-between"><p className="text-[13px] font-semibold">Widgets do Dashboard</p>
            <button className="btn-ghost py-1 text-[12px]" onClick={() => setLayout(DEFAULT_WIDGETS)}><RotateCcw size={13} /> Restaurar padrão</button></div>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">{layout.map((w, i) => <div key={w.id} className="flex items-center gap-1 rounded-lg border border-line px-2 py-1.5">
            <button aria-label={w.visible ? "Ocultar" : "Exibir"} onClick={() => setLayout(layout.map(x => x.id === w.id ? { ...x, visible: !x.visible } : x))} className="rounded p-1 text-muted hover:text-ink">{w.visible ? <Eye size={14} /> : <EyeOff size={14} />}</button>
            <span className={`flex-1 truncate text-[12px] ${w.visible ? "" : "text-muted line-through"}`}>{WIDGETS[w.id]}</span>
            <button disabled={i === 0} onClick={() => move(i, -1)} aria-label="Mover para antes" className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"><ArrowUp size={13} /></button>
            <button disabled={i === layout.length - 1} onClick={() => move(i, 1)} aria-label="Mover para depois" className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"><ArrowDown size={13} /></button>
          </div>)}</div>
          <p className="mt-2 text-[11px] text-muted">O resumo operacional é fixo. A organização dos widgets é salva neste navegador.</p>
        </div>}

        {tasks.length === 0 ? <div className="card"><EmptyState icon={<Hourglass size={22} />} title="O workspace ainda não tem tarefas" description="Crie a primeira tarefa para começar a acompanhar a operação."
          action={canCreateTask && <button className="btn-primary" onClick={() => openCreate()}><Plus size={16} /> Criar tarefa</button>} /></div>
          : <div className="grid gap-4 xl:grid-cols-3">{layout.filter(w => w.visible).map(w => render(w.id))}</div>}
        <p className="flex items-center gap-1.5 pb-4 text-[11px] text-muted"><Timer size={12} /> Indicadores calculados a partir das tarefas visíveis para você.</p>
      </>}
    </div>
  </>;
}
