import type { AuthenticatedMember } from "./types";

/** Sprints e metas: Admin e Manager planejam; os demais perfis visualizam (docs/SPRINTS_E_METAS.md). */
export function canPlan(member: AuthenticatedMember): boolean {
  return member.role === "Admin" || member.role === "Manager";
}

export const noStore = { "Cache-Control": "no-store" };

export function jsonError(message: string, status: number, details?: unknown): Response {
  return Response.json(details === undefined ? { error: message } : { error: message, details }, { status, headers: noStore });
}

export async function readJson(request: Request): Promise<unknown | undefined> {
  try { return await request.json(); } catch { return undefined; }
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pad(n: number) { return String(n).padStart(2, "0"); }

/** Primeiro e último dia de um trimestre (YYYY-MM-DD). */
export function quarterRange(year: number, quarter: number): { start: string; end: string } {
  const startMonth = (quarter - 1) * 3 + 1;
  const start = `${year}-${pad(startMonth)}-01`;
  const endMonth = startMonth + 2;
  const lastDay = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
  return { start, end: `${year}-${pad(endMonth)}-${pad(lastDay)}` };
}

export function addDaysISO(value: string, days: number): string {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export const SPRINT_LENGTH_DAYS = 14;

/** Próximo ciclo: começa no dia seguinte ao último sprint (ou hoje) e dura 14 dias. */
export function nextSprint(existing: { name: string; end_date: string }[], today: string): { name: string; startDate: string; endDate: string } {
  const numbers = existing.map(s => Number(/(\d+)\s*$/.exec(s.name)?.[1] ?? 0));
  const last = [...existing].sort((a, b) => b.end_date.localeCompare(a.end_date))[0];
  const startDate = last && last.end_date >= today ? addDaysISO(last.end_date, 1) : today;
  return { name: `Sprint ${Math.max(0, ...numbers) + 1}`, startDate, endDate: addDaysISO(startDate, SPRINT_LENGTH_DAYS - 1) };
}
