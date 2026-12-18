import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Lock } from "lucide-react";
import type { CreateTaskInput, TaskPriority, TaskStatus } from "../../lib/api/contracts";
import { openTask } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { normalizeTaskTitle } from "../../lib/tasks/rules";
import { PRIORITY_ORDER, STATUS_ORDER, projectColor } from "../../utils/tokens";
import { AvatarStack, PriorityFlag, ProjectChip, StatusDot } from "../ui/atoms";
import { ConfirmDialog, Modal } from "../ui/Modal";
import { Popover } from "../ui/Popover";
import { AssigneeList, MAX_ASSIGNEES, ProjectList } from "./pickers";
import { SmartTextarea } from "../ui/SmartText";

export interface CreateDefaults { status?: TaskStatus; priority?: TaskPriority; dueDate?: string | null; startDate?: string | null; projectIds?: string[]; assigneeIds?: string[]; lockedProjectId?: string }

interface Ctx { openCreate(defaults?: CreateDefaults): void }
const CreateContext = createContext<Ctx | null>(null);

export function useTaskCreator() {
  const ctx = useContext(CreateContext);
  if (!ctx) throw new Error("useTaskCreator fora do provider");
  return ctx;
}

export function TaskCreatorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; defaults: CreateDefaults; key: number }>({ open: false, defaults: {}, key: 0 });
  const openCreate = useCallback((defaults: CreateDefaults = {}) => setState(s => ({ open: true, defaults, key: s.key + 1 })), []);
  const value = useMemo(() => ({ openCreate }), [openCreate]);
  return <CreateContext.Provider value={value}>
    {children}
    {state.open && <TaskCreateModal key={state.key} defaults={state.defaults} onClose={() => setState(s => ({ ...s, open: false }))} />}
  </CreateContext.Provider>;
}

function FieldMenu({ label, display, children, width = 260 }: { label: string; display: ReactNode; children: ReactNode; width?: number }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return <div>
    <span className="field-label">{label}</span>
    <button ref={anchor} type="button" onClick={() => setOpen(o => !o)} className="field-input flex items-center justify-between gap-2 text-left">
      <span className="min-w-0 flex-1 truncate">{display}</span><ChevronDown size={14} className="flex-none text-muted" />
    </button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={width}>{children}</Popover>
  </div>;
}

