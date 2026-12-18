import type { TaskSummary } from "../lib/api/contracts";
import { addDays, diffDays, normalizeDate, parseISODate, todayISO, type ISODate } from "./dates";
import { effectiveStatus } from "./tasks";

/*
 * Sprints e metas: modelo de interface (proposta em docs/SPRINTS_E_METAS.md).
 * Ainda não existe API para estes recursos; os tipos abaixo descrevem o contrato sugerido.
 */

export const SPRINT_LENGTH_DAYS = 14;

export type SprintState = "planned" | "active" | "closed";

export interface Sprint {
  id: string;
  name: string;
  goal: string | null;
  startDate: ISODate;
  endDate: ISODate;
  state: SprintState;
  /** Fotografia gravada ao encerrar: o que estava no sprint e o que foi concluído. */
  closedSummary: { total: number; done: number; carriedOver: number; closedAt: string } | null;
}

export type GoalKind = "area" | "project" | "individual";
export type GoalOwner = { kind: "person"; memberId: string } | { kind: "role"; role: string } | null;
export type GoalPeriod = { kind: "quarter"; year: number; quarter: 1 | 2 | 3 | 4 } | { kind: "custom"; startDate: ISODate; endDate: ISODate };

export interface KeyResult {
  id: string;
  title: string;
  type: "number" | "tasks";
  /** Para "number": valor inicial, alvo e atual. Alvo menor que o inicial indica meta de redução. */
  start: number;
  target: number;
  current: number;
  unit: string | null;
  /** Para "tasks": tarefas vinculadas; progresso = concluídas / vinculadas. */
  taskIds: string[];
}

export interface CheckIn { id: string; keyResultId: string; value: number; note: string | null; authorId: string; createdAt: string }

export interface Goal {
  id: string;
  title: string;
  description: string | null;
  kind: GoalKind;
  projectId: string | null;
  owner: GoalOwner;
  period: GoalPeriod;
  keyResults: KeyResult[];
  checkIns: CheckIn[];
  createdBy: string;
  createdAt: string;
}

export type GoalHealth = "achieved" | "on-track" | "at-risk" | "off-track" | "not-started";

export const GOAL_KIND_LABEL: Record<GoalKind, string> = { area: "Área", project: "Projeto", individual: "Pessoa ou cargo" };

export const HEALTH_META: Record<GoalHealth, { label: string; color: string; soft: string; text: string }> = {
  achieved: { label: "Concluída", color: "#20384a", soft: "#e6ecf0", text: "#20384a" },
  "on-track": { label: "No ritmo", color: "#16a34a", soft: "#dcfce7", text: "#166534" },
  "at-risk": { label: "Em risco", color: "#d97706", soft: "#fef3c7", text: "#92400e" },
  "off-track": { label: "Atrasada", color: "#dc2626", soft: "#fee2e2", text: "#991b1b" },
  "not-started": { label: "Não iniciada", color: "#94a3b8", soft: "#f1f5f9", text: "#475569" }
};
export const HEALTH_ORDER: GoalHealth[] = ["off-track", "at-risk", "on-track", "achieved", "not-started"];

// ---------- Períodos ----------

export function quarterOf(date: ISODate): { year: number; quarter: 1 | 2 | 3 | 4 } {
  const d = parseISODate(date);
  return { year: d.getFullYear(), quarter: (Math.floor(d.getMonth() / 3) + 1) as 1 | 2 | 3 | 4 };
}

export function quarterRange(year: number, quarter: number): { start: ISODate; end: ISODate } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const startMonth = (quarter - 1) * 3 + 1;
  const start = `${year}-${pad(startMonth)}-01`;
  const nextStart = quarter === 4 ? `${year + 1}-01-01` : `${year}-${pad(startMonth + 3)}-01`;
  return { start, end: addDays(nextStart, -1) };
}

export function periodRange(period: GoalPeriod): { start: ISODate; end: ISODate } {
  return period.kind === "quarter" ? quarterRange(period.year, period.quarter) : { start: period.startDate, end: period.endDate };
}

export function periodLabel(period: GoalPeriod): string {
  if (period.kind === "quarter") return `Q${period.quarter} ${period.year}`;
  const fmt = (v: ISODate) => parseISODate(v).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "");
  return `${fmt(period.startDate)} – ${fmt(period.endDate)}`;
}

/** A meta se sobrepõe ao intervalo selecionado? (metas com datas livres aparecem em todos os trimestres que tocam) */
export function overlaps(period: GoalPeriod, range: { start: ISODate; end: ISODate }): boolean {
  const p = periodRange(period);
  return p.start <= range.end && p.end >= range.start;
}

// ---------- Progresso de metas ----------

const clamp = (n: number) => Math.min(100, Math.max(0, n));

