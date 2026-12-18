import { useState, type ReactNode } from "react";
import type React from "react";
import { AlertTriangle, CalendarClock, Flag, Hourglass, Loader2, Lock, RefreshCw } from "lucide-react";
import type { TaskPriority, TaskStatus } from "../../lib/api/contracts";
import { DEADLINE_META, PRIORITY_META, STATUS_META, avatarColor, initials, projectColor, type DeadlineState } from "../../utils/tokens";
import { formatRelative, type ISODate } from "../../utils/dates";

/** Fundo translúcido na cor do elemento, com contorno sutil (estilo das etiquetas de status). */
export function tint(color: string, strength = 1): React.CSSProperties {
  const a = (n: number) => Math.round(Math.min(255, n * strength)).toString(16).padStart(2, "0");
  return { background: `${color}${a(30)}`, boxShadow: `inset 0 0 0 1px ${color}${a(38)}` };
}

export function Tag({ color, text, children, compact, className = "", title }: { color: string; text?: string; children: ReactNode; compact?: boolean; className?: string; title?: string }) {
  return <span title={title} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-semibold backdrop-blur-[2px] ${compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-[3px] text-[11px]"} ${className}`}
    style={{ ...tint(color), color: text ?? color }}>{children}</span>;
}

export function Avatar({ name, id, size = 28, ring }: { name: string; id?: string; size?: number; ring?: boolean }) {
  return <span title={name} aria-label={name}
    className={`inline-flex flex-none select-none items-center justify-center rounded-full font-bold ${ring ? "ring-2 ring-white" : ""}`}
    style={{ width: size, height: size, fontSize: Math.max(9, size * 0.36), background: `color-mix(in srgb, ${avatarColor(id ?? name, name)} 16%, white)`, color: avatarColor(id ?? name, name), boxShadow: ring ? undefined : `inset 0 0 0 1px ${avatarColor(id ?? name, name)}30` }}>
    {initials(name)}
  </span>;
}

export function AvatarStack({ people, size = 24, max = 3, emptyLabel }: { people: { id: string; displayName: string }[]; size?: number; max?: number; emptyLabel?: ReactNode }) {
  if (!people.length) return <>{emptyLabel ?? null}</>;
  return <span className="flex -space-x-1">
    {people.slice(0, max).map(p => <Avatar key={p.id} id={p.id} name={p.displayName} size={size} ring />)}
    {people.length > max && <span className="inline-flex items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 ring-2 ring-white" style={{ width: size, height: size }}>+{people.length - max}</span>}
  </span>;
}

export function StatusDot({ status, size = 8 }: { status: TaskStatus; size?: number }) {
  return <span aria-hidden className="inline-block flex-none rounded-full" style={{ width: size, height: size, background: STATUS_META[status].color }} />;
}

export function StatusBadge({ status, compact }: { status: TaskStatus; compact?: boolean }) {
  const meta = STATUS_META[status];
  return <Tag color={meta.color} text={meta.text} compact={compact}><StatusDot status={status} size={compact ? 6 : 7} />{status}</Tag>;
}

export function PriorityFlag({ priority, showLabel = true, compact }: { priority: TaskPriority; showLabel?: boolean; compact?: boolean }) {
  const meta = PRIORITY_META[priority];
  const flag = <Flag size={compact ? 11 : 12} strokeWidth={2.2} fill={priority === "None" ? "none" : meta.color} color={meta.color} />;
  if (!showLabel) return <span title={`Prioridade: ${priority}`} className="inline-flex items-center">{flag}</span>;
  return <Tag title={`Prioridade: ${priority}`} color={meta.color} text={meta.text} compact={compact} className="gap-1">{flag}{priority}</Tag>;
}

export function DeadlineBadge({ state }: { state: DeadlineState }) {
  const meta = DEADLINE_META[state];
  return <Tag color={meta.color} text={meta.text} className="gap-1">{state === "Overdue" ? <AlertTriangle size={12} /> : <CalendarClock size={12} />}{meta.label}</Tag>;
}

export function DueLabel({ date, state, compact }: { date: ISODate | null; state: DeadlineState; compact?: boolean }) {
  if (!date) return <span className={`text-muted ${compact ? "text-[11px]" : "text-xs"}`}>Sem prazo</span>;
  const color = state === "Overdue" ? "#dc2626" : state === "Done late" ? "#ea580c" : state === "Done on time" ? "#16a34a" : "#64748b";
  const text = state === "Overdue" ? "#b91c1c" : state === "Done late" ? "#c2410c" : state === "Done on time" ? "#15803d" : "#475569";
  return <Tag color={color} text={text} compact={compact} className="gap-1 font-medium"><CalendarClock size={compact ? 11 : 12} />{formatRelative(date)}</Tag>;
}

export function ProjectChip({ id, name, restricted }: { id: string; name: string; restricted?: boolean }) {
  const color = projectColor(id);
  return <span className="inline-flex max-w-[160px] items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-700" style={tint(color, 0.7)}>
    <span className="h-2 w-2 flex-none rounded-full" style={{ background: color }} />
    <span className="truncate">{name}</span>{restricted && <Lock size={10} className="flex-none" />}
  </span>;
}

export function Spinner({ size = 18, label }: { size?: number; label?: string }) {
  return <span role="status" className="inline-flex items-center gap-2 text-sm text-muted"><Loader2 size={size} className="animate-spin" />{label}</span>;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} />;
}

export function EmptyState({ icon, title, description, action, compact }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return <div className={`flex flex-col items-center justify-center text-center ${compact ? "px-4 py-8" : "px-6 py-16"}`}>
    {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/70 text-navy-800">{icon}</div>}
    <h3 className="text-sm font-semibold text-navy-950">{title}</h3>
    {description && <p className="mt-1.5 max-w-sm text-[13px] leading-5 text-muted">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?(): void }) {
  const [busy, setBusy] = useState(false);
  return <div role="alert" className="flex flex-col items-center px-6 py-14 text-center">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><AlertTriangle size={22} /></div>
    <h3 className="text-sm font-semibold text-navy-950">Não foi possível carregar</h3>
    <p className="mt-1.5 max-w-md text-[13px] leading-5 text-muted">{message}</p>
    {onRetry && <button className="btn-secondary mt-5" disabled={busy} onClick={async () => { setBusy(true); try { await onRetry(); } finally { setBusy(false); } }}>
      <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> Tentar novamente
    </button>}
  </div>;
}

/** Selo para recursos cujo endpoint ainda não foi publicado. Não afirma disponibilidade. */
export function PendingApiBadge({ label = "Aguardando API" }: { label?: string }) {
  return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
    <Hourglass size={10} />{label}
  </span>;
}

export function PendingApiNotice({ feature, children }: { feature: string; children?: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-slate-300 bg-canvas/60 px-4 py-3.5 text-[13px] text-muted">
    <div className="flex items-center gap-2 font-medium text-ink/80"><Hourglass size={14} /> {feature} · aguardando API</div>
    <p className="mt-1 leading-5">{children ?? "A interface já está preparada; o recurso será ativado assim que o endpoint correspondente for publicado."}</p>
  </div>;
}

export function ProgressBar({ value, color = "#20384a", label }: { value: number; color?: string; label?: string }) {
  return <div className="flex items-center gap-2" aria-label={label}>
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80"><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} /></div>
    <span className="w-9 text-right text-[11px] tabular-nums text-muted">{Math.round(value)}%</span>
  </div>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line bg-canvas px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted">{children}</kbd>;
}
