import { useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, Search, TrendingUp, Trophy, UserRound } from "lucide-react";
import type { TaskSummary } from "../../lib/api/contracts";
import { openGoal } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { expectedProgress, goalHealth, goalProgress, GOAL_KIND_LABEL, HEALTH_META, periodLabel, type Goal, type GoalHealth, type GoalOwner } from "../../utils/planning";
import { effectiveStatus, matchesSearch } from "../../utils/tasks";
import { Avatar, ProjectChip, StatusDot } from "../ui/atoms";

const HEALTH_ICON: Record<GoalHealth, typeof CheckCircle2> = {
  achieved: Trophy, "on-track": TrendingUp, "at-risk": AlertTriangle, "off-track": AlertTriangle, "not-started": CircleDashed
};

/** Saúde sempre com ícone + rótulo (nunca só cor). */
export function HealthBadge({ health, compact }: { health: GoalHealth; compact?: boolean }) {
  const meta = HEALTH_META[health];
  const Icon = HEALTH_ICON[health];
  return <span className={`inline-flex flex-none items-center gap-1 rounded-full font-semibold ${compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]"}`} style={{ background: meta.soft, color: meta.text }}>
    <Icon size={compact ? 11 : 12} />{meta.label}
  </span>;
}

export function OwnerLabel({ owner, size = 22 }: { owner: GoalOwner; size?: number }) {
  const { memberName } = useWorkspace();
  if (!owner) return <span className="text-[12px] text-muted">Sem responsável</span>;
  if (owner.kind === "role") return <span className="inline-flex max-w-full items-center gap-1.5 truncate text-[12px] text-ink"><span className="flex flex-none items-center justify-center rounded-full bg-navy-50 text-navy-800" style={{ width: size, height: size }}><UserRound size={size * 0.6} /></span><span className="truncate">{owner.role}</span></span>;
  const name = memberName(owner.memberId) ?? "Membro";
  return <span className="inline-flex max-w-full items-center gap-1.5 truncate text-[12px] text-ink"><Avatar id={owner.memberId} name={name} size={size} /><span className="truncate">{name}</span></span>;
}

export function useGoalStatus(goal: Goal) {
  const { tasks } = useWorkspace();
  const progress = goalProgress(goal, tasks);
  const expected = expectedProgress(goal.period);
  return { progress, expected, health: goalHealth(progress, expected, goal.period) };
}

/** Barra de progresso com marcador do ritmo esperado para hoje. */
export function GoalProgress({ progress, expected, health, large }: { progress: number; expected: number; health: GoalHealth; large?: boolean }) {
  return <div className="flex items-center gap-2.5">
    <div className={`relative flex-1 rounded-full bg-slate-200/80 ${large ? "h-2.5" : "h-1.5"}`} role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso ${Math.round(progress)}%, esperado ${Math.round(expected)}%`}>
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, progress)}%`, background: HEALTH_META[health].color }} />
      {health !== "achieved" && health !== "not-started" && <span title={`Esperado hoje: ${Math.round(expected)}%`} className={`absolute top-1/2 w-0.5 -translate-y-1/2 rounded bg-navy-950/70 ${large ? "h-4" : "h-3"}`} style={{ left: `calc(${Math.min(100, expected)}% - 1px)` }} />}
    </div>
    <span className={`w-10 text-right tabular-nums ${large ? "text-[15px] font-semibold text-navy-950" : "text-[12px] font-medium text-ink"}`}>{Math.round(progress)}%</span>
  </div>;
}

export function GoalRow({ goal, showKind, hideProject }: { goal: Goal; showKind?: boolean; hideProject?: boolean }) {
  const { projects } = useWorkspace();
  const { progress, expected, health } = useGoalStatus(goal);
  const project = goal.projectId ? projects.find(p => p.id === goal.projectId) : null;
  return <button onClick={() => openGoal(goal.id)} className="grid w-full items-center gap-x-4 gap-y-2 px-5 py-3.5 text-left transition hover:bg-[#fafbf9] md:grid-cols-[minmax(0,3fr)_minmax(0,1.3fr)_minmax(0,2fr)]">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <HealthBadge health={health} compact />
        <span className="min-w-0 truncate text-[14px] font-medium text-navy-950">{goal.title}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
        {showKind && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">{GOAL_KIND_LABEL[goal.kind]}</span>}
        {project && !hideProject && <ProjectChip id={project.id} name={project.name} />}
        <span>{periodLabel(goal.period)}</span>
        <span>· {goal.keyResults.length} resultado{goal.keyResults.length === 1 ? "" : "s"}-chave</span>
      </div>
    </div>
    <div className="min-w-0"><OwnerLabel owner={goal.owner} /></div>
    <GoalProgress progress={progress} expected={expected} health={health} />
  </button>;
}

/** Lista com busca para vincular tarefas a um resultado-chave. */
export function TaskLinker({ value, onChange, projectId }: { value: string[]; onChange(ids: string[]): void; projectId?: string | null }) {
  const { tasks } = useWorkspace();
  const [search, setSearch] = useState("");
  const [onlyProject, setOnlyProject] = useState(!!projectId);
  const pool = tasks.filter(t => (!onlyProject || !projectId || t.projects.some(p => p.id === projectId)) && matchesSearch(t, search));
  const sorted = [...pool].sort((a, b) => Number(value.includes(b.id)) - Number(value.includes(a.id)));
  const toggle = (t: TaskSummary) => onChange(value.includes(t.id) ? value.filter(id => id !== t.id) : [...value, t.id]);
  return <div className="rounded-xl border border-line bg-white">
    <div className="flex flex-wrap items-center gap-2 border-b border-line p-2">
      <div className="relative min-w-[160px] flex-1"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
        <input className="field-input py-1.5 pl-8 text-[13px]" placeholder="Buscar tarefas…" value={search} onChange={e => setSearch(e.target.value)} /></div>
      {projectId && <label className="flex items-center gap-1.5 text-[12px] text-muted"><input type="checkbox" className="h-3.5 w-3.5 rounded border-slate-300" checked={onlyProject} onChange={e => setOnlyProject(e.target.checked)} /> Só do projeto</label>}
      <span className="text-[12px] tabular-nums text-muted">{value.length} vinculada{value.length === 1 ? "" : "s"}</span>
    </div>
    <div className="max-h-56 divide-y divide-line/60 overflow-y-auto scroll-thin">
      {sorted.length === 0 ? <p className="px-3 py-4 text-center text-[12px] text-muted">Nenhuma tarefa encontrada.</p>
        : sorted.slice(0, 80).map(t => <label key={t.id} className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-canvas">
          <input type="checkbox" className="h-3.5 w-3.5 rounded border-slate-300 text-navy-800" checked={value.includes(t.id)} onChange={() => toggle(t)} />
          <StatusDot status={effectiveStatus(t)} size={8} />
          <span className={`min-w-0 flex-1 truncate ${effectiveStatus(t) === "Done" ? "text-muted line-through" : ""}`}>{t.title}</span>
        </label>)}
    </div>
  </div>;
}
