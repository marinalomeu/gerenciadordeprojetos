import { useRef, useState, type ReactNode } from "react";
import { Calendar, Check, ChevronDown, Lock, Search, UserPlus, X } from "lucide-react";
import type { TaskPriority, TaskStatus } from "../../lib/api/contracts";
import type { PersonRef } from "../../app/extras";
import { useWorkspace } from "../../app/workspace";
import { PRIORITY_ORDER, STATUS_META, STATUS_ORDER, projectColor } from "../../utils/tokens";
import { addDays, formatRelative, startOfWeek, todayISO } from "../../utils/dates";
import { Avatar, AvatarStack, PriorityFlag, StatusBadge, StatusDot, tint } from "../ui/atoms";
import { MenuItem, MenuLabel, Popover } from "../ui/Popover";

export const MAX_ASSIGNEES = 3;

function useToggle() {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return { anchor, open, setOpen, close: () => setOpen(false) };
}

const triggerBase = "inline-flex items-center gap-1.5 rounded-md transition hover:bg-slate-100 disabled:cursor-default disabled:hover:bg-transparent";

export function StatusPicker({ value, onChange, disabled, variant = "badge" }: { value: TaskStatus; onChange(s: TaskStatus): void; disabled?: boolean; variant?: "badge" | "pill" }) {
  const t = useToggle();
  return <>
    <button ref={t.anchor} type="button" disabled={disabled} aria-haspopup="listbox" aria-label={`Status: ${value}`} onClick={e => { e.stopPropagation(); t.setOpen(o => !o); }}
      className={variant === "pill"
        ? "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition hover:brightness-95 disabled:cursor-default"
        : `${triggerBase} p-0.5`}
      style={variant === "pill" ? { ...tint(STATUS_META[value].color, 1.4), color: STATUS_META[value].text } : undefined}>
      {variant === "pill" ? <><StatusDot status={value} size={8} />{value}{!disabled && <ChevronDown size={14} />}</> : <StatusBadge status={value} />}
    </button>
    <Popover anchor={t.anchor} open={t.open} onClose={t.close} width={220}>
      <MenuLabel>Status</MenuLabel>
      {STATUS_ORDER.map(status => <MenuItem key={status} active={status === value} onClick={() => { t.close(); if (status !== value) onChange(status); }}
        icon={<StatusDot status={status} size={9} />}>
        <span className="flex-1">{status}</span>{status === value && <Check size={14} />}
      </MenuItem>)}
    </Popover>
  </>;
}

export function PriorityPicker({ value, onChange, disabled, showLabel = true, compact }: { value: TaskPriority; onChange(p: TaskPriority): void; disabled?: boolean; showLabel?: boolean; compact?: boolean }) {
  const t = useToggle();
  return <>
    <button ref={t.anchor} type="button" disabled={disabled} aria-label={`Prioridade: ${value}`} onClick={e => { e.stopPropagation(); t.setOpen(o => !o); }} className={`${triggerBase} p-0.5`}>
      <PriorityFlag priority={value} showLabel={showLabel} compact={compact} />
    </button>
    <Popover anchor={t.anchor} open={t.open} onClose={t.close} width={200}>
      <MenuLabel>Prioridade</MenuLabel>
      {PRIORITY_ORDER.map(priority => <MenuItem key={priority} active={priority === value} onClick={() => { t.close(); if (priority !== value) onChange(priority); }}>
        <span className="flex-1"><PriorityFlag priority={priority} /></span>{priority === value && <Check size={14} />}
      </MenuItem>)}
    </Popover>
  </>;
}