/** Formulário completo de criação (D-085/D-086/D-087): título, status e prioridade obrigatórios. */
function TaskCreateModal({ defaults, onClose }: { defaults: CreateDefaults; onClose(): void }) {
  const { createTask, members } = useWorkspace();
  const initial = useMemo(() => ({
    title: "", description: "", status: defaults.status ?? "To do" as TaskStatus, priority: defaults.priority ?? "None" as TaskPriority,
    startDate: defaults.startDate ?? "", dueDate: defaults.dueDate ?? "",
    projectIds: defaults.projectIds ?? (defaults.lockedProjectId ? [defaults.lockedProjectId] : []), assigneeIds: (defaults.assigneeIds ?? []).slice(0, MAX_ASSIGNEES)
  }), [defaults]);
  const [form, setForm] = useState(initial);
  const [more, setMore] = useState(!!(defaults.dueDate || defaults.startDate));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [createAnother, setCreateAnother] = useState(false);
  const { projects } = useWorkspace();

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const titleError = touched && !normalizeTaskTitle(form.title) ? "Informe um título para a tarefa." : form.title.length > 240 ? "Máximo de 240 caracteres." : null;
  const dateError = form.startDate && form.dueDate && form.startDate > form.dueDate ? "A Start date é posterior à Due date." : null;
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm(f => ({ ...f, [key]: value }));
  const requestClose = () => dirty ? setConfirmDiscard(true) : onClose();

  async function submit(openAfter: boolean) {
    setTouched(true);
    const title = normalizeTaskTitle(form.title);
    if (!title || form.title.length > 240) return;
    setBusy(true);
    const input: CreateTaskInput = {
      title, status: form.status, priority: form.priority, description: form.description.trim() || null,
      startDate: form.startDate || null, dueDate: form.dueDate || null, projectIds: form.projectIds, assigneeIds: form.assigneeIds
    };
    const id = await createTask(input);
    setBusy(false);
    if (!id) return;
    if (createAnother) { setForm({ ...initial, projectIds: form.projectIds, status: form.status }); setTouched(false); return; }
    onClose();
    if (openAfter) openTask(id);
  }

  const assignees = members.filter(m => form.assigneeIds.includes(m.id));
  const selectedProjects = projects.filter(p => form.projectIds.includes(p.id));

  return <>
    <Modal open onClose={requestClose} title="Nova tarefa" size="md"
      footer={<>
        <label className="mr-auto flex items-center gap-2 text-[12px] text-muted"><input type="checkbox" className="rounded border-slate-300 text-navy-800 focus:ring-navy-600" checked={createAnother} onChange={e => setCreateAnother(e.target.checked)} />Criar outra em seguida</label>
        <button type="button" className="btn-ghost" onClick={requestClose}>Cancelar</button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => void submit(true)}>Criar e abrir</button>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void submit(false)}>{busy ? "Criando…" : "Criar tarefa"}</button>
      </>}>
      <form className="space-y-4 px-5 py-5 sm:px-6" onSubmit={e => { e.preventDefault(); void submit(false); }}>
        <div>
          <label htmlFor="new-title" className="field-label">Título <span className="text-rose-600">*</span></label>
          <input id="new-title" data-autofocus autoFocus value={form.title} maxLength={260} onBlur={() => { if (form.title) setTouched(true); }} onChange={e => set("title", e.target.value)}
            placeholder="O que precisa ser feito?" aria-invalid={!!titleError} aria-describedby={titleError ? "title-error" : undefined}
            className={`field-input min-h-[42px] text-[15px] font-medium ${titleError ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15" : ""}`} />
          {titleError && <p id="title-error" className="mt-1 text-[12px] text-rose-600">{titleError}</p>}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldMenu label="Status *" display={<span className="inline-flex items-center gap-2"><StatusDot status={form.status} />{form.status}</span>} width={220}>
            {STATUS_ORDER.map(s => <button key={s} type="button" onClick={() => set("status", s)} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] hover:bg-canvas ${s === form.status ? "bg-accent/60 font-medium" : ""}`}><StatusDot status={s} />{s}</button>)}
          </FieldMenu>
          <FieldMenu label="Prioridade *" display={<PriorityFlag priority={form.priority} />} width={200}>
            {PRIORITY_ORDER.map(p => <button key={p} type="button" onClick={() => set("priority", p)} className={`flex w-full items-center rounded-lg px-2.5 py-2 hover:bg-canvas ${p === form.priority ? "bg-accent/60" : ""}`}><PriorityFlag priority={p} /></button>)}
          </FieldMenu>
        </div>

        <button type="button" onClick={() => setMore(m => !m)} aria-expanded={more} className="flex items-center gap-1.5 text-[12px] font-medium text-navy-800 hover:underline">
          <ChevronDown size={14} className={`transition ${more ? "" : "-rotate-90"}`} /> {more ? "Ocultar campos opcionais" : "Mais campos (descrição, datas, responsáveis, projetos)"}
        </button>

        {more && <div className="space-y-4 animate-fade">
          <div>
            <label htmlFor="new-desc" className="field-label">Descrição</label>
            <SmartTextarea id="new-desc" rows={4} value={form.description} onValueChange={v => set("description", v)} className="field-input resize-y"
              placeholder={"Contexto, instruções e critérios de conclusão.\nUse \"- [ ] item\" para criar um checklist."} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block"><span className="field-label">Start date</span><input type="date" className="field-input" value={form.startDate} onChange={e => set("startDate", e.target.value)} /></label>
            <label className="block"><span className="field-label">Due date</span><input type="date" className="field-input" value={form.dueDate} onChange={e => set("dueDate", e.target.value)} /></label>
          </div>
          {dateError && <p className="-mt-2 text-[12px] text-amber-700">{dateError} Você ainda pode salvar.</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldMenu label={`Responsáveis (até ${MAX_ASSIGNEES})`} display={assignees.length ? <span className="inline-flex items-center gap-2"><AvatarStack people={assignees} size={20} /><span className="truncate">{assignees.map(a => a.displayName.split(" ")[0]).join(", ")}</span></span> : <span className="text-muted">Ninguém</span>}>
              <AssigneeList value={assignees} onChange={ids => set("assigneeIds", ids)} />
            </FieldMenu>
            <FieldMenu label="Projetos" display={selectedProjects.length ? <span className="inline-flex flex-wrap gap-1">{selectedProjects.map(p => <ProjectChip key={p.id} id={p.id} name={p.name} />)}</span> : <span className="text-muted">Sem projeto (tarefa independente)</span>}>
              <ProjectList value={form.projectIds} onChange={ids => set("projectIds", ids)} lockedId={defaults.lockedProjectId} />
            </FieldMenu>
          </div>
          {defaults.lockedProjectId && <p className="flex items-center gap-1.5 text-[12px] text-muted"><Lock size={12} /> Criada dentro de <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-[2px]" style={{ background: projectColor(defaults.lockedProjectId) }} />{projects.find(p => p.id === defaults.lockedProjectId)?.name}</span>; o projeto é associado automaticamente.</p>}
          <p className="text-[11px] text-muted">Etiquetas, subtarefas, recorrência, dependências e estimativa ficam disponíveis no detalhe da tarefa conforme as APIs forem publicadas.</p>
        </div>}
      </form>
    </Modal>
    <ConfirmDialog open={confirmDiscard} title="Descartar tarefa?" message="As informações preenchidas serão perdidas." confirmLabel="Descartar" danger
      onCancel={() => setConfirmDiscard(false)} onConfirm={() => { setConfirmDiscard(false); onClose(); }} />
  </>;
}
