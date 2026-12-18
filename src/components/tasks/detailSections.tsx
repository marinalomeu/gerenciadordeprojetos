import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CornerDownRight, ExternalLink, GitBranch, Link2, MessageSquare, Pause, Pencil, Play, Plus, Search, Send, Tag as TagIcon, Timer, Trash2, Unlink, UserRound, X } from "lucide-react";
import type { TaskDetailResponse, TaskSummary, WorkspaceTag } from "../../lib/api/contracts";
import { openTask } from "../../app/router";
import { useAuth } from "../../app/session";
import { useWorkspace } from "../../app/workspace";
import { formatDateTime, formatRelativeTime, normalizeDate, todayISO } from "../../utils/dates";
import { deadlineState, effectiveStatus, matchesSearch } from "../../utils/tasks";
import { STATUS_META } from "../../utils/tokens";
import { Avatar, AvatarStack, DueLabel, EmptyState, StatusDot, tint } from "../ui/atoms";
import { StatusPicker } from "./pickers";
import { DependencyBadge, IconTile, RELATION_COLORS } from "./relations";
import { ConfirmDialog } from "../ui/Modal";
import { MenuLabel, Popover } from "../ui/Popover";
import { RichText, SmartTextarea } from "../ui/SmartText";

export function Section({ icon, title, meta, action, color = "#20384a", children }: { icon: ReactNode; title: string; meta?: ReactNode; action?: ReactNode; color?: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(24,44,60,.04)]" style={{ backgroundImage: `linear-gradient(180deg, ${color}0a, transparent 64px)` }}>
    <div className="mb-3 flex items-center gap-2.5">
      <IconTile color={color}>{icon}</IconTile>
      <h3 className="text-[13.5px] font-semibold text-navy-950">{title}</h3>
      {meta !== undefined && meta !== null && meta !== false && <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums" style={{ background: `${color}14`, color }}>{meta}</span>}
      <div className="ml-auto flex items-center gap-2">{action}</div>
    </div>
    {children}
  </section>;
}

export function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

/* ---------- Subtarefas: tarefas completas ligadas a esta (D-157) ---------- */
export function SubtasksSection({ task, canEdit }: { task: TaskSummary; canEdit: boolean }) {
  const { tasks, createTask, updateTask, canEditTask } = useWorkspace();
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");
  const anchor = useRef<HTMLButtonElement>(null);
  const list = tasks.filter(t => t.parent_task_id === task.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  // Descartadas aparecem na lista, mas não contam no progresso (D-158).
  const counted = list.filter(s => effectiveStatus(s) !== "Discarded");
  const done = counted.filter(s => effectiveStatus(s) === "Done").length;
  const color = RELATION_COLORS.subtask;
  const candidates = tasks.filter(t => t.id !== task.id && !t.parent_task_id && t.subtask_total === 0 && matchesSearch(t, search)).slice(0, 40);

  async function add() {
    const clean = title.trim();
    if (!clean) return;
    setAdding(true);
    if (await createTask({ title: clean, parentTaskId: task.id, status: "To do", projectIds: task.projects.map(p => p.id) })) setTitle("");
    setAdding(false);
  }

  return <Section color={color} icon={<GitBranch size={14} />} title="Subtarefas" meta={counted.length ? `${done}/${counted.length}` : undefined}
    action={canEdit && <button ref={anchor} className="btn-ghost py-1 text-[12px]" onClick={() => setPicking(true)}><Link2 size={13} /> Vincular existente</button>}>
    {counted.length > 0 && <div className="mb-3">
      <div className="flex h-2 gap-[2px] overflow-hidden rounded-full" aria-label={`${done} de ${counted.length} subtarefas concluídas`}>
        {counted.map(s => <span key={s.id} className="flex-1 first:rounded-l-full last:rounded-r-full" title={`${s.title} · ${effectiveStatus(s)}`} style={{ background: STATUS_META[effectiveStatus(s)].color, opacity: effectiveStatus(s) === "Done" ? 1 : 0.55 }} />)}
      </div>
      <p className="mt-1.5 text-[11px] text-muted">{done === counted.length ? "Todas as subtarefas foram concluídas." : `${counted.length - done} em aberto · ${Math.round((done / counted.length) * 100)}% concluído`}</p>
    </div>}
    {list.length > 0 ? <ul className="space-y-1.5">
      {list.map(s => {
        const status = effectiveStatus(s);
        const editable = canEditTask(s);
        const isDone = status === "Done" || status === "Discarded";
        return <li key={s.id} className="group flex items-center gap-2.5 rounded-xl border border-line/80 bg-white px-2.5 py-2 transition hover:border-slate-300 hover:shadow-sm"
          style={{ boxShadow: `inset 3px 0 0 ${STATUS_META[status].color}` }}>
          <button type="button" disabled={!editable} aria-label={isDone ? `Reabrir ${s.title}` : `Concluir ${s.title}`} onClick={() => void updateTask(s.id, { status: isDone ? "To do" : "Done" }, { silent: true })}
            className="ml-0.5 flex h-[18px] w-[18px] flex-none items-center justify-center rounded-full border-2 transition disabled:cursor-default"
            style={{ borderColor: STATUS_META[status].color, background: isDone ? STATUS_META.Done.color : "transparent" }}>
            {isDone && <Check size={11} strokeWidth={3} className="text-white" />}
          </button>
          <button className={`min-w-0 flex-1 truncate text-left text-[13px] font-medium hover:underline ${isDone ? "text-muted line-through decoration-slate-300" : "text-ink"}`} onClick={() => openTask(s.id)}>{s.title}</button>
          {s.blocked_by_count > 0 && <DependencyBadge task={s} compact />}
          <span className="hidden sm:inline-flex"><StatusPicker value={status} disabled={!editable} onChange={next => void updateTask(s.id, { status: next }, { silent: true })} /></span>
          <span className="hidden w-[76px] justify-end md:flex"><DueLabel compact date={normalizeDate(s.due_date)} state={deadlineState(s)} /></span>
          <AvatarStack people={s.assignees} size={22} max={2} emptyLabel={<span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400"><UserRound size={11} /></span>} />
          {editable && <button aria-label={`Desvincular ${s.title}`} title="Desvincular (a tarefa continua existindo)" onClick={() => void updateTask(s.id, { parentTaskId: null }, { silent: true })} className="rounded p-1 text-muted opacity-0 transition hover:bg-slate-100 hover:text-ink group-hover:opacity-100 focus:opacity-100"><Unlink size={13} /></button>}
        </li>;
      })}
    </ul> : <p className="text-[13px] text-muted">Nenhuma subtarefa. Cada subtarefa é uma tarefa completa, com status, prazo e responsáveis, e aparece no quadro com o selo <span className="font-semibold" style={{ color }}>Subtarefa</span>.</p>}
    {canEdit && <form className="mt-2 flex items-center gap-2 rounded-xl border border-dashed px-2.5 py-1" style={{ borderColor: `${color}55` }} onSubmit={e => { e.preventDefault(); void add(); }}>
      <Plus size={14} style={{ color }} />
      <input value={title} disabled={adding} onChange={e => setTitle(e.target.value)} maxLength={240} placeholder="Nova subtarefa (herda os projetos desta tarefa)" className="flex-1 border-0 bg-transparent px-1 py-1 text-[13px] focus:outline-none focus:ring-0" />
      {title.trim() && <button className="btn-secondary py-1 text-[12px]" disabled={adding}>{adding ? "Criando…" : "Criar"}</button>}
    </form>}
    <Popover anchor={anchor} open={picking} onClose={() => { setPicking(false); setSearch(""); }} width={340} align="end">
      <div className="p-1">
        <div className="relative"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input autoFocus className="field-input py-1.5 pl-8 text-[13px]" placeholder="Buscar tarefa para vincular…" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <div className="mt-1 max-h-64 overflow-y-auto scroll-thin">
          {candidates.length === 0 ? <p className="px-2 py-3 text-center text-[12px] text-muted">Nenhuma tarefa disponível.</p>
            : candidates.map(t => <button key={t.id} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-canvas"
              onClick={() => { setPicking(false); setSearch(""); void updateTask(t.id, { parentTaskId: task.id }, { silent: true }); }}>
              <StatusDot status={effectiveStatus(t)} size={8} /><span className="min-w-0 flex-1 truncate">{t.title}</span>
            </button>)}
        </div>
        <p className="border-t border-line px-2 pt-1.5 text-[11px] text-muted">Só aparecem tarefas que ainda não são subtarefas nem têm subtarefas próprias.</p>
      </div>
    </Popover>
  </Section>;
}

/** Campo "Tarefa mãe": mostra o vínculo e permite trocar ou desfazer. */
export function ParentField({ task, detail, canEdit }: { task: TaskSummary; detail: TaskDetailResponse | null; canEdit: boolean }) {
  const { tasks, updateTask } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const anchor = useRef<HTMLButtonElement>(null);
  const parent = detail?.parent ?? (task.parent_task_id ? { id: task.parent_task_id, title: task.parent_title ?? "Tarefa mãe", status: tasks.find(t => t.id === task.parent_task_id)?.status ?? "To do" } : null);
  const hasChildren = task.subtask_total > 0;
  const candidates = tasks.filter(t => t.id !== task.id && !t.parent_task_id && t.id !== parent?.id && matchesSearch(t, search)).slice(0, 40);
  return <span className="flex min-w-0 flex-wrap items-center gap-1.5">
    {parent ? <button onClick={() => openTask(parent.id)} className="inline-flex min-w-0 max-w-[260px] items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[12px] font-medium hover:underline" style={{ ...tint(RELATION_COLORS.subtask), color: RELATION_COLORS.subtask }}>
      <CornerDownRight size={12} /><span className="truncate">{parent.title}</span>
    </button> : <span className="text-[12px] text-muted">{hasChildren ? `Tarefa principal · ${task.subtask_total} subtarefa${task.subtask_total === 1 ? "" : "s"}` : "Nenhuma"}</span>}
    {canEdit && !hasChildren && <button ref={anchor} onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[12px] text-muted hover:bg-slate-100 hover:text-ink">
      {parent ? <Pencil size={12} /> : <><Plus size={12} /> Tornar subtarefa</>}
    </button>}
    {canEdit && parent && <button onClick={() => void updateTask(task.id, { parentTaskId: null })} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[12px] text-muted hover:bg-slate-100 hover:text-ink" title="Desvincular da tarefa mãe" aria-label="Desvincular da tarefa mãe"><Unlink size={12} /></button>}
    <Popover anchor={anchor} open={open} onClose={() => { setOpen(false); setSearch(""); }} width={340}>
      <div className="p-1">
        <div className="relative"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input autoFocus className="field-input py-1.5 pl-8 text-[13px]" placeholder="Escolher tarefa mãe…" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <div className="mt-1 max-h-64 overflow-y-auto scroll-thin">
          {candidates.length === 0 ? <p className="px-2 py-3 text-center text-[12px] text-muted">Nenhuma tarefa encontrada.</p>
            : candidates.map(t => <button key={t.id} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-canvas"
              onClick={() => { setOpen(false); setSearch(""); void updateTask(task.id, { parentTaskId: t.id }); }}>
              <StatusDot status={effectiveStatus(t)} size={8} /><span className="min-w-0 flex-1 truncate">{t.title}</span>
            </button>)}
        </div>
      </div>
    </Popover>
  </span>;
}

/* ---------- Etiquetas (GET/POST /api/tags, PUT /api/tasks/:id/tags) ---------- */
const TAG_COLORS = ["#0f766e", "#7c3aed", "#b45309", "#be123c", "#1d4ed8", "#4d7c0f", "#475569"];

export function TagsField({ taskId, detail, canEdit }: { taskId: string; detail: TaskDetailResponse; canEdit: boolean }) {
  const { source, mutateDetail, handleError } = useWorkspace();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState<WorkspaceTag[] | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(TAG_COLORS[0]);
  const selected = new Set(detail.tags.map(t => t.id));

  useEffect(() => {
    if (!open) return;
    source.listTags().then(r => setAll(r?.tags ?? []), err => { handleError(err); setAll([]); });
  }, [open, source, handleError]);

  const apply = (ids: string[]) => void mutateDetail(taskId, () => source.setTaskTags(taskId, ids));
  async function create() {
    const clean = name.trim();
    if (!clean) return;
    try {
      const created = await source.createTag({ name: clean, color });
      setName("");
      const list = await source.listTags();
      setAll(list.tags);
      apply([...selected, created.id]);
    } catch (err) { handleError(err, "Não foi possível criar a etiqueta."); }
  }

  return <>
    <span className="flex flex-wrap items-center gap-1">
      {detail.tags.map(t => <span key={t.id} className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white" style={{ background: t.color }}>{t.name}</span>)}
      {canEdit ? <button ref={anchor} onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[12px] text-muted hover:bg-slate-100 hover:text-ink">
        {detail.tags.length ? <Pencil size={12} /> : <><TagIcon size={12} /> Adicionar</>}
      </button> : !detail.tags.length && <span className="text-[12px] text-muted">Nenhuma</span>}
    </span>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={260}>
      <MenuLabel>Etiquetas do workspace</MenuLabel>
      {all === null ? <p className="px-2.5 py-2 text-[12px] text-muted">Carregando…</p> : all.map(t => {
        const on = selected.has(t.id);
        return <button key={t.id} onClick={() => apply(on ? [...selected].filter(x => x !== t.id) : [...selected, t.id])} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] hover:bg-canvas ${on ? "bg-accent/50" : ""}`}>
          <span className="h-3 w-3 rounded-full" style={{ background: t.color }} /><span className="flex-1 truncate">{t.name}</span>{on && <Check size={14} />}
        </button>;
      })}
      {all?.length === 0 && <p className="px-2.5 py-1 text-[12px] text-muted">Nenhuma etiqueta ainda.</p>}
      <form className="mt-1 border-t border-line px-1.5 pt-2" onSubmit={e => { e.preventDefault(); void create(); }}>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="Nova etiqueta" className="field-input min-h-[32px]" />
        <div className="mt-2 flex items-center gap-1.5">
          {TAG_COLORS.map(c => <button type="button" key={c} aria-label={`Cor ${c}`} onClick={() => setColor(c)} className={`h-5 w-5 rounded-full ring-offset-1 ${color === c ? "ring-2 ring-navy-700" : ""}`} style={{ background: c }} />)}
          <button className="btn-primary ml-auto px-2.5 py-1 text-[12px]" disabled={!name.trim()}>Criar</button>
        </div>
      </form>
    </Popover>
  </>;
}

/* ---------- Links externos (POST/DELETE /api/tasks/:id/links) ---------- */
export function LinksSection({ taskId, detail, canEdit }: { taskId: string; detail: TaskDetailResponse; canEdit: boolean }) {
  const { source, mutateDetail } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const valid = /^https?:\/\/\S+\.\S+/i.test(url.trim());
  async function add() {
    if (!valid) return;
    if (await mutateDetail(taskId, () => source.createExternalLink(taskId, { url: url.trim(), label: label.trim() || null }), "Link adicionado.")) { setUrl(""); setLabel(""); setOpen(false); }
  }
  return <Section color={RELATION_COLORS.links} icon={<ExternalLink size={14} />} title="Links externos" meta={detail.externalLinks.length || undefined}
    action={canEdit && !open && <button className="btn-ghost py-1 text-[12px]" onClick={() => setOpen(true)}><Plus size={13} /> Link</button>}>
    {detail.externalLinks.length > 0 ? <ul className="space-y-1">{detail.externalLinks.map(l => <li key={l.id} className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-canvas">
      <ExternalLink size={13} className="flex-none text-muted" />
      <a href={l.url} target="_blank" rel="noreferrer noopener" className="min-w-0 flex-1 truncate text-[13px] text-navy-800 hover:underline">{l.label || l.url}{l.label && <span className="ml-2 text-[11px] text-muted">{l.url}</span>}</a>
      {canEdit && <button aria-label="Remover link" onClick={() => void mutateDetail(taskId, () => source.deleteExternalLink(taskId, l.id))} className="rounded p-1 text-muted opacity-0 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100"><X size={13} /></button>}
    </li>)}</ul> : !open && <p className="text-[13px] text-muted">Nenhum link. Upload de arquivos não faz parte do MVP; use links para documentos externos.</p>}
    {open && <form className="mt-2 space-y-2 rounded-xl border border-line p-3" onSubmit={e => { e.preventDefault(); void add(); }}>
      <input autoFocus value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…" className="field-input" aria-label="URL" />
      {url && !valid && <p className="text-[12px] text-rose-600">Informe um endereço começando com http:// ou https://.</p>}
      <input value={label} onChange={e => setLabel(e.target.value)} placeholder="Título (opcional)" className="field-input" aria-label="Título do link" />
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost py-1.5" onClick={() => setOpen(false)}>Cancelar</button><button className="btn-primary py-1.5" disabled={!valid}>Adicionar link</button></div>
    </form>}
  </Section>;
}

/* ---------- Tempo (POST/PATCH/DELETE /api/tasks/:id/time-entries) ---------- */
function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [active]);
  return now;
}

const clock = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
};

/** Cronômetro no topo do detalhe: iniciar/parar e total registrado sempre à vista. */
export function TimerBar({ taskId, detail, canEdit }: { taskId: string; detail: TaskDetailResponse | null; canEdit: boolean }) {
  const { source, mutateDetail } = useWorkspace();
  const { user } = useAuth();
  const running = detail?.timeEntries.find(e => e.memberId === user.id && !e.endedAt);
  const now = useNow(!!running);
  const [busy, setBusy] = useState(false);
  if (!detail) return null;
  const logged = detail.timeEntries.reduce((sum, e) => sum + (e.durationSeconds ?? (e.endedAt ? 0 : Math.max(0, (now - Date.parse(e.startedAt)) / 1000))), 0);
  const act = async (action: () => Promise<unknown>, message: string) => { setBusy(true); await mutateDetail(taskId, action, message); setBusy(false); };
  const color = RELATION_COLORS.time;
  return <div className="inline-flex items-center gap-1 rounded-xl p-1 pr-2.5" style={running ? { ...tint(color, 1.3) } : { background: "#f4f5f2", boxShadow: "inset 0 0 0 1px #e6e7e2" }}>
    {running
      ? <button disabled={busy} onClick={() => void act(() => source.stopTimer(taskId, running.id), "Cronômetro encerrado.")} aria-label="Parar cronômetro"
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold text-white shadow-sm transition hover:brightness-110" style={{ background: color }}>
        <Pause size={13} fill="currentColor" /> Parar
      </button>
      : canEdit && <button disabled={busy} onClick={() => void act(() => source.createTimeEntry(taskId, { mode: "timer" }), "Cronômetro iniciado.")} aria-label="Iniciar cronômetro"
        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[12px] font-semibold text-navy-900 shadow-sm ring-1 ring-line transition hover:ring-slate-300">
        <Play size={12} fill={color} style={{ color }} /> Iniciar
      </button>}
    {running
      ? <span className="flex items-center gap-1.5 pl-1.5 font-mono text-[13px] font-semibold tabular-nums" style={{ color }}><span className="h-2 w-2 animate-pulse rounded-full" style={{ background: color }} />{clock((now - Date.parse(running.startedAt)) / 1000)}</span>
      : <Timer size={13} className="ml-1.5 text-muted" />}
    <span className="pl-1 text-[12px] text-muted" title="Tempo total registrado nesta tarefa">{running ? "· " : ""}{logged > 0 ? `${formatDuration(logged)} no total` : "sem registros"}</span>
  </div>;
}

export function TimeSection({ taskId, detail, canEdit, estimateMinutes }: { taskId: string; detail: TaskDetailResponse; canEdit: boolean; estimateMinutes: number | null | undefined }) {
  const { source, mutateDetail } = useWorkspace();
  const { user } = useAuth();
  const running = detail.timeEntries.find(e => e.memberId === user.id && !e.endedAt);
  const now = useNow(!!running);
  const [manual, setManual] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [note, setNote] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);
  const logged = detail.timeEntries.reduce((sum, e) => sum + (e.durationSeconds ?? (e.endedAt ? 0 : Math.max(0, (now - Date.parse(e.startedAt)) / 1000))), 0);
  const manualSeconds = (Number(hours) || 0) * 3600 + (Number(minutes) || 0) * 60;
  const canModify = (memberId: string) => canEdit && (memberId === user.id || user.role === "Admin" || user.role === "Manager" || detail.task.created_by === user.id);

  async function saveManual() {
    if (manualSeconds <= 0) return;
    const start = new Date(`${date}T09:00:00`);
    const end = new Date(start.getTime() + manualSeconds * 1000);
    const ok = await mutateDetail(taskId, () => source.createTimeEntry(taskId, { mode: "manual", startedAt: start.toISOString(), endedAt: end.toISOString(), durationSeconds: manualSeconds, description: note.trim() || null }), "Tempo registrado.");
    if (ok) { setManual(false); setHours(""); setMinutes(""); setNote(""); }
  }

  return <Section color={RELATION_COLORS.time} icon={<Timer size={14} />} title="Registros de tempo" meta={detail.timeEntries.length || undefined}
    action={canEdit && <button className="btn-ghost py-1 text-[12px]" onClick={() => setManual(m => !m)}><Plus size={13} /> Lançar manualmente</button>}>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <div className="rounded-xl bg-canvas px-3 py-2"><p className="text-[11px] text-muted">Estimado</p><p className="text-[15px] font-semibold">{estimateMinutes ? formatDuration(estimateMinutes * 60) : "—"}</p>{estimateMinutes === undefined && <p className="text-[10px] text-muted">aguardando API</p>}</div>
      <div className="rounded-xl bg-canvas px-3 py-2"><p className="text-[11px] text-muted">Registrado</p><p className="text-[15px] font-semibold tabular-nums">{formatDuration(logged)}</p></div>
      {running && <div className="rounded-xl bg-rose-50 px-3 py-2 text-rose-800"><p className="text-[11px]">Cronômetro ativo</p><p className="text-[15px] font-semibold tabular-nums">{formatDuration((now - Date.parse(running.startedAt)) / 1000)}</p></div>}
    </div>
    {manual && <form className="mt-3 grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1fr_auto_auto]" onSubmit={e => { e.preventDefault(); void saveManual(); }}>
      <label className="text-[12px] text-muted">Data<input type="date" value={date} max={todayISO()} onChange={e => setDate(e.target.value)} className="field-input mt-1" /></label>
      <label className="text-[12px] text-muted">Horas<input type="number" min={0} max={24} value={hours} onChange={e => setHours(e.target.value)} className="field-input mt-1 w-20" /></label>
      <label className="text-[12px] text-muted">Minutos<input type="number" min={0} max={59} value={minutes} onChange={e => setMinutes(e.target.value)} className="field-input mt-1 w-20" /></label>
      <input value={note} onChange={e => setNote(e.target.value)} maxLength={2000} placeholder="Descrição do trabalho realizado" className="field-input sm:col-span-3" />
      <div className="flex justify-end gap-2 sm:col-span-3"><button type="button" className="btn-ghost py-1.5" onClick={() => setManual(false)}>Cancelar</button><button className="btn-primary py-1.5" disabled={manualSeconds <= 0}>Registrar {manualSeconds > 0 ? formatDuration(manualSeconds) : ""}</button></div>
    </form>}
    {detail.timeEntries.length > 0 && <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
      {detail.timeEntries.map(e => <li key={e.id} className="group flex items-center gap-2.5 px-3 py-2 text-[12px]">
        <Avatar id={e.memberId} name={e.memberName} size={22} />
        <span className="min-w-0 flex-1"><span className="font-medium">{e.memberName}</span> <span className="text-muted">· {formatDateTime(e.startedAt)}</span>{e.description && <span className="block truncate text-muted">{e.description}</span>}</span>
        <span className={`tabular-nums ${e.endedAt ? "font-medium" : "font-semibold text-rose-700"}`}>{e.endedAt ? formatDuration(e.durationSeconds ?? 0) : "em andamento"}</span>
        {canModify(e.memberId) && e.endedAt && <button aria-label="Excluir registro" onClick={() => setToDelete(e.id)} className="rounded p-1 text-muted opacity-0 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100"><Trash2 size={13} /></button>}
      </li>)}
    </ul>}
    <ConfirmDialog open={!!toDelete} danger title="Excluir registro de tempo?" message="O registro será removido do total da tarefa." confirmLabel="Excluir"
      onCancel={() => setToDelete(null)} onConfirm={() => { const id = toDelete!; setToDelete(null); void mutateDetail(taskId, () => source.deleteTimeEntry(taskId, id), "Registro excluído."); }} />
  </Section>;
}

/* ---------- Comentários (POST/PATCH/DELETE /api/tasks/:id/comments) ---------- */
export function CommentsPanel({ taskId, detail }: { taskId: string; detail: TaskDetailResponse | null }) {
  const { source, mutateDetail } = useWorkspace();
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const count = detail?.comments.length ?? 0;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [count]);
  const canModerate = (authorId: string) => authorId === user.id || user.role === "Admin" || user.role === "Manager";
  const canComment = user.role !== "Viewer";

  async function send() {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    if (await mutateDetail(taskId, () => source.createComment(taskId, text))) setBody("");
    setSending(false);
  }

  return <div className="flex h-full flex-col">
    <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
      {!detail && <p className="text-[12px] text-muted">Carregando comentários…</p>}
      {detail && count === 0 && <EmptyState compact icon={<MessageSquare size={20} />} title="Nenhum comentário" description="Use os comentários para registrar decisões e alinhar a execução." />}
      {detail?.comments.map(c => <div key={c.id} className="group flex gap-2.5">
        <Avatar id={c.authorId} name={c.authorName} size={28} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2"><span className="text-[13px] font-medium">{c.authorName}</span>
            <span className="text-[11px] text-muted" title={formatDateTime(c.createdAt)}>{formatRelativeTime(c.createdAt)}{c.editedAt && " · editado"}</span>
            {canModerate(c.authorId) && editing !== c.id && <span className="ml-auto flex opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
              <button aria-label="Editar comentário" onClick={() => { setEditing(c.id); setDraft(c.body); }} className="rounded p-1 text-muted hover:text-ink"><Pencil size={12} /></button>
              <button aria-label="Excluir comentário" onClick={() => setToDelete(c.id)} className="rounded p-1 text-muted hover:text-rose-600"><Trash2 size={12} /></button>
            </span>}
          </div>
          {editing === c.id ? <div className="mt-1">
            <SmartTextarea autoFocus rows={3} value={draft} onValueChange={setDraft} className="field-input resize-y" />
            <div className="mt-1.5 flex justify-end gap-2"><button className="btn-ghost py-1 text-[12px]" onClick={() => setEditing(null)}>Cancelar</button>
              <button className="btn-primary py-1 text-[12px]" disabled={!draft.trim()} onClick={async () => { if (await mutateDetail(taskId, () => source.updateComment(taskId, c.id, draft.trim()))) setEditing(null); }}>Salvar</button></div>
          </div> : <RichText text={c.body} className="mt-1 rounded-xl rounded-tl-sm bg-canvas px-3 py-2 text-[13px] leading-5" />}
        </div>
      </div>)}
      <div ref={end} />
    </div>
    {canComment && <form className="border-t border-line p-3" onSubmit={e => { e.preventDefault(); void send(); }}>
      <div className="flex items-end gap-2 rounded-xl border border-line bg-white p-2 focus-within:border-navy-600">
        <Avatar id={user.id} name={user.displayName} size={26} />
        <SmartTextarea rows={1} value={body} disabled={!detail} onValueChange={setBody} title="Ctrl+Enter envia"
          onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }}
          placeholder="Escreva um comentário…" className="max-h-32 min-h-[32px] flex-1 resize-none border-0 bg-transparent p-1 text-[13px] focus:outline-none focus:ring-0" />
        <button disabled={!body.trim() || sending} aria-label="Enviar comentário" className="rounded-lg bg-navy-900 p-2 text-white disabled:opacity-30"><Send size={14} /></button>
      </div>
    </form>}
    <ConfirmDialog open={!!toDelete} danger title="Excluir comentário?" message="O comentário será removido para todos os participantes." confirmLabel="Excluir"
      onCancel={() => setToDelete(null)} onConfirm={() => { const id = toDelete!; setToDelete(null); void mutateDetail(taskId, () => source.deleteComment(taskId, id), "Comentário excluído."); }} />
  </div>;
}
