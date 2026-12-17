export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "custom";

function parseDate(value: string): Date {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error("Invalid calendar date");
  }
  return parsed;
}

function formatDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function addDays(value: Date, days: number): Date {
  const result = new Date(value);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function addMonthsClamped(value: Date, months: number, anchorDay: number, anchorIsMonthEnd: boolean): Date {
  const year = value.getUTCFullYear();
  const month = value.getUTCMonth() + months;
  const day = anchorDay;
  const first = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(anchorIsMonthEnd ? lastDay : Math.min(day, lastDay));
  return first;
}

export function nextOccurrenceDate(
  after: string,
  frequency: RecurrenceFrequency,
  intervalCount: number,
  weekdays: number[] | null = null,
  anchorDay?: number,
  anchorIsMonthEnd = false
): string {
  if (!Number.isInteger(intervalCount) || intervalCount < 1 || intervalCount > 365) {
    throw new Error("Invalid recurrence interval");
  }
  const base = parseDate(after);
  if (frequency === "daily" || frequency === "custom") {
    return formatDate(addDays(base, intervalCount));
  }
  if (frequency === "monthly") {
    const day = anchorDay ?? base.getUTCDate();
    if (!Number.isInteger(day) || day < 1 || day > 31) throw new Error("Invalid monthly anchor day");
    return formatDate(addMonthsClamped(base, intervalCount, day, anchorIsMonthEnd));
  }
  if (frequency !== "weekly") throw new Error("Invalid recurrence frequency");

  if (!weekdays?.length) return formatDate(addDays(base, intervalCount * 7));
  if (weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || new Set(weekdays).size !== weekdays.length) {
    throw new Error("Invalid recurrence weekdays");
  }
  const mondayOffset = (base.getUTCDay() + 6) % 7;
  const anchorMonday = addDays(base, -mondayOffset);
  for (let offset = 1; offset <= intervalCount * 7 + 7; offset += 1) {
    const candidate = addDays(base, offset);
    const candidateMonday = addDays(candidate, -((candidate.getUTCDay() + 6) % 7));
    const weekOffset = Math.round((candidateMonday.getTime() - anchorMonday.getTime()) / 604800000);
    if (weekOffset % intervalCount === 0 && weekdays.includes(candidate.getUTCDay())) {
      return formatDate(candidate);
    }
  }
  throw new Error("Unable to calculate next recurrence date");
}

export function shiftDateByDays(value: string | null, days: number): string | null {
  return value ? formatDate(addDays(parseDate(value), days)) : null;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86400000);
}