export function AssigneeList({ value, onChange, search: initialSearch = "" }: { value: PersonRef[]; onChange(ids: string[]): void; search?: string }) {
  const { members } = useWorkspace();
  const [search, setSearch] = useState(initialSearch);
  const selected = new Set(value.map(v => v.id));
  const full = selected.size >= MAX_ASSIGNEES;
  const list = members.filter(m => m.displayName.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  const toggle = (id: string) => {
    if (selected.has(id)) onChange(value.filter(v => v.id !== id).map(v => v.id));
    else if (!full) onChange([...value.map(v => v.id), id]);
  };
  return <div>
    <div className="relative mb-1"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
      <input data-autofocus autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar pessoa…" className="field-input min-h-[34px] pl-8" /></div>
    <p className="px-2.5 py-1.5 text-[11px] text-muted">{selected.size}/{MAX_ASSIGNEES} responsáveis{full && " · limite atingido"}</p>
    {list.map(m => {
      const isOn = selected.has(m.id);
      return <MenuItem key={m.id} active={isOn} disabled={!isOn && full} onClick={() => toggle(m.id)} icon={<Avatar id={m.id} name={m.displayName} size={22} />}>
        <span className="flex-1 truncate">{m.displayName}</span>{isOn && <Check size={14} />}
      </MenuItem>;
    })}
    {!list.length && <p className="px-2.5 py-3 text-[12px] text-muted">Nenhuma pessoa encontrada.</p>}
  </div>;
}

export function AssigneePicker({ value, onChange, disabled, size = 24, emptyLabel }: { value: PersonRef[]; onChange(ids: string[]): void; disabled?: boolean; size?: number; emptyLabel?: ReactNode }) {
  const t = useToggle();
  return <>
    <button ref={t.anchor} type="button" disabled={disabled} aria-label="Responsáveis" onClick={e => { e.stopPropagation(); t.setOpen(o => !o); }} className={`${triggerBase} p-0.5`}>
      <AvatarStack people={value} size={size} emptyLabel={emptyLabel ?? <span className="inline-flex items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400" style={{ width: size, height: size }}><UserPlus size={size * 0.5} /></span>} />
    </button>
    <Popover anchor={t.anchor} open={t.open} onClose={t.close} width={260}>
      <AssigneeList value={value} onChange={onChange} />
    </Popover>
  </>;
}

export function ProjectList({ value, onChange, lockedId }: { value: string[]; onChange(ids: string[]): void; lockedId?: string }) {
  const { projects } = useWorkspace();
  const selected = new Set(value);
  return <div>
    <MenuLabel>Projetos</MenuLabel>
    {projects.map(p => {
      const isOn = selected.has(p.id);
      const blocked = !p.canViewContent;
      return <MenuItem key={p.id} active={isOn} disabled={blocked || p.id === lockedId} onClick={() => onChange(isOn ? value.filter(v => v !== p.id) : [...value, p.id])}
        icon={<span className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: projectColor(p.id) }} />}>
        <span className="flex-1 truncate">{p.name}</span>{blocked && <Lock size={12} />}{isOn && <Check size={14} />}
      </MenuItem>;
    })}
    {!projects.length && <p className="px-2.5 py-3 text-[12px] text-muted">Nenhum projeto disponível.</p>}
    <p className="px-2.5 pb-1 pt-2 text-[11px] leading-4 text-muted">Uma tarefa pode ficar sem projeto ou pertencer a vários; ela continua sendo um único registro.</p>
  </div>;
}

export function ProjectPicker({ value, onChange, disabled, children, lockedId }: { value: string[]; onChange(ids: string[]): void; disabled?: boolean; children: ReactNode; lockedId?: string }) {
  const t = useToggle();
  return <>
    <button ref={t.anchor} type="button" disabled={disabled} aria-label="Projetos" onClick={e => { e.stopPropagation(); t.setOpen(o => !o); }} className={`${triggerBase} min-h-[28px] px-1 py-0.5 text-left`}>
      {children}
    </button>
    <Popover anchor={t.anchor} open={t.open} onClose={t.close} width={260}>
      <ProjectList value={value} onChange={onChange} lockedId={lockedId} />
    </Popover>
  </>;
}

export function DatePicker({ value, onChange, disabled, label, children }: { value: string | null; onChange(v: string | null): void; disabled?: boolean; label: string; children?: ReactNode }) {
  const t = useToggle();
  const today = todayISO();
  const quick: [string, string][] = [["Hoje", today], ["Amanhã", addDays(today, 1)], ["Próxima segunda", addDays(startOfWeek(today), 7)], ["Em 2 semanas", addDays(today, 14)]];
  return <>
    <button ref={t.anchor} type="button" disabled={disabled} aria-label={label} onClick={e => { e.stopPropagation(); t.setOpen(o => !o); }} className={`${triggerBase} px-1.5 py-1 text-xs`}>
      {children ?? (value ? <span className="inline-flex items-center gap-1"><Calendar size={13} className="text-muted" />{formatRelative(value)}</span> : <span className="inline-flex items-center gap-1 text-muted"><Calendar size={13} />Definir</span>)}
    </button>
    <Popover anchor={t.anchor} open={t.open} onClose={t.close} width={240}>
      <MenuLabel>{label}</MenuLabel>
      <div className="px-1.5 pb-1"><input type="date" className="field-input" value={value ?? ""} onChange={e => { onChange(e.target.value || null); t.close(); }} /></div>
      {quick.map(([text, date]) => <MenuItem key={text} active={value === date} onClick={() => { onChange(date); t.close(); }}><span className="flex-1">{text}</span><span className="text-[11px] text-muted">{formatRelative(date)}</span></MenuItem>)}
      {value && <MenuItem danger onClick={() => { onChange(null); t.close(); }} icon={<X size={14} />}>Remover data</MenuItem>}
      <p className="px-2.5 pb-1 pt-1.5 text-[11px] text-muted">Horário opcional será habilitado quando a API aceitar data e hora.</p>
    </Popover>
  </>;
}
