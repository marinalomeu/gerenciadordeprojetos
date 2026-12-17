import { useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { TaskSummary } from "../../lib/api/contracts";
import { usePlanning } from "../../app/planning";
import { openGoal } from "../../app/router";
import { formatShort } from "../../utils/dates";
import { MenuDivider, MenuItem, MenuLabel, Popover } from "../ui/Popover";

/** Campo "Sprint" do detalhe da tarefa. */
export function SprintField({ task, editable }: { task: TaskSummary; editable: boolean }) {
  const { available, sprints, sprintOf, sprintsOf, setTaskSprint } = usePlanning();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  if (!available) return <span className="text-[12px] text-muted">Carregando…</span>;
  const current = sprintOf(task.id);
  const past = sprintsOf(task.id).filter(s => s.state === "closed");
  const options = sprints.filter(s => s.state !== "closed").sort((a, b) => a.startDate.localeCompare(b.startDate));
  return <span className="flex flex-wrap items-center gap-x-1.5">
    <button ref={anchor} disabled={!editable} onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[13px] hover:bg-slate-100 disabled:hover:bg-transparent">
      {current ? <span>{current.name}</span> : <span className="text-muted">Sem sprint</span>}
      {editable && <ChevronDown size={13} className="text-muted" />}
    </button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={240}>
      <MenuLabel>Mover para</MenuLabel>
      {options.map(s => <MenuItem key={s.id} active={current?.id === s.id} icon={current?.id === s.id ? <Check size={14} /> : <span className="w-3.5" />}
        onClick={() => { setTaskSprint([task.id], s.id); setOpen(false); }}>
        <span className="flex-1">{s.name}</span><span className="text-[11px] text-muted">{s.state === "active" ? "Ativo" : formatShort(s.startDate)}</span>
      </MenuItem>)}
      <MenuDivider />
      <MenuItem icon={!current ? <Check size={14} /> : <span className="w-3.5" />} onClick={() => { setTaskSprint([task.id], null); setOpen(false); }}>Sem sprint (backlog)</MenuItem>
      {past.length > 0 && <p className="border-t border-line px-3 py-2 text-[11px] text-muted">Os sprints encerrados ({past.map(s => s.name).join(", ")}) continuam no histórico da tarefa.</p>}
    </Popover>
    {past.length > 0 && <span className="text-[11px] text-muted" title="Sprints encerrados em que esta tarefa também esteve">também em {past.map(s => s.name).join(", ")}</span>}
  </span>;
}

/** Metas cujo resultado-chave inclui esta tarefa. */
export function TaskGoalsField({ task }: { task: TaskSummary }) {
  const { available, goals } = usePlanning();
  if (!available) return <span className="text-[12px] text-muted">Carregando…</span>;
  const linked = goals.filter(g => g.keyResults.some(kr => kr.type === "tasks" && kr.taskIds.includes(task.id)));
  if (!linked.length) return <span className="px-1.5 text-[12px] text-muted">Nenhuma meta vinculada</span>;
  return <span className="flex flex-wrap gap-1">{linked.map(g => <button key={g.id} onClick={() => openGoal(g.id)} className="max-w-[220px] truncate rounded-md bg-navy-50 px-1.5 py-0.5 text-[11px] font-medium text-navy-800 hover:underline">{g.title}</button>)}</span>;
}
