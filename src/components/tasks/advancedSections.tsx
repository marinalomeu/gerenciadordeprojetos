import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDot, Link2, Plus, Repeat, Search, Settings2, SlidersHorizontal, X } from "lucide-react";
import type { RecurrenceFrequency, TaskCustomFieldValue, TaskDependency, TaskRecurrence, TaskSummary } from "../../lib/api/contracts";
import { ApiError } from "../../lib/api/client";
import { hrefTo, openTask } from "../../app/router";
import { useAuth } from "../../app/session";
import { errorMessage, useWorkspace } from "../../app/workspace";
import { addDays, formatShort, normalizeDate, todayISO } from "../../utils/dates";
import { formatFieldValue, toApiValue, toDraft, validateDraft, type DraftValue } from "../../utils/customFields";
import { describeRecurrence, describeRule, nextOccurrence, previewOccurrences, WEEKDAY_SHORT } from "../../utils/recurrence";
import { effectiveStatus, matchesSearch } from "../../utils/tasks";
import { StatusBadge, StatusDot } from "../ui/atoms";
import { IconTile, RELATION_COLORS } from "./relations";
import { ConfirmDialog, Modal } from "../ui/Modal";
import { Popover } from "../ui/Popover";
import { useToast } from "../ui/Toast";
import { Section } from "./detailSections";
import { SmartTextarea } from "../ui/SmartText";

type Load<T> = { state: "loading" } | { state: "ready"; data: T } | { state: "error"; message: string };

