import { useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Goal as GoalIcon, Plus, TrendingUp, Trophy } from "lucide-react";
import { usePlanning } from "../app/planning";
import { useRoute } from "../app/router";
import { useAuth } from "../app/session";
import { useWorkspace } from "../app/workspace";
import { PageHeader } from "../components/layout/AppShell";
import { GoalFormModal } from "../components/planning/GoalFormModal";
import { GoalRow } from "../components/planning/goalParts";
import { EmptyState, PendingApiNotice, ProjectChip, Skeleton } from "../components/ui/atoms";
import { todayISO } from "../utils/dates";
import { expectedProgress, goalHealth, goalProgress, HEALTH_META, overlaps, quarterOf, quarterRange, type Goal, type GoalHealth, type GoalKind } from "../utils/planning";

type KindFilter = "all" | GoalKind | "mine";
const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "Todas" }, { id: "area", label: "Área" }, { id: "project", label: "Projetos" }, { id: "individual", label: "Pessoas e cargos" }, { id: "mine", label: "Minhas" }
];

/** Período selecionado na URL: ?period=2026-Q4 ou ?period=all */
function parsePeriod(value: string | null) {
  const cq = quarterOf(todayISO());
  if (value === "all") return { all: true as const, year: cq.year, quarter: cq.quarter };
  const m = /^(\d{4})-Q([1-4])$/.exec(value ?? "");
  return m ? { all: false as const, year: Number(m[1]), quarter: Number(m[2]) as 1 | 2 | 3 | 4 } : { all: false as const, ...cq };
}