export function keyResultProgress(kr: KeyResult, tasks: TaskSummary[]): number {
  if (kr.type === "tasks") {
    const linked = tasks.filter(t => kr.taskIds.includes(t.id));
    const counted = linked.filter(t => effectiveStatus(t) !== "Discarded");
    return counted.length ? (counted.filter(t => effectiveStatus(t) === "Done").length / counted.length) * 100 : 0;
  }
  if (kr.target === kr.start) return kr.current === kr.target ? 100 : 0;
  return clamp(((kr.current - kr.start) / (kr.target - kr.start)) * 100);
}

export function goalProgress(goal: Goal, tasks: TaskSummary[]): number {
  if (!goal.keyResults.length) return 0;
  return goal.keyResults.reduce((sum, kr) => sum + keyResultProgress(kr, tasks), 0) / goal.keyResults.length;
}

/** Progresso esperado se o avanço fosse linear ao longo do período. */
export function expectedProgress(period: GoalPeriod, today: ISODate = todayISO()): number {
  const { start, end } = periodRange(period);
  const total = diffDays(end, start) + 1;
  return clamp(((diffDays(today, start) + 1) / total) * 100);
}

/**
 * Saúde da meta comparando o realizado com o esperado para hoje:
 * no ritmo até 10 p.p. abaixo do esperado; em risco até 25 p.p.; atrasada além disso.
 */
export function goalHealth(progress: number, expected: number, period: GoalPeriod, today: ISODate = todayISO()): GoalHealth {
  if (progress >= 99.5) return "achieved";
  const { start } = periodRange(period);
  if (today < start) return "not-started";
  const gap = expected - progress;
  if (gap <= 10) return "on-track";
  if (gap <= 25) return "at-risk";
  return "off-track";
}

export function formatKrValue(value: number, unit: string | null): string {
  const n = value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  if (!unit) return n;
  if (unit === "R$") return `R$ ${n}`;
  if (unit === "%") return `${n}%`;
  return `${n} ${unit}`;
}

// ---------- Sprints ----------

export function sprintDaysLeft(sprint: Sprint, today: ISODate = todayISO()): number {
  return Math.max(0, diffDays(sprint.endDate, today));
}

export function nextSprintDates(sprints: Sprint[], today: ISODate = todayISO()): { startDate: ISODate; endDate: ISODate } {
  const last = [...sprints].sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
  const startDate = last && last.endDate >= today ? addDays(last.endDate, 1) : today;
  return { startDate, endDate: addDays(startDate, SPRINT_LENGTH_DAYS - 1) };
}

export function nextSprintName(sprints: Sprint[]): string {
  const numbers = sprints.map(s => Number(/(\d+)\s*$/.exec(s.name)?.[1] ?? 0));
  return `Sprint ${Math.max(0, ...numbers) + 1}`;
}

export interface SprintStats { total: number; done: number; doing: number; overdue: number; pct: number }

export function sprintStats(all: TaskSummary[], sprint: Sprint, today: ISODate = todayISO()): SprintStats {
  const tasks = all.filter(t => effectiveStatus(t) !== "Discarded");
  const done = tasks.filter(t => effectiveStatus(t) === "Done").length;
  const doing = tasks.filter(t => ["Doing", "Waiting", "To Review"].includes(effectiveStatus(t))).length;
  const overdue = tasks.filter(t => effectiveStatus(t) !== "Done" && (normalizeDate(t.due_date) ?? sprint.endDate) < today).length;
  return { total: tasks.length, done, doing, overdue, pct: tasks.length ? (done / tasks.length) * 100 : 0 };
}

export interface BurndownPoint { date: ISODate; ideal: number; remaining: number | null }

/**
 * Burndown por número de tarefas: restantes ao fim de cada dia (null para dias futuros).
 * Tarefas concluídas antes do início contam como concluídas no primeiro dia.
 */
export function burndown(tasks: TaskSummary[], sprint: Sprint, today: ISODate = todayISO()): BurndownPoint[] {
  const days = diffDays(sprint.endDate, sprint.startDate) + 1;
  const total = tasks.length;
  const doneOn = tasks.map(t => effectiveStatus(t) === "Done" ? (normalizeDate(t.completed_at) ?? normalizeDate(t.updated_at) ?? sprint.startDate) : null);
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(sprint.startDate, i);
    const ideal = days > 1 ? total - (total * i) / (days - 1) : 0;
    const remaining = date > today ? null : total - doneOn.filter(d => d !== null && d <= date).length;
    return { date, ideal, remaining };
  });
}

/** Aceita formato brasileiro ("50.000", "2,5", "R$ 1.200,50") e ponto decimal ("2.5"). */
export function parseDecimal(raw: string): number {
  const v = raw.trim().replace(/\s|R\$/g, "");
  if (v === "") return NaN;
  if (v.includes(",")) return Number(v.replace(/\./g, "").replace(",", "."));
  if (/^-?\d{1,3}(\.\d{3})+$/.test(v)) return Number(v.replace(/\./g, ""));
  return Number(v);
}
