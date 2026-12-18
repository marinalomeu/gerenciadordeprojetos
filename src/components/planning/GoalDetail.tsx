import { useState } from "react";
import { CalendarRange, FolderKanban, Hash, Link2, ListChecks, Pencil, Trash2, UserRound, X } from "lucide-react";
import { usePlanning } from "../../app/planning";
import { closeGoal, openTaskFromGoal, useRoute } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { formatRelativeTime, formatShort } from "../../utils/dates";
import { formatKrValue, parseDecimal, GOAL_KIND_LABEL, keyResultProgress, periodLabel, periodRange, type Goal, type KeyResult } from "../../utils/planning";
import { effectiveStatus } from "../../utils/tasks";
import { Avatar, EmptyState, ProgressBar, ProjectChip, StatusDot } from "../ui/atoms";
import { ConfirmDialog, Modal } from "../ui/Modal";
import { GoalFormModal } from "./GoalFormModal";
import { GoalProgress, HealthBadge, OwnerLabel, TaskLinker, useGoalStatus } from "./goalParts";
import { RichText } from "../ui/SmartText";

function CheckInForm({ goal, kr, onDone }: { goal: Goal; kr: KeyResult; onDone(): void }) {
  const { checkIn } = usePlanning();
  const [value, setValue] = useState(String(kr.current));
  const [note, setNote] = useState("");
  const parsed = parseDecimal(value);
  const valid = value.trim() !== "" && !Number.isNaN(parsed);
  return <form className="mt-3 grid gap-2 rounded-lg bg-canvas p-3 sm:grid-cols-[120px_minmax(0,1fr)_auto]" onSubmit={e => { e.preventDefault(); if (!valid) return; checkIn(goal.id, kr.id, parsed, note.trim() || null); onDone(); }}>
    <label className="block"><span className="text-[11px] text-muted">Novo valor{kr.unit ? ` (${kr.unit})` : ""}</span><input autoFocus inputMode="decimal" className="field-input mt-0.5 py-1.5" value={value} onChange={e => setValue(e.target.value)} /></label>
    <label className="block"><span className="text-[11px] text-muted">Comentário (opcional)</span><input className="field-input mt-0.5 py-1.5" value={note} onChange={e => setNote(e.target.value)} placeholder="O que mudou desde a última atualização?" /></label>
    <div className="flex items-end gap-1.5"><button type="button" className="btn-ghost py-1.5" onClick={onDone}>Cancelar</button><button className="btn-primary py-1.5" disabled={!valid}>Salvar</button></div>
  </form>;
}