/** Carrega um recurso da tarefa com estado de carregamento/erro e recarga manual. */
function useTaskResource<T>(fetcher: () => Promise<T | null | undefined>, deps: unknown[]) {
  const [load, setLoad] = useState<Load<T>>({ state: "loading" });
  const run = useCallback(async () => {
    try {
      const data = await fetcher();
      if (data == null) throw new Error("Resposta inesperada do servidor.");
      setLoad({ state: "ready", data });
    } catch (err) {
      setLoad({ state: "error", message: errorMessage(err, "Não foi possível carregar.") });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { setLoad({ state: "loading" }); void run(); }, [run]);
  return { load, reload: run };
}

function InlineError({ message, onRetry }: { message: string; onRetry(): void }) {
  return <div className="flex flex-wrap items-center gap-3 rounded-lg bg-rose-50 px-3 py-2.5 text-[12px] text-rose-800">
    <AlertTriangle size={14} /> <span className="flex-1">{message}</span>
    <button className="btn-secondary py-1 text-[12px]" onClick={onRetry}>Tentar novamente</button>
  </div>;
}

const Loading = () => <div className="h-14 animate-pulse rounded-lg bg-slate-100" />;

// =====================================================================
// Dependências — GET/PUT /api/tasks/:id/dependencies (soft-blocking)
// =====================================================================

export function DependenciesSection({ task, canEdit }: { task: TaskSummary; canEdit: boolean }) {
  const { source, tasks, handleError, refresh } = useWorkspace();
  const { load, reload } = useTaskResource(async () => (await source.listTaskDependencies(task.id))?.dependencies, [source, task.id]);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const deps = load.state === "ready" ? load.data : [];
  const open = deps.filter(d => !d.is_satisfied);

  const save = async (ids: string[]) => {
    setBusy(true);
    try { await source.setTaskDependencies(task.id, ids); await reload(); void refresh({ details: false }); }
    catch (err) { handleError(err, "Não foi possível alterar as dependências."); }
    finally { setBusy(false); }
  };
  const candidates = tasks.filter(t => t.id !== task.id && !deps.some(d => d.id === t.id) && matchesSearch(t, search)).slice(0, 40);

  const depColor = open.length ? RELATION_COLORS.dependency : RELATION_COLORS.linked;
  return <Section color={RELATION_COLORS.dependency} icon={<Link2 size={14} />} title="Dependências" meta={load.state === "ready" && deps.length ? `${deps.length - open.length}/${deps.length}` : undefined}
    action={canEdit && load.state === "ready" && <button ref={anchor} className="btn-ghost py-1 text-[12px]" disabled={busy} onClick={() => setPicking(true)}><Plus size={14} /> Dependência</button>}>
    {load.state === "loading" ? <Loading /> : load.state === "error" ? <InlineError message={load.message} onRetry={() => void reload()} /> : <>
      {deps.length > 0 && <div className="mb-3 flex items-center gap-2.5 rounded-xl px-3 py-2" style={{ background: `${depColor}12`, boxShadow: `inset 0 0 0 1px ${depColor}2a` }}>
        <IconTile color={depColor} size={24}>{open.length ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}</IconTile>
        <p className="text-[12px] font-medium" style={{ color: open.length ? "#9a4f12" : "#1f6e55" }}>{open.length
          ? `Bloqueada por ${open.length === 1 ? "1 tarefa em aberto" : `${open.length} tarefas em aberto`}. O status ainda pode ser alterado normalmente.`
          : "Liberada: todas as tarefas de que ela depende já foram concluídas."}</p>
      </div>}
      {deps.length === 0 ? <p className="text-[13px] text-muted">Esta tarefa não depende de outras.{canEdit ? " Adicione tarefas que precisam terminar antes desta, inclusive outras subtarefas." : ""}</p>
        : <ul className="space-y-1.5">
          {deps.map((d: TaskDependency) => <li key={d.id} className="group flex items-center gap-2.5 rounded-xl border border-line/80 bg-white px-2.5 py-2 transition hover:border-slate-300"
            style={{ boxShadow: `inset 3px 0 0 ${d.is_satisfied ? RELATION_COLORS.linked : RELATION_COLORS.dependency}` }}>
            {d.is_satisfied ? <CheckCircle2 size={16} className="ml-0.5 flex-none" style={{ color: RELATION_COLORS.linked }} aria-label="Concluída" /> : <CircleDot size={16} className="ml-0.5 flex-none" style={{ color: RELATION_COLORS.dependency }} aria-label="Em aberto" />}
            <button className={`min-w-0 flex-1 truncate text-left text-[13px] font-medium hover:underline ${d.is_satisfied ? "text-muted" : "text-ink"}`} onClick={() => openTask(d.id)}>{d.title}</button>
            <span className="hidden sm:inline-flex"><StatusBadge status={d.status} compact /></span>
            {normalizeDate(d.due_date) && <span className="hidden text-[11px] tabular-nums text-muted md:inline">{formatShort(normalizeDate(d.due_date)!)}</span>}
            {canEdit && <button className="rounded p-1 text-muted opacity-0 transition hover:bg-slate-100 hover:text-ink group-hover:opacity-100 focus:opacity-100" aria-label={`Remover dependência ${d.title}`} disabled={busy} onClick={() => void save(deps.filter(x => x.id !== d.id).map(x => x.id))}><X size={14} /></button>}
          </li>)}
        </ul>}
    </>}
    <Popover anchor={anchor} open={picking} onClose={() => { setPicking(false); setSearch(""); }} width={340} align="end">
      <div className="p-1">
        <div className="relative"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input autoFocus className="field-input py-1.5 pl-8 text-[13px]" placeholder="Buscar tarefa predecessora…" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <div className="mt-1 max-h-64 overflow-y-auto scroll-thin">
          {candidates.length === 0 ? <p className="px-2 py-3 text-center text-[12px] text-muted">Nenhuma tarefa encontrada.</p>
            : candidates.map(t => <button key={t.id} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-canvas"
              onClick={() => { setPicking(false); setSearch(""); void save([...deps.map(d => d.id), t.id]); }}>
              <StatusDot status={effectiveStatus(t)} size={8} /><span className="min-w-0 flex-1 truncate">{t.title}</span>
            </button>)}
        </div>
        <p className="border-t border-line px-2 pt-1.5 text-[11px] text-muted">O servidor recusa ciclos (A depende de B que depende de A).</p>
      </div>
    </Popover>
  </Section>;
}

// =====================================================================
// Recorrência — GET/PUT/DELETE /api/tasks/:id/recurrence
// =====================================================================

const FREQUENCIES: { id: RecurrenceFrequency; label: string; unit: [string, string] }[] = [
  { id: "daily", label: "Diária", unit: ["dia", "dias"] },
  { id: "weekly", label: "Semanal", unit: ["semana", "semanas"] },
  { id: "monthly", label: "Mensal", unit: ["mês", "meses"] },
  { id: "custom", label: "A cada N dias", unit: ["dia", "dias"] }
];

function RuleForm({ base, initial, busy, onSubmit, onCancel, submitLabel }: {
  base: string; initial?: TaskRecurrence | null; busy: boolean; submitLabel: string; onCancel(): void;
  onSubmit(input: { frequency: RecurrenceFrequency; intervalCount: number; weekdays: number[] | null; endsAt: string | null; nextOccurrence: string }): void;
}) {
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(initial?.frequency ?? "weekly");
  const [interval, setIntervalCount] = useState(String(initial?.interval_count ?? 1));
  const [weekdays, setWeekdays] = useState<number[]>(initial?.weekdays ?? [new Date(`${base}T00:00:00`).getDay()]);
  const [endsAt, setEndsAt] = useState(initial?.ends_at ?? "");
  const [hasEnd, setHasEnd] = useState(!!initial?.ends_at);
  const n = Math.min(365, Math.max(1, Math.floor(Number(interval) || 1)));
  const suggested = nextOccurrence(base, frequency, n, frequency === "weekly" && weekdays.length ? weekdays : null);
  const [next, setNext] = useState<string | null>(initial?.next_occurrence ?? null);
  const nextValue = next ?? suggested;
  const unit = FREQUENCIES.find(f => f.id === frequency)!.unit;
  const errors = [
    !(Number(interval) >= 1 && Number(interval) <= 365 && Number.isInteger(Number(interval))) && "O intervalo deve ser um número inteiro entre 1 e 365.",
    nextValue <= base && `A próxima ocorrência precisa ser depois de ${formatShort(base)}.`,
    hasEnd && !endsAt && "Informe a data de encerramento.",
    hasEnd && endsAt && nextValue > endsAt && "A próxima ocorrência não pode passar da data de encerramento."
  ].filter(Boolean) as string[];
  const preview = previewOccurrences(nextValue, frequency, n, frequency === "weekly" && weekdays.length ? weekdays : null, hasEnd ? endsAt || null : null, 4);

  return <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (errors.length) return; onSubmit({ frequency, intervalCount: n, weekdays: frequency === "weekly" && weekdays.length ? [...weekdays].sort() : null, endsAt: hasEnd ? endsAt : null, nextOccurrence: nextValue }); }}>
    <div>
      <span className="field-label">Frequência</span>
      <div className="mt-1.5 inline-flex flex-wrap rounded-lg bg-canvas p-0.5" role="radiogroup" aria-label="Frequência">
        {FREQUENCIES.map(f => <button key={f.id} type="button" role="radio" aria-checked={frequency === f.id} onClick={() => { setFrequency(f.id); setNext(null); }}
          className={`rounded-md px-3 py-1.5 text-[13px] font-medium ${frequency === f.id ? "bg-white text-navy-950 shadow-soft" : "text-muted hover:text-ink"}`}>{f.label}</button>)}
      </div>
    </div>
    <label className="flex flex-wrap items-center gap-2 text-[13px]">
      <span className="field-label m-0">Repetir a cada</span>
      <input type="number" min={1} max={365} className="field-input w-20 py-1.5" value={interval} onChange={e => { setIntervalCount(e.target.value); setNext(null); }} />
      <span>{n === 1 ? unit[0] : unit[1]}</span>
    </label>
    {frequency === "weekly" && <div>
      <span className="field-label">Dias da semana</span>
      <div className="mt-1.5 flex flex-wrap gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} type="button" aria-pressed={weekdays.includes(d)}
        onClick={() => { setWeekdays(w => w.includes(d) ? w.filter(x => x !== d) : [...w, d]); setNext(null); }}
        className={`h-9 w-11 rounded-lg border text-[12px] font-medium ${weekdays.includes(d) ? "border-navy-800 bg-navy-900 text-white" : "border-line bg-white text-ink hover:bg-canvas"}`}>{WEEKDAY_SHORT[d]}</button>)}</div>
      {!weekdays.length && <p className="mt-1 text-[12px] text-muted">Sem dias marcados, repete no mesmo dia da semana.</p>}
    </div>}
    {frequency === "monthly" && <p className="text-[12px] text-muted">Repete no mesmo dia do mês; em meses mais curtos, usa o último dia.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block"><span className="field-label">Próxima ocorrência</span>
        <input type="date" className="field-input mt-1" value={nextValue} min={addDays(base, 1)} onChange={e => setNext(e.target.value || null)} /></label>
      <div><span className="field-label">Encerramento</span>
        <div className="mt-1 flex items-center gap-2">
          <select className="field-input w-auto" value={hasEnd ? "date" : "never"} onChange={e => setHasEnd(e.target.value === "date")} aria-label="Tipo de encerramento">
            <option value="never">Nunca</option><option value="date">Em uma data</option>
          </select>
          {hasEnd && <input type="date" className="field-input" value={endsAt} min={nextValue} onChange={e => setEndsAt(e.target.value)} aria-label="Data de encerramento" />}
        </div>
      </div>
    </div>
    <div className="rounded-xl bg-canvas px-3.5 py-3 text-[13px]">
      <p className="font-medium text-ink">{describeRule(frequency, n, frequency === "weekly" && weekdays.length ? weekdays : null, hasEnd ? endsAt || null : null)}</p>
      <p className="mt-1 text-muted">Próximas datas: {preview.length ? preview.map(d => formatShort(d)).join(" · ") : "—"}</p>
    </div>
    {errors.length > 0 && <ul className="space-y-0.5 text-[12px] text-rose-700">{errors.map(e => <li key={e}>{e}</li>)}</ul>}
    <div className="flex justify-end gap-2 border-t border-line pt-4">
      <button type="button" className="btn-ghost" onClick={onCancel}>Voltar</button>
      <button className="btn-primary" disabled={busy || errors.length > 0}>{busy ? "Salvando…" : submitLabel}</button>
    </div>
  </form>;
}

