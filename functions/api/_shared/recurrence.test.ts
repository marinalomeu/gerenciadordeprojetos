import { describe, expect, it } from "vitest";
import { daysBetween, nextOccurrenceDate, shiftDateByDays } from "./recurrence";

describe("nextOccurrenceDate", () => {
  it("advances daily and custom intervals", () => {
    expect(nextOccurrenceDate("2026-12-17", "daily", 1)).toBe("2026-12-18");
    expect(nextOccurrenceDate("2026-12-17", "custom", 3)).toBe("2026-12-20");
  });
  it("advances weekly and honors selected weekdays", () => {
    expect(nextOccurrenceDate("2026-12-17", "weekly", 1)).toBe("2026-12-24");
    expect(nextOccurrenceDate("2026-12-17", "weekly", 1, [1, 5])).toBe("2026-12-18");
    expect(nextOccurrenceDate("2026-12-18", "weekly", 2, [1])).toBe("2026-12-28");
  });
  it("clamps monthly dates to the last day of shorter months", () => {
    expect(nextOccurrenceDate("2026-01-31", "monthly", 1, null, 31, true)).toBe("2026-02-28");
    expect(nextOccurrenceDate("2026-02-28", "monthly", 1, null, 31, true)).toBe("2026-03-31");
    expect(nextOccurrenceDate("2026-02-28", "monthly", 1, null, 30, false)).toBe("2026-03-30");
  });
  it("shifts date ranges without changing their duration", () => {
    expect(daysBetween("2026-12-17", "2026-12-20")).toBe(3);
    expect(shiftDateByDays("2026-12-18", 3)).toBe("2026-12-21");
    expect(shiftDateByDays(null, 3)).toBeNull();
  });
});
