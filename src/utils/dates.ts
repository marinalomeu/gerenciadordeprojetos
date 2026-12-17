/** Utilitários de data. A API atual trabalha com datas sem horário (YYYY-MM-DD). */

export type ISODate = string; // YYYY-MM-DD

export function toISODate(date: Date): ISODate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Normaliza valores vindos da API ("2026-12-17" ou timestamps) para YYYY-MM-DD. */
export function normalizeDate(value: string | null | undefined): ISODate | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  // Datas "puras" serializadas como meia-noite UTC preservam o dia informado.
  if (/T00:00:00(\.000)?Z$/.test(value)) return value.slice(0, 10);
  return toISODate(parsed);
}

export function parseISODate(value: ISODate): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

export function addDays(value: ISODate, days: number): ISODate {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((parseISODate(a).getTime() - parseISODate(b).getTime()) / 86_400_000);
}

export function startOfWeek(value: ISODate): ISODate {
  const date = parseISODate(value);
  const day = (date.getDay() + 6) % 7; // segunda-feira como início
  date.setDate(date.getDate() - day);
  return toISODate(date);
}

export function startOfMonth(value: ISODate): ISODate {
  return value.slice(0, 8) + "01";
}

export function addMonths(value: ISODate, months: number): ISODate {
  const date = parseISODate(value);
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  return toISODate(date);
}

export function endOfMonth(value: ISODate): ISODate {
  const date = parseISODate(startOfMonth(value));
  date.setMonth(date.getMonth() + 1);
  date.setDate(0);
  return toISODate(date);
}

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", options);
const shortFmt = fmt({ day: "2-digit", month: "short" });
const shortYearFmt = fmt({ day: "2-digit", month: "short", year: "numeric" });
const longFmt = fmt({ weekday: "long", day: "numeric", month: "long" });
const monthFmt = fmt({ month: "long", year: "numeric" });
const weekdayFmt = fmt({ weekday: "short" });
const dateTimeFmt = fmt({ day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const clean = (s: string) => s.replace(/\./g, "");

export function formatShort(value: ISODate): string {
  const date = parseISODate(value);
  return clean(date.getFullYear() === new Date().getFullYear() ? shortFmt.format(date) : shortYearFmt.format(date));
}

/** Rótulo relativo usado em cartões e linhas: Hoje, Amanhã, Ontem ou data curta. */
export function formatRelative(value: ISODate): string {
  const delta = diffDays(value, todayISO());
  if (delta === 0) return "Hoje";
  if (delta === 1) return "Amanhã";
  if (delta === -1) return "Ontem";
  return formatShort(value);
}

export function formatLong(value: ISODate): string {
  return longFmt.format(parseISODate(value));
}

export function formatMonth(value: ISODate): string {
  const text = monthFmt.format(parseISODate(value));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatWeekday(value: ISODate): string {
  return clean(weekdayFmt.format(parseISODate(value)));
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : clean(dateTimeFmt.format(date));
}

export function formatRelativeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `há ${days} d`;
  return formatDateTime(value);
}

export function isWeekend(value: ISODate): boolean {
  const day = parseISODate(value).getDay();
  return day === 0 || day === 6;
}

export function rangeDays(start: ISODate, count: number): ISODate[] {
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}
