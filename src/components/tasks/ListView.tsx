import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Columns3, CornerDownRight, Eye, EyeOff, Pencil, RotateCcw } from "lucide-react";
import type { TaskStatus, TaskSummary } from "../../lib/api/contracts";
import { openTask } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { formatShort, normalizeDate } from "../../utils/dates";
import { normalizeTaskTitle } from "../../lib/tasks/rules";
import { deadlineState, effectiveStatus, groupByStatus, isClosed } from "../../utils/tasks";
import { STATUS_META, STATUS_ORDER } from "../../utils/tokens";
import { Avatar, DueLabel, ProjectChip, StatusDot } from "../ui/atoms";
import { MenuLabel, Popover } from "../ui/Popover";
import { AssigneePicker, DatePicker, PriorityPicker, ProjectPicker, StatusPicker } from "./pickers";
import { QuickAdd, type TaskScope } from "./QuickAdd";
import { TaskActionsMenu } from "./TaskCard";
import { DependencyBadge, SubtaskBadge } from "./relations";

type ColumnId = "status" | "priority" | "assignees" | "due" | "projects" | "tags" | "creator" | "start" | "created";
interface ColumnDef { id: ColumnId; label: string; width: string }

const COLUMNS: Record<ColumnId, ColumnDef> = {
  status: { id: "status", label: "Status", width: "128px" },
  priority: { id: "priority", label: "Prioridade", width: "112px" },
  assignees: { id: "assignees", label: "Responsáveis", width: "120px" },
  due: { id: "due", label: "Due date", width: "136px" },
  projects: { id: "projects", label: "Projetos", width: "200px" },
  tags: { id: "tags", label: "Etiquetas", width: "150px" },
  creator: { id: "creator", label: "Criador", width: "130px" },
  start: { id: "start", label: "Start date", width: "136px" },
  created: { id: "created", label: "Criada em", width: "110px" }
};
// Colunas padrão (D-111) seguidas das opcionais, ocultas por padrão.
const DEFAULT_LAYOUT: { id: ColumnId; visible: boolean }[] = [
  ...(["status", "priority", "assignees", "due", "projects", "tags", "creator"] as ColumnId[]).map(id => ({ id, visible: true })),
  { id: "start", visible: false }, { id: "created", visible: false }
];
const STORAGE_KEY = "valor.ui.list-columns.v1";

/** Preferência de layout guardada apenas neste navegador (não é dado do workspace). */
function useColumnLayout() {
  const [layout, setLayout] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as typeof DEFAULT_LAYOUT | null;
      if (saved && saved.every(c => c.id in COLUMNS) && saved.length === DEFAULT_LAYOUT.length) return saved;
    } catch { /* ignora preferências inválidas */ }
    return DEFAULT_LAYOUT;
  });
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(layout)); } catch { /* sem armazenamento */ } }, [layout]);
  return [layout, setLayout] as const;
}

function ColumnsMenu({ layout, setLayout }: { layout: typeof DEFAULT_LAYOUT; setLayout(l: typeof DEFAULT_LAYOUT): void }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const move = (index: number, delta: number) => {
    const next = [...layout];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setLayout(next);
  };
  return <>
    <button ref={anchor} className="chip-button" onClick={() => setOpen(o => !o)} aria-label="Personalizar colunas"><Columns3 size={14} /> Colunas</button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={270} align="end">
      <MenuLabel>Colunas da lista</MenuLabel>
      <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-muted">Título <span className="text-[11px]">(fixa)</span></div>
      {layout.map((col, index) => <div key={col.id} className="flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-canvas">
        <button className="rounded p-1 text-muted hover:text-ink" aria-label={col.visible ? `Ocultar ${COLUMNS[col.id].label}` : `Exibir ${COLUMNS[col.id].label}`}
          onClick={() => setLayout(layout.map(c => c.id === col.id ? { ...c, visible: !c.visible } : c))}>
          {col.visible ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
        <span className={`flex-1 text-[13px] ${col.visible ? "text-ink" : "text-muted"}`}>{COLUMNS[col.id].label}</span>
        <button disabled={index === 0} onClick={() => move(index, -1)} aria-label="Mover para cima" className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"><ArrowUp size={13} /></button>
        <button disabled={index === layout.length - 1} onClick={() => move(index, 1)} aria-label="Mover para baixo" className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"><ArrowDown size={13} /></button>
      </div>)}
      <button onClick={() => setLayout(DEFAULT_LAYOUT)} className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] text-muted hover:bg-canvas hover:text-ink"><RotateCcw size={13} /> Restaurar padrão</button>
      <p className="px-2.5 pb-1 text-[11px] text-muted">Preferência salva neste navegador.</p>
    </Popover>
  </>;
}

