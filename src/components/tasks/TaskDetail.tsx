import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import {
  AlignLeft, CalendarCheck, CheckSquare, Clock, Copy, Hash, MessageSquare, Plus, Repeat, SlidersHorizontal, Tag, Trash2, X,
  History, Lock, AlertTriangle, PanelRightClose, PanelRightOpen, Pencil, Rocket, Target, Users, UserRound, CornerDownRight, GitBranch
} from "lucide-react";
import type { TaskDetailResponse, TaskSummary } from "../../lib/api/contracts";
import type { DemoTaskExtras } from "../../app/extras";
import { closeTask, hrefTo, openTask, useRoute } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { normalizeTaskTitle } from "../../lib/tasks/rules";
import { appendChecklistItem, parseChecklist, removeChecklistLine, toggleChecklistLine } from "../../utils/checklist";
import { formatDateTime, formatRelativeTime, normalizeDate } from "../../utils/dates";
import { deadlineState, effectiveStatus, taskCode } from "../../utils/tasks";
import { DeadlineBadge, EmptyState, PendingApiNotice, ProgressBar, ProjectChip, Skeleton, Spinner } from "../ui/atoms";
import { ConfirmDialog, Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";
import { AssigneePicker, DatePicker, PriorityPicker, ProjectPicker, StatusPicker } from "./pickers";
import { copyTaskLink } from "./TaskCard";
import { SprintField, TaskGoalsField } from "../planning/TaskPlanningFields";
import { CustomFieldsSection, DependenciesSection, RecurrenceField } from "./advancedSections";
import { CommentsPanel, LinksSection, ParentField, Section, SubtasksSection, TagsField, TimeSection, TimerBar } from "./detailSections";
import { DependencyBadge, RELATION_COLORS, SubtaskBadge } from "./relations";
import { RichText, SmartTextarea } from "../ui/SmartText";

function FieldRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return <div className="flex min-h-[34px] items-center gap-3">
    <span className="flex w-[118px] flex-none items-center gap-2 text-[12px] text-muted">{icon}{label}</span>
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">{children}</div>
  </div>;
}

