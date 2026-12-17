import { useState } from "react";
import type { TaskStatus, TaskSummary } from "../../lib/api/contracts";
import { useWorkspace } from "../../app/workspace";
import { groupByStatus } from "../../utils/tasks";
import { STATUS_META, STATUS_ORDER } from "../../utils/tokens";
import { StatusDot } from "../ui/atoms";
import { TaskCard } from "./TaskCard";
import { QuickAdd, type TaskScope } from "./QuickAdd";

/** Kanban sempre com os sete status oficiais como colunas (D-105). */
export function BoardView({ tasks, scope, onTrash }: { tasks: TaskSummary[]; scope: TaskScope; onTrash(task: TaskSummary): void }) {
  const { updateTask } = useWorkspace();
  const groups = groupByStatus(tasks);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);

  function drop(status: TaskStatus, e: React.DragEvent) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/task-id") || dragId;
    setOver(null); setDragId(null);
    const task = tasks.find(t => t.id === id);
    if (task && task.status !== status) void updateTask(task.id, { status }, { silent: true });
  }

  return <div className="scroll-thin flex h-full snap-x gap-3 overflow-x-auto px-4 pb-6 pt-4 md:px-8">
    {STATUS_ORDER.map(status => {
      const items = groups[status];
      const meta = STATUS_META[status];
      return <section key={status} aria-label={`Coluna ${status}`}
        onDragOver={e => { if (dragId) { e.preventDefault(); setOver(status); } }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
        onDrop={e => drop(status, e)}
        className={`flex w-[272px] flex-none snap-start flex-col rounded-2xl border p-2 transition ${over === status ? "border-navy-600/50 bg-navy-50" : "border-transparent bg-[#eeefea]"}`}>
        <header className="sticky top-0 flex items-center gap-2 px-1.5 pb-2 pt-1">
          <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold" style={{ background: meta.soft, color: meta.text }}>
            <StatusDot status={status} size={7} />{status}
          </span>
          <span className="text-[12px] font-medium tabular-nums text-muted">{items.length}</span>
        </header>
        <div className="flex flex-1 flex-col gap-2">
          {items.map(task => <TaskCard key={task.id} task={task} dragging={dragId === task.id}
            onDragStart={() => setDragId(task.id)} onDragEnd={() => { setDragId(null); setOver(null); }} onTrash={() => onTrash(task)} />)}
          {!items.length && <div className="rounded-xl border border-dashed border-slate-300/80 px-3 py-5 text-center text-[11px] leading-4 text-muted">
            {dragId ? "Solte aqui" : meta.hint}
          </div>}
          <QuickAdd status={status} scope={scope} />
        </div>
      </section>;
    })}
  </div>;
}