function InlineTitle({ task, editable }: { task: TaskSummary; editable: boolean }) {
  const { updateTask } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(task.title);
  useEffect(() => { if (!editing) setValue(task.title); }, [task.title, editing]);
  const save = () => {
    const clean = normalizeTaskTitle(value);
    setEditing(false);
    if (clean && clean !== task.title) void updateTask(task.id, { title: clean }, { silent: true });
  };
  if (editing) {
    return <input autoFocus value={value} onChange={e => setValue(e.target.value)} onBlur={save} onClick={e => e.stopPropagation()}
      onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") { setValue(task.title); setEditing(false); } }}
      className="field-input min-h-[30px] py-0" aria-label="Editar título" />;
  }
  return <div className="flex min-w-0 items-center gap-1.5">
    <button onClick={() => openTask(task.id)} className={`truncate text-left text-[13px] font-medium hover:text-navy-800 hover:underline ${isClosed(task) ? "text-muted" : "text-ink"}`}>{task.title}</button>
    {editable && <button aria-label="Renomear" onClick={e => { e.stopPropagation(); setEditing(true); }} className="flex-none rounded p-0.5 text-muted opacity-0 hover:bg-slate-100 group-hover:opacity-100 focus:opacity-100"><Pencil size={12} /></button>}
  </div>;
}

function Cell({ children, width }: { children: ReactNode; width: string }) {
  return <div className="flex flex-none items-center px-2" style={{ width }}>{children}</div>;
}