function Checklist({ task, editable, disabled }: { task: TaskSummary; editable: boolean; disabled: boolean }) {
  const { updateTask } = useWorkspace();
  const items = parseChecklist(task.description);
  const [text, setText] = useState("");
  const done = items.filter(i => i.done).length;
  const save = (description: string) => void updateTask(task.id, { description }, { silent: true });
  const color = RELATION_COLORS.checklist;
  return <Section color={color} icon={<CheckSquare size={14} />} title="Checklist" meta={items.length ? `${done}/${items.length}` : undefined}>
    {items.length > 0 && <div className="mb-3"><ProgressBar value={(done / items.length) * 100} color={color} label="Progresso do checklist" /></div>}
    <ul className="space-y-0.5">
      {items.map(item => <li key={item.line} className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 transition hover:bg-[#2f9e7a0d]">
        <button type="button" role="checkbox" aria-checked={item.done} aria-label={item.text} disabled={!editable || disabled} onClick={() => save(toggleChecklistLine(task.description ?? "", item.line))}
          className="flex h-[18px] w-[18px] flex-none items-center justify-center rounded-md border-2 transition disabled:cursor-default"
          style={{ borderColor: item.done ? color : "#cbd5e1", background: item.done ? color : "white" }}>
          {item.done && <Check size={11} strokeWidth={3} className="text-white" />}
        </button>
        <span className={`flex-1 text-[13px] ${item.done ? "text-muted line-through decoration-slate-300" : ""}`}>{item.text}</span>
        {editable && !disabled && <button aria-label="Remover item" onClick={() => save(removeChecklistLine(task.description ?? "", item.line))} className="rounded p-0.5 text-muted opacity-0 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100"><X size={13} /></button>}
      </li>)}
    </ul>
    {editable && !disabled && <form className="mt-1.5 flex items-center gap-2" onSubmit={e => { e.preventDefault(); if (text.trim()) { save(appendChecklistItem(task.description, text)); setText(""); } }}>
      <Plus size={14} className="ml-1.5" style={{ color }} />
      <input value={text} onChange={e => setText(e.target.value)} placeholder="Adicionar item ao checklist" className="flex-1 border-0 bg-transparent px-1 py-1 text-[13px] focus:outline-none focus:ring-0" />
      {text.trim() && <button className="btn-secondary py-1 text-[12px]">Adicionar</button>}
    </form>}
    {disabled && <p className="text-[11px] text-muted">Salve ou descarte a edição da descrição para marcar itens.</p>}
    <p className="mt-2 text-[11px] text-muted">O checklist fica na descrição e não altera o status da tarefa.</p>
  </Section>;
}

function ActivityList({ extras, task }: { extras: DemoTaskExtras | null; task: TaskSummary }) {
  return <div className="space-y-3 px-5 py-4">
    {!extras && <PendingApiNotice feature="Histórico detalhado">O servidor já registra o histórico de status, mas ainda não há endpoint de consulta. Abaixo, os marcos conhecidos.</PendingApiNotice>}
    <ol className="relative space-y-3 border-l border-line pl-4">
      {(extras?.activity ?? []).slice().reverse().map(a => <li key={a.id} className="text-[12px]">
        <span className="absolute -left-[4.5px] mt-1.5 h-2 w-2 rounded-full bg-slate-300" />
        <span className="font-medium text-ink">{a.actor.displayName}</span> <span className="text-muted">{a.text}</span>
        <div className="text-[11px] text-muted">{formatDateTime(a.at)}</div>
      </li>)}
      {!extras && <>
        {task.completed_at && <li className="text-[12px]"><span className="absolute -left-[4.5px] mt-1.5 h-2 w-2 rounded-full bg-emerald-400" />Concluída<div className="text-[11px] text-muted">{formatDateTime(task.completed_at)}</div></li>}
        <li className="text-[12px]"><span className="absolute -left-[4.5px] mt-1.5 h-2 w-2 rounded-full bg-slate-300" />Última atualização<div className="text-[11px] text-muted">{formatDateTime(task.updated_at)}</div></li>
        <li className="text-[12px]"><span className="absolute -left-[4.5px] mt-1.5 h-2 w-2 rounded-full bg-slate-300" />Tarefa criada<div className="text-[11px] text-muted">{formatDateTime(task.created_at)}</div></li>
      </>}
    </ol>
  </div>;
}

function SectionSkeleton() {
  return <div className="space-y-2 rounded-2xl border border-line p-4"><Skeleton className="h-4 w-32" /><Skeleton className="h-10 w-full" /></div>;
}

const CHAT_KEY = "valor.ui.task-chat.v1";
/** Painel de comentários aberto ou recolhido; preferência guardada neste navegador. */
function useChatPanel() {
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(CHAT_KEY) === "open"; } catch { return false; } });
  const toggle = () => setOpen(o => { const next = !o; try { localStorage.setItem(CHAT_KEY, next ? "open" : "closed"); } catch { /* sem armazenamento */ } return next; });
  return [open, toggle] as const;
}

