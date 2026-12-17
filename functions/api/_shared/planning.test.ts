import { describe, expect, it } from "vitest";
import { addDaysISO, nextSprint, quarterRange } from "./planning";

describe("planning helpers", () => {
  it("calcula trimestres", () => {
    expect(quarterRange(2026, 1)).toEqual({ start: "2026-01-01", end: "2026-03-31" });
    expect(quarterRange(2028, 1).end).toBe("2028-03-31");
    expect(quarterRange(2026, 4)).toEqual({ start: "2026-10-01", end: "2026-12-31" });
  });
  it("soma dias atravessando o ano", () => {
    expect(addDaysISO("2026-12-25", 13)).toBe("2027-01-07");
  });
  it("sugere o próximo sprint", () => {
    expect(nextSprint([{ name: "Sprint 14", end_date: "2026-12-27" }], "2026-12-17")).toEqual({ name: "Sprint 15", startDate: "2026-12-28", endDate: "2027-01-10" });
    expect(nextSprint([], "2026-12-17")).toEqual({ name: "Sprint 1", startDate: "2026-12-17", endDate: "2026-12-30" });
  });
});
