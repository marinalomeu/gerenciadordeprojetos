import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CornerDownRight, ExternalLink, GitBranch, Link2, MessageSquare, Pause, Pencil, Play, Plus, Send, Tag as TagIcon, Timer, Trash2, X } from "lucide-react";
import type { TaskDetailResponse, WorkspaceTag } from "../../lib/api/contracts";
import { useAuth } from "../../app/session";
import { useWorkspace } from "../../app/workspace";
import { formatDateTime, formatRelativeTime, formatShort, normalizeDate, todayISO } from "../../utils/dates";
import { Avatar, EmptyState, ProgressBar } from "../ui/atoms";
import { ConfirmDialog } from "../ui/Modal";
import { MenuLabel, Popover } from "../ui/Popover";
import { RichText, SmartTextarea } from "../ui/SmartText";

export function Section({ icon, title, meta, action, children }: { icon: ReactNode; title: string; meta?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return <section className="border-t border-line pt-5">
    <div className="mb-3 flex items-center gap-2">
      <span className="text-muted">{icon}</span><h3 className="text-[13px] font-semibold text-navy-950">{title}</h3>
      {meta && <span className="text-[12px] text-muted">{meta}</span>}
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

/* ---------- Subtarefas (POST/PATCH/DELETE /api/tasks/:id/subtasks) ---------- */
export function SubtasksSection({ taskId, detail, canEdit }: { taskId: string; detail: TaskDetailResponse; canEdit: boolean }) {
  const { source, mutateDetail } = useWorkspace();
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const list = [...detail.subtasks].sort((a, b) => a.position - b.position);
  const done = list.filter(s => s.isCompleted).length;

  async function add() {
    const clean = title.trim();
    if (!clean) return;
    setAdding(true);
    if (await mutateDetail(taskId, () => source.createSubtask(taskId, { title: clean, position: list.length }))) setTitle("");
    setAdding(false);
  }
  const rename = (id: string) => {
    const clean = draft.trim();
    setEditing(null);
    if (clean && clean !== list.find(s => s.id === id)?.title) void mutateDetail(taskId, () => source.updateSubtask(taskId, id, { title: clean }));
  };

  return <Section icon={<GitBranch size={15} />} title="Subtarefas" meta={list.length ? `${done} de ${list.length} concluídas` : undefined}>
    {list.length > 0 && <div className="mb-2"><ProgressBar value={(done / list.length) * 100} label="Progresso das subtarefas" /></div>}
    {list.length > 0 ? <ul className="divide-y divide-line rounded-xl border border-line">
      {list.map(s => <li key={s.id} className="group flex items-center gap-2.5 px-3 py-2">
        <CornerDownRight size={13} className="flex-none text-muted" />
        <input type="checkbox" checked={s.isCompleted} disabled={!canEdit} aria-label={`Concluir ${s.title}`}
          onChange={() => void mutateDetail(taskId, () => source.updateSubtask(taskId, s.id, { isCompleted: !s.isCompleted }))}
          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
        {editing === s.id
          ? <input autoFocus value={draft} onChange={e => setDraft(e.target.value)} onBlur={() => rename(s.id)} onKeyDown={e => { if (e.key === "Enter") rename(s.id); if (e.key === "Escape") { e.stopPropagation(); setEditing(null); } }} className="field-input min-h-[28px] flex-1 py-0" />
          : <span className={`min-w-0 flex-1 truncate text-[13px] ${s.isCompleted ? "text-muted line-through" : ""}`}>{s.title}</span>}
        {s.isCompleted && s.completedAt && <span className="hidden text-[11px] text-muted sm:inline">{formatShort(normalizeDate(s.completedAt) ?? todayISO())}</span>}
        {canEdit && editing !== s.id && <span className="flex opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
          <button aria-label="Renomear subtarefa" onClick={() => { setEditing(s.id); setDraft(s.title); }} className="rounded p-1 text-muted hover:bg-canvas hover:text-ink"><Pencil size={12} /></button>
          <button aria-label="Excluir subtarefa" onClick={() => void mutateDetail(taskId, () => source.deleteSubtask(taskId, s.id))} className="rounded p-1 text-muted hover:bg-rose-50 hover:text-rose-600"><Trash2 size={12} /></button>
        </span>}
      </li>)}
    </ul> : <p className="text-[13px] text-muted">Nenhuma subtarefa. Divida o trabalho em etapas menores.</p>}
    {canEdit && <form className="mt-2 flex items-center gap-2" onSubmit={e => { e.preventDefault(); void add(); }}>
      <Plus size={14} className="ml-3 text-muted" />
      <input value={title} disabled={adding} onChange={e => setTitle(e.target.value)} maxLength={240} placeholder="Adicionar subtarefa" className="flex-1 border-0 bg-transparent px-1 py-1 text-[13px] focus:outline-none focus:ring-0" />
      {title.trim() && <button className="btn-secondary py-1 text-[12px]" disabled={adding}>{adding ? "Adicionando…" : "Adicionar"}</button>}
    </form>}
    <p className="mt-2 text-[11px] text-muted">O status da tarefa principal é manual; o progresso das subtarefas é apenas informativo.</p>
  </Section>;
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
  return <Section icon={<Link2 size={15} />} title="Links externos" meta={detail.externalLinks.length || undefined}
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

  return <Section icon={<Timer size={15} />} title="Tempo"
    action={canEdit && (running
      ? <button className="btn-danger py-1 text-[12px]" onClick={() => void mutateDetail(taskId, () => source.stopTimer(taskId, running.id), "Cronômetro encerrado.")}><Pause size={13} /> Parar · {formatDuration((now - Date.parse(running.startedAt)) / 1000)}</button>
      : <>
        <button className="btn-ghost py-1 text-[12px]" onClick={() => setManual(m => !m)}><Plus size={13} /> Lançar</button>
        <button className="btn-secondary py-1 text-[12px]" onClick={() => void mutateDetail(taskId, () => source.createTimeEntry(taskId, { mode: "timer" }), "Cronômetro iniciado.")}><Play size={13} /> Iniciar cronômetro</button>
      </>)}>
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