function RecurrenceModal({ task, recurrence, onClose, onChanged }: { task: TaskSummary; recurrence: TaskRecurrence | null; onClose(): void; onChanged(): void }) {
  const { source, handleError } = useWorkspace();
  const { notify } = useToast();
  const active = recurrence?.is_active ? recurrence : null;
  const [mode, setMode] = useState<"view" | "rule" | "next">(active ? "view" : "rule");
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const base = recurrence?.occurrence_date ? normalizeDate(recurrence.occurrence_date)! : normalizeDate(task.due_date) ?? todayISO();
  const [nextOnly, setNextOnly] = useState(active?.next_occurrence ?? addDays(base, 1));

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try { await action(); notify("success", message); onChanged(); onClose(); }
    catch (err) { handleError(err, "Não foi possível salvar a recorrência."); }
    finally { setBusy(false); }
  };
  const nextError = !nextOnly ? "Informe a data." : nextOnly <= base ? `Precisa ser depois de ${formatShort(base)}.` : active?.ends_at && nextOnly > active.ends_at ? "Ultrapassa o encerramento da série." : null;

  return <Modal open onClose={onClose} title="Recorrência" description={active ? `Ocorrência nº ${active.sequence} desta série, de ${formatShort(base)}.` : "Ao concluir esta tarefa, a próxima ocorrência é criada automaticamente."}>
    <div className="px-5 py-5 sm:px-6">
      {mode === "view" && active && <div className="space-y-4">
        <div className="rounded-xl border border-line p-4">
          <p className="flex items-center gap-2 text-[14px] font-medium text-navy-950"><Repeat size={15} /> {describeRecurrence(active)}</p>
          <p className="mt-1 text-[13px] text-muted">Próxima ocorrência: <strong className="font-medium text-ink">{active.next_occurrence ? formatShort(normalizeDate(active.next_occurrence)!) : "nenhuma (série encerrada)"}</strong></p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button className="rounded-xl border border-line p-3 text-left hover:border-slate-300 hover:bg-canvas" onClick={() => setMode("next")}>
            <p className="text-[13px] font-medium">Alterar só a próxima ocorrência</p><p className="mt-0.5 text-[12px] text-muted">Muda a data da próxima tarefa; a regra continua igual.</p></button>
          <button className="rounded-xl border border-line p-3 text-left hover:border-slate-300 hover:bg-canvas" onClick={() => setMode("rule")}>
            <p className="text-[13px] font-medium">Alterar a programação futura</p><p className="mt-0.5 text-[12px] text-muted">Frequência, intervalo, dias e encerramento das próximas ocorrências.</p></button>
        </div>
        <p className="text-[12px] text-muted">Estas opções mudam apenas as datas da série. O conteúdo das próximas tarefas é copiado desta ocorrência quando ela for concluída.</p>
        <div className="flex justify-between gap-2 border-t border-line pt-4">
          <button className="btn-ghost text-rose-700 hover:bg-rose-50" onClick={() => setConfirmCancel(true)}>Cancelar recorrência</button>
          <button className="btn-secondary" onClick={onClose}>Fechar</button>
        </div>
      </div>}
      {mode === "next" && active && <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!nextError) void run(() => source.setTaskRecurrence(task.id, { scope: "next", nextOccurrence: nextOnly }), "Próxima ocorrência atualizada."); }}>
        <label className="block"><span className="field-label">Nova data da próxima ocorrência</span>
          <input type="date" className="field-input mt-1" value={nextOnly} min={addDays(base, 1)} max={active.ends_at ?? undefined} onChange={e => setNextOnly(e.target.value)} autoFocus /></label>
        {nextError && <p className="text-[12px] text-rose-700">{nextError}</p>}
        <p className="text-[12px] text-muted">As ocorrências seguintes voltam a seguir a regra ({describeRecurrence(active).toLowerCase()}).</p>
        <div className="flex justify-end gap-2 border-t border-line pt-4"><button type="button" className="btn-ghost" onClick={() => setMode("view")}>Voltar</button><button className="btn-primary" disabled={busy || !!nextError}>{busy ? "Salvando…" : "Salvar data"}</button></div>
      </form>}
      {mode === "rule" && <RuleForm base={base} initial={active} busy={busy} submitLabel={active ? "Salvar programação" : "Tornar recorrente"}
        onCancel={() => active ? setMode("view") : onClose()}
        onSubmit={input => void run(() => source.setTaskRecurrence(task.id, { scope: "all_future", ...input }), active ? "Programação da série atualizada." : "Tarefa agora é recorrente.")} />}
    </div>
    <ConfirmDialog open={confirmCancel} danger busy={busy} title="Cancelar recorrência?" confirmLabel="Cancelar série"
      message={<>Nenhuma nova ocorrência será criada. Esta tarefa e as ocorrências já criadas continuam existindo.</>}
      onCancel={() => setConfirmCancel(false)} onConfirm={() => { setConfirmCancel(false); void run(() => source.cancelTaskRecurrence(task.id), "Recorrência cancelada."); }} />
  </Modal>;
}

