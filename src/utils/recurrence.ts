import type { RecurrenceFrequency, TaskRecurrence } from "../lib/api/contracts";
import { formatShort, type ISODate } from "./dates";

/*
 * Prévia de recorrência na interface. Espelha functions/api/_shared/recurrence.ts para
 * mostrar as próximas datas antes de salvar; a regra oficial continua sendo a do servidor.
 */

const parse = (v: ISODate) => new Date(`${v}T00:00:00.000Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);
const plusDays = (d: Date, n: number) => { const r = new Date(d); r.setUTCDate(r.getUTCDate() + n); return r; };

export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAY_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function nextOccurrence(after: ISODate, frequency: RecurrenceFrequency, interval: number, weekdays: number[] | null = null, anchorDay?: number): ISODate {
  const base = parse(after);
  if (frequency === "daily" || frequency === "custom") return fmt(plusDays(base, interval));
  if (frequency === "monthly") {
    const day = anchorDay ?? base.getUTCDate();
    const first = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + interval, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    first.setUTCDate(Math.min(day, last));
    return fmt(first);
  }
  if (!weekdays?.length) return fmt(plusDays(base, interval * 7));
  const anchorMonday = plusDays(base, -((base.getUTCDay() + 6) % 7));
  for (let offset = 1; offset <= interval * 7 + 7; offset += 1) {
    const c = plusDays(base, offset);
    const monday = plusDays(c, -((c.getUTCDay() + 6) % 7));
    const weeks = Math.round((monday.getTime() - anchorMonday.getTime()) / 604_800_000);
    if (weeks % interval === 0 && weekdays.includes(c.getUTCDay())) return fmt(c);
  }
  return fmt(plusDays(base, interval * 7));
}

/** Próximas `count` datas a partir de `first` (inclusive), respeitando `endsAt`. */
export function previewOccurrences(first: ISODate, frequency: RecurrenceFrequency, interval: number, weekdays: number[] | null, endsAt: ISODate | null, count = 4): ISODate[] {
  const out: ISODate[] = [];
  const anchor = frequency === "monthly" ? parse(first).getUTCDate() : undefined;
  let current = first;
  for (let i = 0; i < count; i += 1) {
    if (endsAt && current > endsAt) break;
    out.push(current);
    current = nextOccurrence(current, frequency, interval, weekdays, anchor);
  }
  return out;
}

export function describeRule(frequency: RecurrenceFrequency, interval: number, weekdays: number[] | null, endsAt: ISODate | null): string {
  const n = Math.max(1, interval);
  let text: string;
  if (frequency === "daily") text = n === 1 ? "Todo dia" : `A cada ${n} dias`;
  else if (frequency === "custom") text = `A cada ${n} dia${n === 1 ? "" : "s"}`;
  else if (frequency === "monthly") text = n === 1 ? "Todo mês" : `A cada ${n} meses`;
  else {
    const days = weekdays?.length ? [...weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => WEEKDAY_LONG[d]).join(", ") : null;
    text = `${n === 1 ? "Toda semana" : `A cada ${n} semanas`}${days ? ` (${days})` : ""}`;
  }
  return endsAt ? `${text}, até ${formatShort(endsAt)}` : text;
}

export function describeRecurrence(r: TaskRecurrence): string {
  return describeRule(r.frequency, r.interval_count, r.weekdays, r.ends_at);
}
