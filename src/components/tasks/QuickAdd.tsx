import { useState } from "react";
import { CornerDownLeft, Plus } from "lucide-react";
import type { CreateTaskInput, TaskStatus } from "../../lib/api/contracts";
import { useWorkspace } from "../../app/workspace";
import { normalizeTaskTitle } from "../../lib/tasks/rules";

export interface TaskScope { projectId?: string; assigneeId?: string }

export function scopeDefaults(scope: TaskScope): Pick<CreateTaskInput, "projectIds" | "assigneeIds"> {
  return { projectIds: scope.projectId ? [scope.projectId] : [], assigneeIds: scope.assigneeId ? [scope.assigneeId] : [] };
}

/** Criação rápida inline (D-085): título + Enter. Status do contexto e prioridade None. */
export function QuickAdd({ status, scope, dueDate, label = "Adicionar tarefa", compact }: { status: TaskStatus; scope: TaskScope; dueDate?: string; label?: string; compact?: boolean }) {
  const { createTask, canCreateTask } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  if (!canCreateTask) return null;

  async function submit() {
    const clean = normalizeTaskTitle(title);
    if (!clean || busy) return;
    setBusy(true);
    const id = await createTask({ title: clean, status, priority: "None", dueDate: dueDate ?? null, ...scopeDefaults(scope) });
    setBusy(false);
    if (id) setTitle("");
  }

  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className={`flex w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] text-muted transition hover:bg-white hover:text-ink ${compact ? "py-1" : "py-2"}`}>
      <Plus size={14} /> {label}
    </button>;
  }
  return <div className="rounded-xl border border-navy-600/40 bg-white p-2 shadow-card">
    <input autoFocus value={title} disabled={busy} onChange={e => setTitle(e.target.value)} placeholder="Título da tarefa"
      onKeyDown={e => { if (e.key === "Enter") void submit(); if (e.key === "Escape") { setOpen(false); setTitle(""); } }}
      onBlur={() => { if (!title.trim()) setOpen(false); }}
      className="w-full border-0 bg-transparent px-1 py-1 text-[13px] focus:outline-none focus:ring-0" />
    <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-muted">
      <span>{status} · prioridade None</span>
      <button type="button" disabled={!title.trim() || busy} onMouseDown={e => e.preventDefault()} onClick={() => void submit()} className="inline-flex items-center gap-1 rounded-md bg-navy-900 px-2 py-1 font-medium text-white disabled:opacity-40">
        {busy ? "Salvando…" : <>Salvar <CornerDownLeft size={12} /></>}
      </button>
    </div>
  </div>;
}