/** Campo "Recorrência" do detalhe da tarefa. */
export function RecurrenceField({ task, canEdit }: { task: TaskSummary; canEdit: boolean }) {
  const { source } = useWorkspace();
  const { load, reload } = useTaskResource(async () => { const r = await source.getTaskRecurrence(task.id); return r ? { value: r.recurrence } : null; }, [source, task.id, task.status]);
  const [open, setOpen] = useState(false);
  if (load.state === "loading") return <span className="px-1.5 text-[12px] text-muted">Carregando…</span>;
  if (load.state === "error") return <button className="px-1.5 text-[12px] text-rose-700 hover:underline" title={load.message} onClick={() => void reload()}>Indisponível · tentar de novo</button>;
  const r = load.data.value;
  const active = r?.is_active ? r : null;
  const label = active ? describeRecurrence(active) : r ? "Série cancelada" : "Não se repete";
  return <>
    <button disabled={!canEdit && !active} onClick={() => setOpen(true)} className="inline-flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[13px] hover:bg-slate-100 disabled:hover:bg-transparent">
      {active && <Repeat size={13} className="flex-none text-navy-700" />}
      <span className={`truncate ${active ? "text-ink" : "text-muted"}`}>{label}</span>
      {active?.next_occurrence && <span className="flex-none text-[11px] text-muted">· próxima {formatShort(normalizeDate(active.next_occurrence)!)}</span>}
    </button>
    {open && (canEdit ? <RecurrenceModal task={task} recurrence={r} onClose={() => setOpen(false)} onChanged={() => void reload()} />
      : <Modal open onClose={() => setOpen(false)} title="Recorrência" size="sm"><p className="px-6 py-5 text-[13px]">{label}. Somente o criador, responsáveis, Managers ou Admins alteram a recorrência.</p></Modal>)}
  </>;
}