function KeyResultCard({ goal, kr, index }: { goal: Goal; kr: KeyResult; index: number }) {
  const { tasks } = useWorkspace();
  const { canCheckIn, canManage, linkTasks } = usePlanning();
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const progress = keyResultProgress(kr, tasks);
  const linked = tasks.filter(t => kr.taskIds.includes(t.id));
  const done = linked.filter(t => effectiveStatus(t) === "Done").length;
  return <div className="rounded-xl border border-line p-4">
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-navy-50 text-[11px] font-semibold text-navy-800">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-ink">{kr.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-[12px] text-muted">{kr.type === "number" ? <><Hash size={12} /> {formatKrValue(kr.current, kr.unit)} de {formatKrValue(kr.target, kr.unit)}{kr.target < kr.start ? ` · reduzir a partir de ${formatKrValue(kr.start, kr.unit)}` : ""}</> : <><ListChecks size={12} /> {done} de {linked.length} tarefas concluídas</>}</p>
        <div className="mt-2.5"><ProgressBar value={progress} color="#20384a" label={`Progresso de ${kr.title}`} /></div>
        {kr.type === "number" && canCheckIn(goal) && !editing && <button className="btn-secondary mt-3 py-1.5 text-[12px]" onClick={() => setEditing(true)}>Atualizar progresso</button>}
        {kr.type === "number" && editing && <CheckInForm goal={goal} kr={kr} onDone={() => setEditing(false)} />}
        {kr.type === "tasks" && <div className="mt-3">
          {linked.length > 0 && <ul className="divide-y divide-line/70 rounded-lg border border-line">
            {linked.map(t => <li key={t.id}><button className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-canvas" onClick={() => openTaskFromGoal(t.id)}>
              <StatusDot status={effectiveStatus(t)} size={8} /><span className={`min-w-0 flex-1 truncate ${effectiveStatus(t) === "Done" ? "text-muted line-through" : ""}`}>{t.title}</span><span className="text-[11px] text-muted">{effectiveStatus(t)}</span>
            </button></li>)}
          </ul>}
          {canManage && (linking ? <div className="mt-2"><TaskLinker value={kr.taskIds} onChange={ids => linkTasks(goal.id, kr.id, ids)} projectId={goal.projectId} /><button className="btn-ghost mt-1.5 py-1 text-[12px]" onClick={() => setLinking(false)}>Concluir</button></div>
            : <button className="btn-secondary mt-2 py-1.5 text-[12px]" onClick={() => setLinking(true)}><Link2 size={13} /> {linked.length ? "Editar tarefas vinculadas" : "Vincular tarefas"}</button>)}
        </div>}
      </div>
    </div>
  </div>;
}

function GoalDetailBody({ goal }: { goal: Goal }) {
  const { projects, memberName } = useWorkspace();
  const { canManage, deleteGoal } = usePlanning();
  const { progress, expected, health } = useGoalStatus(goal);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const project = goal.projectId ? projects.find(p => p.id === goal.projectId) : null;
  const { start, end } = periodRange(goal.period);
  const history = [...goal.checkIns].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const krTitle = (id: string) => goal.keyResults.find(k => k.id === id);

  return <div className="flex h-full flex-col">
    <div className="flex items-center gap-2 border-b border-line px-5 py-2.5">
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">Meta · {GOAL_KIND_LABEL[goal.kind]}</span>
      <div className="ml-auto flex items-center gap-1">
        {canManage && <button className="icon-button h-8 w-8 border-transparent" aria-label="Editar meta" title="Editar meta" onClick={() => setEditing(true)}><Pencil size={15} /></button>}
        {canManage && <button className="icon-button h-8 w-8 border-transparent hover:text-rose-600" aria-label="Excluir meta" title="Excluir meta" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /></button>}
        <button className="icon-button h-8 w-8 border-transparent" aria-label="Fechar" onClick={closeGoal}><X size={17} /></button>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto scroll-thin px-5 py-5 sm:px-7">
      <div className="flex flex-wrap items-center gap-2"><HealthBadge health={health} /></div>
      <h2 className="mt-2 text-xl font-semibold leading-tight text-navy-950">{goal.title}</h2>
      {goal.description && <RichText text={goal.description} className="mt-2 text-[14px] leading-6 text-ink" />}

      <dl className="mt-5 grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
        <div className="flex items-center gap-3"><dt className="flex w-28 flex-none items-center gap-1.5 text-muted"><UserRound size={14} /> Responsável</dt><dd className="min-w-0"><OwnerLabel owner={goal.owner} /></dd></div>
        <div className="flex items-center gap-3"><dt className="flex w-28 flex-none items-center gap-1.5 text-muted"><CalendarRange size={14} /> Período</dt><dd>{periodLabel(goal.period)}{goal.period.kind === "quarter" && <span className="text-muted"> · {formatShort(start)} – {formatShort(end)}</span>}</dd></div>
        {project && <div className="flex items-center gap-3"><dt className="flex w-28 flex-none items-center gap-1.5 text-muted"><FolderKanban size={14} /> Projeto</dt><dd><ProjectChip id={project.id} name={project.name} /></dd></div>}
      </dl>

      <section className="mt-6 rounded-xl bg-canvas p-4">
        <div className="flex items-end justify-between gap-3"><h3 className="section-title">Progresso</h3><p className="text-[12px] text-muted">Esperado hoje: <strong className="font-semibold text-ink tabular-nums">{Math.round(expected)}%</strong></p></div>
        <div className="mt-2"><GoalProgress progress={progress} expected={expected} health={health} large /></div>
        <p className="mt-2 text-[12px] leading-5 text-muted">Média dos resultados-chave. O traço vertical marca onde a meta deveria estar hoje se o avanço fosse constante ao longo do período.</p>
      </section>

      <section className="mt-6">
        <h3 className="section-title mb-3">Resultados-chave</h3>
        <div className="space-y-3">{goal.keyResults.map((kr, i) => <KeyResultCard key={kr.id} goal={goal} kr={kr} index={i} />)}</div>
      </section>

      <section className="mt-6 pb-4">
        <h3 className="section-title mb-3">Atualizações</h3>
        {history.length === 0 ? <EmptyState compact title="Nenhuma atualização ainda" description="Registre o valor atual dos resultados-chave numéricos para acompanhar a evolução." />
          : <ol className="space-y-3">{history.map(c => { const kr = krTitle(c.keyResultId); const name = memberName(c.authorId) ?? "Membro"; return <li key={c.id} className="flex gap-3">
            <Avatar id={c.authorId} name={name} size={26} />
            <div className="min-w-0 flex-1 text-[13px]">
              <p><strong className="font-medium">{name}</strong> <span className="text-muted">atualizou</span> {kr?.title ?? "um resultado-chave"} <span className="text-muted">para</span> <strong className="font-semibold tabular-nums">{formatKrValue(c.value, kr?.unit ?? null)}</strong></p>
              {c.note && <p className="mt-0.5 text-muted">“{c.note}”</p>}
              <p className="mt-0.5 text-[11px] text-muted">{formatRelativeTime(c.createdAt)}</p>
            </div>
          </li>; })}</ol>}
      </section>
    </div>
    {editing && <GoalFormModal goal={goal} onClose={() => setEditing(false)} />}
    <ConfirmDialog open={confirmDelete} danger title="Excluir meta?" confirmLabel="Excluir meta"
      message={<>“{goal.title}” e o histórico de atualizações serão removidos. As tarefas vinculadas não são afetadas.</>}
      onCancel={() => setConfirmDelete(false)} onConfirm={() => { setConfirmDelete(false); closeGoal(); deleteGoal(goal.id); }} />
  </div>;
}

/** Painel lateral de meta controlado por ?goal= (mesmo padrão do detalhe de tarefa). */
export function GoalDetailHost() {
  const { params } = useRoute();
  const { goals, available } = usePlanning();
  const goalId = params.get("goal");
  const goal = goals.find(g => g.id === goalId);
  if (!goalId || !available) return null;
  return <Modal open onClose={closeGoal} title={goal?.title ?? "Meta"} variant="drawer" hideHeader>
    {goal ? <GoalDetailBody key={goal.id} goal={goal} /> : <div className="flex h-full flex-col">
      <div className="flex justify-end border-b border-line px-4 py-2.5"><button className="icon-button h-8 w-8 border-transparent" aria-label="Fechar" onClick={closeGoal}><X size={17} /></button></div>
      <EmptyState title="Meta não encontrada" description="Ela pode ter sido excluída ou o link está incorreto." />
    </div>}
  </Modal>;
}