function TaskDetailBody({ task, onClose, registerDirty }: { task: TaskSummary; onClose(): void; registerDirty(d: boolean): void }) {
  const { updateTask, trashTask, canEditTask, details, loadDetail, demoExtrasFor, projects, mode, memberName } = useWorkspace();
  const { notify } = useToast();
  const detail: TaskDetailResponse | null = details[task.id] ?? null;
  const [detailState, setDetailState] = useState<"loading" | "ready" | "error">(detail ? "ready" : "loading");
  const editable = canEditTask(task);
  const canDelete = detail?.permissions.canDelete ?? editable;
  const extras = demoExtrasFor(task.id);
  useEffect(() => {
    let alive = true;
    void loadDetail(task.id).then(result => { if (alive) setDetailState(result ? "ready" : "error"); });
    return () => { alive = false; };
  }, [task.id, loadDetail]);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [editingDesc, setEditingDesc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [tab, setTab] = useState<"comments" | "activity">("comments");
  const [chatOpen, toggleChat] = useChatPanel();
  const commentCount = detail?.comments.length ?? 0;

  useEffect(() => { setTitle(task.title); }, [task.title]);
  useEffect(() => { if (!editingDesc) setDescription(task.description ?? ""); }, [task.description, editingDesc]);

  const titleDirty = normalizeTaskTitle(title) !== task.title;
  const descDirty = editingDesc && description !== (task.description ?? "");
  const [fieldsDirty, setFieldsDirty] = useState(false);
  const dirty = titleDirty || descDirty || fieldsDirty;
  useEffect(() => { registerDirty(dirty); }, [dirty, registerDirty]);

  const status = effectiveStatus(task);
  const due = normalizeDate(task.due_date), start = normalizeDate(task.start_date);
  const set = (input: Parameters<typeof updateTask>[1]) => void updateTask(task.id, input, { silent: true });

  async function saveText() {
    const clean = normalizeTaskTitle(title);
    if (!clean) { notify("error", "O título não pode ficar vazio."); return; }
    setSaving(true);
    const ok = await updateTask(task.id, { ...(titleDirty ? { title: clean } : {}), ...(descDirty ? { description: description.trim() ? description : null } : {}) });
    setSaving(false);
    if (ok) setEditingDesc(false);
  }
  function discardText() { setTitle(task.title); setDescription(task.description ?? ""); setEditingDesc(false); }

  const plainDescription = (task.description ?? "").split("\n").filter(l => !/^\s*[-*] \[( |x|X)\] /.test(l)).join("\n").trim();

  return <div className="flex h-full flex-col">
    {/* Barra superior */}
    <div className="flex flex-none items-center gap-2 border-b border-line px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px] text-muted">
        {task.projects.length ? task.projects.map((p, i) => <span key={p.id} className="flex items-center gap-1.5">{i > 0 && <span>·</span>}<a href={hrefTo(`/projects/${p.id}`)} className="hover:text-ink hover:underline">{p.name}</a></span>) : <span>Sem projeto</span>}
        {task.parent_task_id && <><span>/</span><button onClick={() => openTask(task.parent_task_id!)} className="inline-flex min-w-0 items-center gap-1 truncate hover:text-ink hover:underline" title="Abrir tarefa mãe"><CornerDownRight size={11} />{detail?.parent?.title ?? task.parent_title ?? "Tarefa mãe"}</button></>}
        <span>/</span><span className="inline-flex items-center gap-0.5 font-mono text-[11px]"><Hash size={11} />{taskCode(task.id)}</span>
      </div>
      {dirty && <span className="hidden items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 sm:inline-flex">Alterações não salvas</span>}
      <button onClick={toggleChat} aria-pressed={chatOpen} title={chatOpen ? "Recolher comentários" : "Mostrar comentários e histórico"}
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition ${chatOpen ? "bg-navy-50 text-navy-900 ring-1 ring-navy-100" : "text-muted hover:bg-slate-100 hover:text-ink"}`}>
        {chatOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
        <span className="hidden sm:inline">Comentários</span>
        {commentCount > 0 && <span className="rounded-full bg-[#3a7ca5] px-1.5 text-[10px] font-semibold leading-4 text-white">{commentCount}</span>}
      </button>
      <button className="icon-button h-8 w-8 border-transparent" aria-label="Copiar link" title="Copiar link" onClick={() => copyTaskLink(task.id, notify)}><Copy size={15} /></button>
      {canDelete && <button className="icon-button h-8 w-8 border-transparent hover:text-rose-600" aria-label="Mover para a lixeira" title="Mover para a lixeira" onClick={() => setConfirmTrash(true)}><Trash2 size={15} /></button>}
      <button className="icon-button h-8 w-8 border-transparent" aria-label="Fechar detalhes" onClick={onClose}><X size={17} /></button>
    </div>

    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      {/* Coluna principal */}
      <div className="min-w-0 flex-1 px-5 pb-10 pt-5 sm:px-7 lg:overflow-y-auto">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <StatusPicker variant="pill" value={status} disabled={!editable} onChange={s => set({ status: s })} />
          <DeadlineBadge state={deadlineState(task)} />
          <SubtaskBadge task={task} /><DependencyBadge task={task} />
          {status === "Done" && task.completed_at && <span className="inline-flex items-center gap-1 text-[12px] text-muted"><CalendarCheck size={13} /> Concluída em {formatDateTime(task.completed_at)}</span>}
          <span className="ml-auto"><TimerBar taskId={task.id} detail={detail} canEdit={editable} /></span>
        </div>

        <textarea value={title} rows={1} disabled={!editable} aria-label="Título da tarefa" maxLength={240}
          onChange={e => setTitle(e.target.value.replace(/\n/g, " "))} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void saveText(); } if (e.key === "Escape" && titleDirty) { e.stopPropagation(); setTitle(task.title); } }}
          className="w-full resize-none rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-[22px] font-semibold leading-tight text-navy-950 [field-sizing:content] hover:border-line focus:border-navy-600 focus:outline-none focus:ring-0 disabled:hover:border-transparent" />

        <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-0.5 2xl:grid-cols-2">
          <FieldRow icon={<SlidersHorizontal size={14} />} label="Prioridade"><PriorityPicker value={task.priority} disabled={!editable} onChange={priority => set({ priority })} /></FieldRow>
          <FieldRow icon={<Users size={14} />} label="Responsáveis">
            <AssigneePicker value={task.assignees} disabled={!editable} size={26} onChange={assigneeIds => set({ assigneeIds })}
              emptyLabel={<span className="px-1 text-[12px] text-muted">Atribuir…</span>} />
            {task.assignees.length > 0 && <span className="truncate text-[12px] text-muted">{task.assignees.map(a => a.displayName.split(" ")[0]).join(", ")}</span>}
          </FieldRow>
          <FieldRow icon={<Clock size={14} />} label="Start date"><DatePicker label="Start date" value={start} disabled={!editable} onChange={startDate => set({ startDate })} /></FieldRow>
          <FieldRow icon={<CalendarCheck size={14} />} label="Due date"><DatePicker label="Due date" value={due} disabled={!editable} onChange={dueDate => set({ dueDate })} /></FieldRow>
          <FieldRow icon={<Lock size={14} />} label="Projetos">
            <ProjectPicker value={task.projects.map(p => p.id)} disabled={!editable} onChange={projectIds => set({ projectIds })}>
              {task.projects.length ? <span className="flex flex-wrap gap-1">{task.projects.map(p => <ProjectChip key={p.id} id={p.id} name={p.name} restricted={projects.find(x => x.id === p.id)?.isRestricted} />)}</span> : <span className="text-[12px] text-muted">Sem projeto · adicionar</span>}
            </ProjectPicker>
          </FieldRow>
          <FieldRow icon={<Tag size={14} />} label="Etiquetas">
            {detail ? <TagsField taskId={task.id} detail={detail} canEdit={editable} /> : <Spinner size={14} />}
          </FieldRow>
          <FieldRow icon={<UserRound size={14} />} label="Criador">
            <span className="text-[12px]">{detail ? memberName(detail.task.created_by) ?? "Membro do workspace" : "—"}</span>
          </FieldRow>
          <FieldRow icon={<GitBranch size={14} />} label="Tarefa mãe"><ParentField task={task} detail={detail} canEdit={editable} /></FieldRow>
          <FieldRow icon={<Repeat size={14} />} label="Recorrência"><RecurrenceField task={task} canEdit={editable} /></FieldRow>
          <FieldRow icon={<Rocket size={14} />} label="Sprint"><SprintField task={task} editable={editable} /></FieldRow>
          <FieldRow icon={<Target size={14} />} label="Metas"><TaskGoalsField task={task} /></FieldRow>
        </div>
        {start && due && start > due && <p className="mt-2 flex items-center gap-1.5 text-[12px] text-amber-700"><AlertTriangle size={13} /> A Start date é posterior à Due date.</p>}

        {/* Descrição */}
        <section className="mt-6">
          <div className="mb-2 flex items-center gap-2"><AlignLeft size={15} className="text-muted" /><h3 className="text-[13px] font-semibold text-navy-950">Descrição</h3>
            {editable && !editingDesc && <button className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] text-muted hover:bg-canvas hover:text-ink" onClick={() => setEditingDesc(true)}><Pencil size={12} /> Editar</button>}
          </div>
          {editingDesc
            ? <SmartTextarea autoFocus rows={8} value={description} onValueChange={setDescription} className="field-input resize-y font-[inherit]"
              placeholder={"Contexto, instruções e critérios de conclusão.\n[] item de checklist"} />
            : <div onClick={() => editable && setEditingDesc(true)} className={`rounded-xl px-3 py-2.5 text-[13px] leading-6 ${editable ? "cursor-text hover:bg-canvas" : ""} ${plainDescription ? "text-ink" : "text-muted"}`}>
              {plainDescription ? <RichText text={plainDescription} /> : (editable ? "Adicionar descrição…" : "Sem descrição.")}
            </div>}
          {editingDesc && <p className="mt-1.5 text-[11px] text-muted">{"Atalhos: “- ” vira tópico •, “1. ” numera, “[] ” cria item de checklist, “->” vira →. Tab recua o tópico."}</p>}
        </section>

        {dirty && <div className="sticky bottom-3 z-10 mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 shadow-card">
          <span className="text-[12px] font-medium text-amber-900">Você tem alterações não salvas no título ou na descrição.</span>
          <div className="flex gap-2"><button className="btn-ghost py-1.5" onClick={discardText}>Descartar</button><button className="btn-primary py-1.5" disabled={saving} onClick={() => void saveText()}>{saving ? "Salvando…" : "Salvar"}</button></div>
        </div>}

        <div className="mt-6 space-y-4">
          {!task.parent_task_id && <SubtasksSection task={task} canEdit={editable} />}

          <DependenciesSection task={task} canEdit={editable} />

          <Checklist task={task} editable={editable} disabled={editingDesc} />

          {detailState === "error" && !detail && <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
            Não foi possível carregar subtarefas, comentários, links e tempo.
            <button className="btn-secondary py-1 text-[12px]" onClick={() => { setDetailState("loading"); void loadDetail(task.id).then(r => setDetailState(r ? "ready" : "error")); }}>Tentar novamente</button>
          </div>}
          {detail ? <LinksSection taskId={task.id} detail={detail} canEdit={editable} /> : detailState === "loading" && <SectionSkeleton />}
          {detail ? <TimeSection taskId={task.id} detail={detail} canEdit={editable} estimateMinutes={extras ? extras.estimateMinutes : undefined} /> : detailState === "loading" && <SectionSkeleton />}

          <CustomFieldsSection task={task} canEdit={editable} onDirtyChange={setFieldsDirty} />

          <p className="pt-2 text-[11px] text-muted">Criada em {formatDateTime(task.created_at)} · Atualizada {formatRelativeTime(task.updated_at)}{mode === "demo" && " · dados demonstrativos"}</p>
        </div>
      </div>

      {/* Painel de atividade */}
      {chatOpen && <aside className="flex min-h-[420px] w-full flex-none flex-col border-t border-line bg-[#fbfbf9] lg:w-[340px] lg:border-l lg:border-t-0" aria-label="Atividade">
        <div role="tablist" className="flex flex-none gap-1 border-b border-line px-4 pt-2">
          {([["comments", "Comentários", MessageSquare], ["activity", "Histórico", History]] as const).map(([id, label, Icon]) =>
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex items-center gap-1.5 border-b-2 px-2 pb-2 pt-1 text-[12px] font-medium ${tab === id ? "border-navy-900 text-navy-950" : "border-transparent text-muted hover:text-ink"}`}>
              <Icon size={13} />{label}{id === "comments" && detail?.comments.length ? <span className="rounded-full bg-slate-200 px-1.5 text-[10px]">{detail.comments.length}</span> : null}
            </button>)}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{tab === "comments" ? <CommentsPanel taskId={task.id} detail={detail} /> : <ActivityList extras={extras} task={task} />}</div>
      </aside>}
    </div>

    <ConfirmDialog open={confirmTrash} danger title="Mover tarefa para a lixeira?" confirmLabel="Mover para a lixeira"
      message={<><p><strong className="font-semibold">{task.title}</strong> sairá de todas as visualizações e projetos associados.</p><p className="mt-2 text-muted">Ela pode ser restaurada da lixeira por 60 dias.</p></>}
      onCancel={() => setConfirmTrash(false)} onConfirm={async () => { setConfirmTrash(false); if (await trashTask(task.id)) onClose(); }} />
  </div>;
}