function TaskRow({ task, columns, onTrash, nested }: { task: TaskSummary; columns: ColumnDef[]; onTrash(): void; nested?: boolean }) {
  const { updateTask, canEditTask, details, memberName } = useWorkspace();
  const editable = canEditTask(task);
  const detail = details[task.id];
  const creatorId = detail?.task.created_by;
  const creatorName = memberName(creatorId);
  const due = normalizeDate(task.due_date);
  const set = (input: Parameters<typeof updateTask>[1]) => void updateTask(task.id, input, { silent: true });

  const render = (col: ColumnDef): ReactNode => {
    switch (col.id) {
      case "status": return <StatusPicker value={effectiveStatus(task)} disabled={!editable} onChange={status => set({ status })} />;
      case "priority": return <PriorityPicker value={task.priority} disabled={!editable} onChange={priority => set({ priority })} />;
      case "assignees": return <AssigneePicker value={task.assignees} disabled={!editable} onChange={assigneeIds => set({ assigneeIds })} />;
      case "due": return <DatePicker label="Due date" value={due} disabled={!editable} onChange={dueDate => set({ dueDate })}>{due ? <DueLabel date={due} state={deadlineState(task)} /> : undefined}</DatePicker>;
      case "start": return <DatePicker label="Start date" value={normalizeDate(task.start_date)} disabled={!editable} onChange={startDate => set({ startDate })} />;
      case "projects": return <ProjectPicker value={task.projects.map(p => p.id)} disabled={!editable} onChange={projectIds => set({ projectIds })}>
        {task.projects.length ? <span className="flex flex-wrap gap-1">{task.projects.map(p => <ProjectChip key={p.id} id={p.id} name={p.name} />)}</span> : <span className="text-[12px] text-muted">Sem projeto</span>}
      </ProjectPicker>;
      case "tags": return detail ? <span className="flex flex-wrap gap-1">{detail.tags.map(t => <span key={t.id} className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white" style={{ background: t.color }}>{t.name}</span>)}{!detail.tags.length && <span className="text-[12px] text-muted">—</span>}</span> : <span className="text-[12px] text-slate-400" title="Carregando detalhes">…</span>;
      case "creator": return creatorId ? <span className="flex items-center gap-1.5 truncate text-[12px]"><Avatar id={creatorId} name={creatorName ?? "?"} size={20} />{creatorName ? creatorName.split(" ")[0] : "Membro"}</span> : <span className="text-[12px] text-slate-400" title="Carregando detalhes">…</span>;
      case "created": return <span className="text-[12px] text-muted">{formatShort(normalizeDate(task.created_at) ?? "")}</span>;
    }
  };

  return <div role="row" className={`group flex min-h-[44px] items-center border-b border-line/70 transition hover:bg-[#fafbf9] ${nested ? "bg-[#fcfcfa]" : "bg-white"}`}>
    <div className={`sticky left-0 z-[1] flex min-w-[320px] flex-1 items-center gap-2 bg-inherit py-1.5 pr-2 ${nested ? "pl-9 md:pl-10" : "pl-4 md:pl-5"}`}>
      {nested && <CornerDownRight size={13} className="flex-none text-[#7b68d4]" />}
      <StatusDot status={effectiveStatus(task)} size={9} />
      <div className="min-w-0 flex-1"><InlineTitle task={task} editable={editable} /></div>
      {!nested && <SubtaskBadge task={task} compact />}
      <DependencyBadge task={task} compact />
      {task.subtask_total > 0 && <span className="flex-none text-[11px] font-medium tabular-nums text-[#7b68d4]" title="Subtarefas concluídas">{task.subtask_done}/{task.subtask_total}</span>}
      <TaskActionsMenu task={task} onTrash={onTrash} />
    </div>
    {columns.map(col => <Cell key={col.id} width={col.width}>{render(col)}</Cell>)}
  </div>;
}

/** List View: sempre agrupada por status (D-112), colunas personalizáveis e edição inline. */
export function ListView({ tasks, scope, onTrash }: { tasks: TaskSummary[]; scope: TaskScope; onTrash(task: TaskSummary): void }) {
  const { ensureDetails } = useWorkspace();
  const [layout, setLayout] = useColumnLayout();
  const [collapsed, setCollapsed] = useState<Set<TaskStatus>>(new Set());
  const columns = layout.filter(c => c.visible).map(c => COLUMNS[c.id]);
  const groups = groupByStatus(tasks);
  const [showSubtasks, setShowSubtasks] = useState(true);
  const needsDetails = columns.some(c => c.id === "tags" || c.id === "creator");
  const idsKey = tasks.slice(0, 100).map(t => t.id).join(",");
  // Etiquetas e criador vêm de GET /api/tasks/:id: carrega sob demanda, só quando a coluna está ativa.
  useEffect(() => { if (needsDetails && idsKey) void ensureDetails(idsKey.split(",")); }, [needsDetails, idsKey, ensureDetails]);
  const subtaskCount = tasks.filter(t => t.parent_task_id).length;

  return <div className="px-4 pb-8 pt-4 md:px-8">
    <div className="mb-3 flex items-center justify-between gap-2">
      <p className="text-[12px] text-muted">{tasks.length} tarefa{tasks.length === 1 ? "" : "s"}{subtaskCount ? ` · ${subtaskCount} subtarefa${subtaskCount === 1 ? "" : "s"}${showSubtasks ? "" : " ocultas"}` : ""}</p>
      <div className="flex items-center gap-2">
        <button className="chip-button" data-active={showSubtasks} aria-pressed={showSubtasks} onClick={() => setShowSubtasks(v => !v)}><CornerDownRight size={13} /> Subtarefas</button>
        <ColumnsMenu layout={layout} setLayout={setLayout} /></div>
    </div>
    <div className="card overflow-hidden">
      <div className="scroll-thin overflow-x-auto" role="table" aria-label="Lista de tarefas">
        <div className="min-w-max">
          <div role="row" className="sticky top-0 z-[2] flex h-9 items-center border-b border-line bg-canvas/80 text-[11px] font-semibold uppercase tracking-wide text-muted">
            <div className="sticky left-0 min-w-[320px] flex-1 bg-[#f7f7f4] pl-4 md:pl-5">Tarefa</div>
            {columns.map(col => <div key={col.id} className="flex-none px-2" style={{ width: col.width }}>{col.label}</div>)}
          </div>
          {STATUS_ORDER.map(status => {
            // Subtarefas aparecem logo abaixo da tarefa mãe quando ambas estão no mesmo grupo.
            const all = groups[status].filter(t => showSubtasks || !t.parent_task_id);
            const inGroup = new Set(all.map(t => t.id));
            const items = all.filter(t => !t.parent_task_id || !inGroup.has(t.parent_task_id));
            const isCollapsed = collapsed.has(status);
            return <div key={status} role="rowgroup">
              <div className="flex h-10 items-center gap-2 border-b border-line/70 bg-white pl-3 md:pl-4">
                <button onClick={() => setCollapsed(prev => { const next = new Set(prev); if (next.has(status)) next.delete(status); else next.add(status); return next; })}
                  aria-expanded={!isCollapsed} className="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-canvas">
                  <ChevronRight size={14} className={`text-muted transition ${isCollapsed ? "" : "rotate-90"}`} />
                  <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold" style={{ background: STATUS_META[status].soft, color: STATUS_META[status].text }}><StatusDot status={status} size={7} />{status}</span>
                  <span className="text-[12px] tabular-nums text-muted">{all.length}</span>
                </button>
              </div>
              {!isCollapsed && <>
                {items.map(task => <Fragment key={task.id}>
                  <TaskRow task={task} columns={columns} onTrash={() => onTrash(task)} />
                  {all.filter(c => c.parent_task_id === task.id).map(sub => <TaskRow key={sub.id} task={sub} columns={columns} nested onTrash={() => onTrash(sub)} />)}
                </Fragment>)}
                <div className="border-b border-line/70 bg-white py-1 pl-8 pr-3 md:pl-9"><div className="max-w-md"><QuickAdd status={status} scope={scope} compact /></div></div>
              </>}
            </div>;
          })}
        </div>
      </div>
    </div>
  </div>;
}