// =====================================================================
// Campos personalizados — GET/PUT /api/tasks/:id/custom-fields
// =====================================================================

function FieldInput({ field, value, onChange, error, disabled }: { field: TaskCustomFieldValue; value: DraftValue; onChange(v: DraftValue): void; error: string | null; disabled: boolean }) {
  const id = `cf-${field.fieldId}`;
  const cls = `field-input mt-1 ${error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200" : ""}`;
  const text = typeof value === "string" ? value : "";
  const label = <span className="field-label flex items-center gap-1">{field.name}{field.isRequired && <span className="text-rose-600" aria-hidden>*</span>}{field.isRequired && <span className="sr-only">(obrigatório)</span>}</span>;
  if (field.fieldType === "checkbox") return <div>
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-[13px]">
      <input id={id} type="checkbox" className="h-4 w-4 rounded border-slate-300 text-navy-800" checked={value === true} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span>{field.name}</span>{field.isRequired && <span className="text-rose-600" aria-hidden>*</span>}
    </label>
  </div>;
  return <label htmlFor={id} className="block">
    {label}
    {field.fieldType === "long_text" ? <SmartTextarea id={id} className={`${cls} min-h-[76px]`} value={text} disabled={disabled} onValueChange={onChange} aria-invalid={!!error} />
      : field.fieldType === "select" ? <select id={id} className={cls} value={text} disabled={disabled} onChange={e => onChange(e.target.value)} aria-invalid={!!error}>
        <option value="">{field.isRequired ? "Escolha…" : "—"}</option>{(field.options ?? []).map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      : field.fieldType === "currency" ? <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-[13px] text-muted">R$</span>
        <input id={id} inputMode="decimal" className={`${cls} pl-9`} value={text} disabled={disabled} placeholder="0,00" onChange={e => onChange(e.target.value)} aria-invalid={!!error} /></div>
      : <input id={id} className={cls} value={text} disabled={disabled} aria-invalid={!!error} onChange={e => onChange(e.target.value)}
        type={field.fieldType === "date" ? "date" : field.fieldType === "url" ? "url" : "text"} inputMode={field.fieldType === "number" ? "decimal" : undefined}
        placeholder={field.fieldType === "url" ? "https://" : undefined} maxLength={field.fieldType === "short_text" ? 500 : undefined} />}
    {error && <span className="mt-1 block text-[12px] text-rose-700">{error}</span>}
  </label>;
}

export function CustomFieldsSection({ task, canEdit, onDirtyChange }: { task: TaskSummary; canEdit: boolean; onDirtyChange(dirty: boolean): void }) {
  const { source, projects } = useWorkspace();
  const { user } = useAuth();
  const { notify } = useToast();
  const projectKey = task.projects.map(p => p.id).join(",");
  const { load, reload } = useTaskResource(async () => (await source.getTaskCustomFields(task.id))?.fields, [source, task.id, projectKey]);
  const [drafts, setDrafts] = useState<Record<string, DraftValue>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fields = useMemo(() => load.state === "ready" ? load.data : [], [load]);
  const original = useMemo(() => Object.fromEntries(fields.map(f => [f.fieldId, toDraft(f, f.value)])), [fields]);
  useEffect(() => { setDrafts(original); setErrors({}); setFormError(null); }, [original]);
  const changed = fields.filter(f => drafts[f.fieldId] !== undefined && drafts[f.fieldId] !== original[f.fieldId]);
  const dirty = changed.length > 0;
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const canManage = user.role === "Admin" || user.role === "Manager";

  const save = async () => {
    const nextErrors = Object.fromEntries(fields.map(f => [f.fieldId, validateDraft(f, drafts[f.fieldId] ?? "")]));
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) { setFormError("Corrija os campos destacados antes de salvar."); return; }
    setBusy(true); setFormError(null);
    try {
      // Envia o que mudou e também obrigatórios ainda sem valor salvo (ex.: checkbox nunca marcado).
      const toSend = fields.filter(f => changed.includes(f) || (f.isRequired && f.value === null));
      await source.setTaskCustomFieldValues(task.id, Object.fromEntries(toSend.map(f => [f.fieldId, toApiValue(f, drafts[f.fieldId] ?? original[f.fieldId])])));
      notify("success", "Campos personalizados salvos.");
      await reload();
    } catch (err) {
      const ids = err instanceof ApiError ? (err.details as { fieldIds?: string[]; fieldId?: string } | undefined) : undefined;
      if (ids?.fieldIds) setErrors(Object.fromEntries(ids.fieldIds.map(id => [id, "Campo obrigatório."])));
      if (ids?.fieldId) setErrors({ [ids.fieldId]: "Valor recusado pelo servidor." });
      setFormError(errorMessage(err, "Não foi possível salvar os campos."));
    } finally { setBusy(false); }
  };

  const groups = [
    { key: "global", label: "Do workspace", items: fields.filter(f => !f.projectId) },
    ...task.projects.map(p => ({ key: p.id, label: projects.find(x => x.id === p.id)?.name ?? p.name, items: fields.filter(f => f.projectId === p.id) }))
  ].filter(g => g.items.length);
  const missingRequired = fields.filter(f => f.isRequired && validateDraft(f, original[f.fieldId] ?? "") !== null).length;

  return <Section color={RELATION_COLORS.fields} icon={<SlidersHorizontal size={14} />} title="Campos personalizados"
    meta={missingRequired > 0 ? <span className="text-rose-700">{missingRequired} obrigatório{missingRequired === 1 ? "" : "s"} sem valor</span> : undefined}
    action={canManage && <a href={hrefTo("/custom-fields")} className="btn-ghost py-1 text-[12px]"><Settings2 size={13} /> Gerenciar</a>}>
    {load.state === "loading" ? <Loading /> : load.state === "error" ? <InlineError message={load.message} onRetry={() => void reload()} />
      : fields.length === 0 ? <p className="text-[13px] text-muted">Nenhum campo se aplica a esta tarefa. Campos do workspace e dos projetos da tarefa aparecem aqui.</p>
      : !canEdit ? <dl className="grid gap-x-6 gap-y-2.5 text-[13px] sm:grid-cols-2">{fields.map(f => <div key={f.fieldId}><dt className="text-[12px] text-muted">{f.name}{f.isRequired && " *"}</dt><dd className="mt-0.5 break-words">{f.fieldType === "url" && f.value ? <a className="text-navy-800 underline" href={String(f.value)} target="_blank" rel="noreferrer">{String(f.value)}</a> : formatFieldValue(f, f.value)}</dd></div>)}</dl>
      : <form onSubmit={e => { e.preventDefault(); void save(); }} className="space-y-4">
        {groups.map(g => <fieldset key={g.key}>
          {groups.length > 1 && <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{g.label}</legend>}
          <div className="grid gap-3 sm:grid-cols-2">{g.items.map(f => <div key={f.fieldId} className={f.fieldType === "long_text" ? "sm:col-span-2" : ""}>
            <FieldInput field={f} value={drafts[f.fieldId] ?? original[f.fieldId]} disabled={busy} error={errors[f.fieldId] ?? null}
              onChange={v => { setDrafts(d => ({ ...d, [f.fieldId]: v })); if (errors[f.fieldId]) setErrors(e => ({ ...e, [f.fieldId]: validateDraft(f, v) })); }} />
          </div>)}</div>
        </fieldset>)}
        <p className="text-[11px] text-muted"><span className="text-rose-600">*</span> obrigatório. Para salvar qualquer alteração, todos os obrigatórios precisam estar preenchidos.</p>
        {formError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-800">{formError}</p>}
        {dirty && <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => { setDrafts(original); setErrors({}); setFormError(null); }}>Descartar</button>
          <button className="btn-primary" disabled={busy}>{busy ? "Salvando…" : `Salvar ${changed.length} alteraç${changed.length === 1 ? "ão" : "ões"}`}</button>
        </div>}
      </form>}
  </Section>;
}
