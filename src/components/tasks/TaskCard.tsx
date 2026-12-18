import { useRef, useState } from "react";
import { CheckSquare, Copy, ExternalLink, GitBranch, MessageSquare, MoreHorizontal, Trash2 } from "lucide-react";
import type { TaskSummary } from "../../lib/api/contracts";
import { openTask } from "../../app/router";
import { useWorkspace } from "../../app/workspace";
import { DependencyBadge, SubtaskBadge } from "./relations";
import { normalizeDate } from "../../utils/dates";
import { checklistProgress } from "../../utils/checklist";
import { deadlineState, effectiveStatus } from "../../utils/tasks";
import { STATUS_ORDER, projectColor } from "../../utils/tokens";
import { DueLabel, ProjectChip, StatusDot } from "../ui/atoms";
import { MenuDivider, MenuItem, MenuLabel, Popover } from "../ui/Popover";
import { AssigneePicker, PriorityPicker } from "./pickers";
import { useToast } from "../ui/Toast";

export function copyTaskLink(id: string, notify: ReturnType<typeof useToast>["notify"]) {
  const url = `${window.location.origin}${window.location.pathname}#/tasks?task=${encodeURIComponent(id)}`;
  void navigator.clipboard?.writeText(url).then(() => notify("success", "Link da tarefa copiado."), () => notify("error", "Não foi possível copiar o link."));
}

export function TaskActionsMenu({ task, onTrash }: { task: TaskSummary; onTrash(): void }) {
  const { updateTask, canEditTask } = useWorkspace();
  const { notify } = useToast();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const editable = canEditTask(task);
  const status = effectiveStatus(task);
  return <>
    <button ref={anchor} type="button" aria-label="Ações da tarefa" onClick={e => { e.stopPropagation(); setOpen(o => !o); }}
      className="rounded-md p-1 text-muted opacity-100 transition hover:bg-slate-100 hover:text-ink focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 data-[open=true]:opacity-100" data-open={open}>
      <MoreHorizontal size={16} />
    </button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={220} align="end">
      <MenuItem icon={<ExternalLink size={14} />} onClick={() => { setOpen(false); openTask(task.id); }}>Abrir detalhes</MenuItem>
      <MenuItem icon={<Copy size={14} />} onClick={() => { setOpen(false); copyTaskLink(task.id, notify); }}>Copiar link</MenuItem>
      {editable && <>
        <MenuDivider /><MenuLabel>Mover para</MenuLabel>
        {STATUS_ORDER.filter(s => s !== status).map(s => <MenuItem key={s} icon={<StatusDot status={s} size={8} />} onClick={() => { setOpen(false); void updateTask(task.id, { status: s }, { silent: true }); }}>{s}</MenuItem>)}
        <MenuDivider />
        <MenuItem danger icon={<Trash2 size={14} />} onClick={() => { setOpen(false); onTrash(); }}>Mover para a lixeira</MenuItem>
      </>}
    </Popover>
  </>;
}

export function TaskCard({ task, onTrash, dragging, onDragStart, onDragEnd }: { task: TaskSummary; onTrash(): void; dragging?: boolean; onDragStart?(): void; onDragEnd?(): void }) {
  const { updateTask, canEditTask, details } = useWorkspace();
  const editable = canEditTask(task);
  const due = normalizeDate(task.due_date);
  const state = deadlineState(task);
  const checklist = checklistProgress(task.description);
  const detail = details[task.id];
  const done = effectiveStatus(task) === "Done";

  return <article draggable={editable} onDragStart={e => { e.dataTransfer.setData("text/task-id", task.id); e.dataTransfer.effectAllowed = "move"; onDragStart?.(); }} onDragEnd={onDragEnd}
    onClick={() => openTask(task.id)} onKeyDown={e => { if (e.key === "Enter" && e.target === e.currentTarget) openTask(task.id); }} tabIndex={0}
    aria-label={`Tarefa: ${task.title}`}
    style={task.projects[0] ? { boxShadow: `inset 3px 0 0 ${projectColor(task.projects[0].id)}, 0 1px 2px rgba(24,44,60,.06)` } : undefined}
    className={`group cursor-pointer rounded-xl border border-[#e9eae6] bg-white p-3 pl-3.5 shadow-card transition hover:-translate-y-px hover:border-slate-300 hover:shadow-md focus-visible:border-navy-600 ${dragging ? "opacity-40" : ""} ${editable ? "active:cursor-grabbing" : ""}`}>
    {(task.parent_task_id || task.dependency_total > 0) && <div className="-mt-0.5 mb-1.5 flex items-center justify-end gap-1">
      <SubtaskBadge task={task} compact /><DependencyBadge task={task} compact />
    </div>}
    <div className="flex items-start gap-2">
      <h4 className={`flex-1 text-[13px] font-medium leading-5 ${done ? "text-muted line-through decoration-slate-300" : "text-ink"}`}>{task.title}</h4>
      <TaskActionsMenu task={task} onTrash={onTrash} />
    </div>
    {task.parent_title && <p className="mt-0.5 truncate text-[11px] text-muted" title={`Subtarefa de “${task.parent_title}”`}>↳ {task.parent_title}</p>}
    {task.projects.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{task.projects.map(p => <ProjectChip key={p.id} id={p.id} name={p.name} />)}</div>}
    {(checklist.total > 0 || task.subtask_total > 0 || (detail && detail.comments.length > 0)) && <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted">
      {task.subtask_total > 0 && <span className="inline-flex items-center gap-1 font-medium" style={{ color: task.subtask_done === task.subtask_total ? "#2f9e7a" : "#7b68d4" }} title="Subtarefas concluídas"><GitBranch size={12} />{task.subtask_done}/{task.subtask_total}</span>}
      {checklist.total > 0 && <span className="inline-flex items-center gap-1" title="Checklist"><CheckSquare size={12} />{checklist.done}/{checklist.total}</span>}
      {detail && detail.comments.length > 0 && <span className="inline-flex items-center gap-1" title="Comentários"><MessageSquare size={12} />{detail.comments.length}</span>}
    </div>}
    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/80 pt-2" onClick={e => e.stopPropagation()}>
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <PriorityPicker compact value={task.priority} disabled={!editable} showLabel={task.priority !== "None"} onChange={priority => void updateTask(task.id, { priority }, { silent: true })} />
        <DueLabel date={due} state={state} compact />
      </div>
      <span className="flex-none"><AssigneePicker value={task.assignees} disabled={!editable} size={22} onChange={assigneeIds => void updateTask(task.id, { assigneeIds }, { silent: true })} /></span>
    </div>
  </article>;
}