function SummaryTile({ label, value, health }: { label: string; value: string | number; health?: GoalHealth }) {
  const meta = health ? HEALTH_META[health] : null;
  const Icon = health === "on-track" ? TrendingUp : health === "achieved" ? Trophy : health ? AlertTriangle : GoalIcon;
  return <div className="card px-4 py-3">
    <p className="flex items-center gap-1.5 text-[12px] text-muted"><Icon size={13} style={meta ? { color: meta.color } : undefined} />{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums text-navy-950">{value}</p>
  </div>;
}

function Section({ title, description, goals, showKind, onCreate }: { title: string; description: string; goals: Goal[]; showKind?: boolean; onCreate?(): void }) {
  return <section className="card overflow-hidden">
    <header className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
      <div className="min-w-0 flex-1"><h2 className="text-[14px] font-semibold text-navy-950">{title} <span className="font-normal tabular-nums text-muted">{goals.length}</span></h2><p className="text-[12px] text-muted">{description}</p></div>
      {onCreate && <button className="btn-ghost py-1 text-[12px]" onClick={onCreate}><Plus size={14} /> Adicionar</button>}
    </header>
    {goals.length ? <div className="divide-y divide-line/70">{goals.map(g => <GoalRow key={g.id} goal={g} showKind={showKind} />)}</div>
      : <p className="px-5 py-6 text-center text-[13px] text-muted">Nenhuma meta neste período.</p>}
  </section>;
}

export function GoalsPage() {
  const { status, tasks, projects } = useWorkspace();
  const { user } = useAuth();
  const { available, goals, canManage } = usePlanning();
  const { params, setParams } = useRoute();
  const period = parsePeriod(params.get("period"));
  const kind = (KIND_FILTERS.some(k => k.id === params.get("kind")) ? params.get("kind") : "all") as KindFilter;
  const [creating, setCreating] = useState<{ kind: GoalKind; projectId?: string } | null>(null);

  const setPeriod = (value: string) => setParams(p => { p.set("period", value); });
  const shiftQuarter = (delta: number) => {
    const idx = period.year * 4 + (period.quarter - 1) + delta;
    setPeriod(`${Math.floor(idx / 4)}-Q${(idx % 4) + 1}`);
  };

  const visible = useMemo(() => {
    const r = quarterRange(period.year, period.quarter);
    return goals.filter(g => (period.all || overlaps(g.period, r))
      && (kind === "all" || (kind === "mine" ? g.owner?.kind === "person" && g.owner.memberId === user.id : g.kind === kind)));
  }, [goals, period.all, period.year, period.quarter, kind, user.id]);

  const stats = useMemo(() => {
    const rows = visible.map(g => { const p = goalProgress(g, tasks); return { p, h: goalHealth(p, expectedProgress(g.period), g.period) }; });
    const count = (h: GoalHealth) => rows.filter(r => r.h === h).length;
    return { avg: rows.length ? Math.round(rows.reduce((s, r) => s + r.p, 0) / rows.length) : 0, onTrack: count("on-track"), atRisk: count("at-risk"), off: count("off-track"), achieved: count("achieved") };
  }, [visible, tasks]);

  const byKind = (k: GoalKind) => visible.filter(g => g.kind === k);
  const projectGroups = projects.map(p => ({ project: p, goals: byKind("project").filter(g => g.projectId === p.id) })).filter(x => x.goals.length);

  return <>
    <PageHeader breadcrumb={<span>Workspace</span>} title="Metas" description="Metas da área, de projetos e de pessoas ou cargos, medidas por resultados-chave."
      actions={canManage && <button className="btn-primary" onClick={() => setCreating({ kind: kind === "project" || kind === "individual" ? kind : "area" })}><Plus size={16} /> Nova meta</button>}>
      <div className="flex flex-wrap items-center gap-3 pb-3">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-white p-0.5">
          <button className="icon-button h-7 w-7 border-transparent" aria-label="Trimestre anterior" disabled={period.all} onClick={() => shiftQuarter(-1)}><ChevronLeft size={15} /></button>
          {([1, 2, 3, 4] as const).map(q => <button key={q} onClick={() => setPeriod(`${period.year}-Q${q}`)} aria-pressed={!period.all && period.quarter === q}
            className={`rounded-md px-2.5 py-1 text-[12px] font-medium ${!period.all && period.quarter === q ? "bg-navy-900 text-white" : "text-muted hover:text-ink"}`}>Q{q}</button>)}
          <span className="px-1.5 text-[12px] font-semibold tabular-nums text-ink">{period.year}</span>
          <button className="icon-button h-7 w-7 border-transparent" aria-label="Próximo trimestre" disabled={period.all} onClick={() => shiftQuarter(1)}><ChevronRight size={15} /></button>
        </div>
        <button className="chip-button" data-active={period.all} aria-pressed={period.all} onClick={() => setPeriod(period.all ? `${period.year}-Q${period.quarter}` : "all")}>Todos os períodos</button>
        <div className="h-5 w-px bg-line" />
        <div className="flex flex-wrap gap-1.5">{KIND_FILTERS.map(k => <button key={k.id} className="chip-button" data-active={kind === k.id} aria-pressed={kind === k.id} onClick={() => setParams(p => { p.set("kind", k.id); })}>{k.label}</button>)}</div>
      </div>
    </PageHeader>

    <div className="mx-auto max-w-[1300px] space-y-4 px-4 py-6 md:px-8">
      {!available ? <div className="card p-6"><PendingApiNotice feature="Metas">Ainda não há endpoints para metas e resultados-chave. A proposta de contrato está em docs/SPRINTS_E_METAS.md; nada é salvo enquanto isso.</PendingApiNotice></div>
        : status === "loading" ? <Skeleton className="h-64" />
        : <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <SummaryTile label="Progresso médio" value={`${stats.avg}%`} />
            <SummaryTile label={HEALTH_META["on-track"].label} value={stats.onTrack} health="on-track" />
            <SummaryTile label={HEALTH_META["at-risk"].label} value={stats.atRisk} health="at-risk" />
            <SummaryTile label={HEALTH_META["off-track"].label} value={stats.off} health="off-track" />
            <SummaryTile label={HEALTH_META.achieved.label} value={stats.achieved} health="achieved" />
          </div>

          {visible.length === 0 ? <div className="card"><EmptyState icon={<GoalIcon size={22} />} title="Nenhuma meta neste filtro"
            description={canManage ? "Crie metas para a área, para projetos ou para pessoas e cargos." : "Metas são criadas por administradores e gestores."}
            action={canManage && <button className="btn-primary" onClick={() => setCreating({ kind: "area" })}><Plus size={15} /> Nova meta</button>} /></div>
          : kind === "all" ? <>
            <Section title="Metas da área" description="Gerais, não dependem de um único projeto." goals={byKind("area")} onCreate={canManage ? () => setCreating({ kind: "area" }) : undefined} />
            <section className="card overflow-hidden">
              <header className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
                <div className="min-w-0 flex-1"><h2 className="text-[14px] font-semibold text-navy-950">Metas de projetos <span className="font-normal tabular-nums text-muted">{byKind("project").length}</span></h2><p className="text-[12px] text-muted">Agrupadas por projeto.</p></div>
                {canManage && <button className="btn-ghost py-1 text-[12px]" onClick={() => setCreating({ kind: "project" })}><Plus size={14} /> Adicionar</button>}
              </header>
              {projectGroups.length ? projectGroups.map(({ project, goals: list }) => <div key={project.id} className="border-b border-line/70 last:border-0">
                <div className="bg-[#fbfbf8] px-5 py-2"><ProjectChip id={project.id} name={project.name} /></div>
                <div className="divide-y divide-line/70">{list.map(g => <GoalRow key={g.id} goal={g} hideProject />)}</div>
              </div>) : <p className="px-5 py-6 text-center text-[13px] text-muted">Nenhuma meta de projeto neste período.</p>}
            </section>
            <Section title="Metas de pessoas e cargos" description="Designadas a uma pessoa ou a um cargo." goals={byKind("individual")} onCreate={canManage ? () => setCreating({ kind: "individual" }) : undefined} />
          </> : <Section title={KIND_FILTERS.find(k => k.id === kind)!.label} description={kind === "mine" ? "Metas em que você é a pessoa responsável." : "Filtradas pelo tipo selecionado."} goals={visible} showKind />}
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
            <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-0.5 rounded bg-navy-950/70" /> Ritmo esperado para hoje</span>
            <span>No ritmo: até 10 p.p. abaixo do esperado · Em risco: até 25 p.p. · Atrasada: mais que isso.</span>
          </p>
        </>}
    </div>
    {creating && <GoalFormModal defaults={{ kind: creating.kind, projectId: creating.projectId ?? null }} onClose={() => setCreating(null)} />}
  </>;
}