/** Detalhe da tarefa em painel lateral, controlado pelo parâmetro ?task= da URL. */
export function TaskDetailHost() {
  const { params } = useRoute();
  const { tasks, status } = useWorkspace();
  const taskId = params.get("task");
  const task = tasks.find(t => t.id === taskId);
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  useEffect(() => { setDirty(false); }, [taskId]);
  const requestClose = () => dirty ? setConfirmClose(true) : closeTask();

  return <>
    <Modal open={!!taskId} onClose={requestClose} title={task?.title ?? "Tarefa"} variant="drawer" hideHeader>
      {task ? <TaskDetailBody key={task.id} task={task} onClose={requestClose} registerDirty={setDirty} />
        : status === "loading" ? <div className="flex h-full items-center justify-center"><Spinner label="Carregando tarefa…" /></div>
        : <div className="flex h-full flex-col">
          <div className="flex justify-end border-b border-line px-4 py-2.5"><button className="icon-button h-8 w-8 border-transparent" aria-label="Fechar" onClick={closeTask}><X size={17} /></button></div>
          <EmptyState icon={<AlertTriangle size={22} />} title="Tarefa não encontrada" description="Ela pode ter sido movida para a lixeira, pertencer a um projeto restrito ou o link pode estar incorreto." action={<button className="btn-secondary" onClick={closeTask}>Voltar</button>} />
        </div>}
    </Modal>
    <ConfirmDialog open={confirmClose} title="Descartar alterações?" message="O título ou a descrição foram editados e ainda não foram salvos." confirmLabel="Descartar" danger
      onCancel={() => setConfirmClose(false)} onConfirm={() => { setConfirmClose(false); setDirty(false); closeTask(); }} />
  </>;
}
