import { describe, expect, it } from "vitest";
import type { TaskSummary } from "../lib/api/contracts";
import { burndown, parseDecimal, expectedProgress, goalHealth, goalProgress, keyResultProgress, nextSprintDates, nextSprintName, overlaps, quarterOf, quarterRange, type Goal, type KeyResult, type Sprint } from "./planning";

const base: TaskSummary = {
  id: "a", title: "T", description: null, status: "To do", priority: "None", start_date: null, due_date: null, completed_at: null,
  created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", projects: [], assignees: [], parent_task_id: null, parent_title: null, subtask_total: 0, subtask_done: 0, dependency_total: 0, blocked_by_count: 0
};
const task = (patch: Partial<TaskSummary>): TaskSummary => ({ ...base, ...patch });
const kr = (patch: Partial<KeyResult>): KeyResult => ({ id: "k", title: "KR", type: "number", start: 0, target: 10, current: 0, unit: null, taskIds: [], ...patch });

describe("períodos", () => {
  it("calcula trimestres", () => {
    expect(quarterOf("2026-12-17")).toEqual({ year: 2026, quarter: 4 });
    expect(quarterRange(2026, 4)).toEqual({ start: "2026-10-01", end: "2026-12-31" });
    expect(quarterRange(2027, 1)).toEqual({ start: "2027-01-01", end: "2027-03-31" });
    expect(overlaps({ kind: "custom", startDate: "2026-11-15", endDate: "2027-02-01" }, quarterRange(2027, 1))).toBe(true);
    expect(overlaps({ kind: "quarter", year: 2026, quarter: 3 }, quarterRange(2026, 4))).toBe(false);
  });
});

describe("progresso de metas", () => {
  it("mede número-alvo, inclusive metas de redução", () => {
    expect(keyResultProgress(kr({ current: 6 }), [])).toBe(60);
    expect(keyResultProgress(kr({ start: 72, target: 24, current: 48 }), [])).toBe(50);
    expect(keyResultProgress(kr({ current: 15 }), [])).toBe(100);
  });
  it("mede tarefas vinculadas e faz a média dos resultados-chave", () => {
    const tasks = [task({ id: "1", status: "Done" }), task({ id: "2" })];
    const tasksKr = kr({ type: "tasks", taskIds: ["1", "2"] });
    expect(keyResultProgress(tasksKr, tasks)).toBe(50);
    const goal = { keyResults: [tasksKr, kr({ current: 10 })] } as Goal;
    expect(goalProgress(goal, tasks)).toBe(75);
  });
  it("classifica a saúde pelo ritmo esperado", () => {
    const period = { kind: "quarter", year: 2026, quarter: 4 } as const;
    const expected = expectedProgress(period, "2026-11-15");
    expect(Math.round(expected)).toBe(50);
    expect(goalHealth(45, expected, period, "2026-11-15")).toBe("on-track");
    expect(goalHealth(30, expected, period, "2026-11-15")).toBe("at-risk");
    expect(goalHealth(10, expected, period, "2026-11-15")).toBe("off-track");
    expect(goalHealth(100, expected, period, "2026-11-15")).toBe("achieved");
    expect(goalHealth(0, 0, { kind: "quarter", year: 2027, quarter: 1 }, "2026-11-15")).toBe("not-started");
  });
});

describe("sprints", () => {
  const sprint: Sprint = { id: "s", name: "Sprint 14", goal: null, startDate: "2026-12-07", endDate: "2026-12-20", state: "active", closedSummary: null };
  it("sugere o próximo sprint de 2 semanas", () => {
    expect(nextSprintDates([sprint], "2026-12-17")).toEqual({ startDate: "2026-12-21", endDate: "2027-01-03" });
    expect(nextSprintName([sprint])).toBe("Sprint 15");
  });
  it("gera o burndown por tarefas restantes", () => {
    const tasks = [task({ id: "1", status: "Done", completed_at: "2026-12-08T12:00:00Z" }), task({ id: "2" }), task({ id: "3", status: "Done", completed_at: "2026-12-01T12:00:00Z" })];
    const points = burndown(tasks, sprint, "2026-12-09");
    expect(points).toHaveLength(14);
    expect(points[0]).toMatchObject({ remaining: 2, ideal: 3 });
    expect(points[1].remaining).toBe(1);
    expect(points[3].remaining).toBeNull();
    expect(points[13].ideal).toBe(0);
  });
});

describe("parseDecimal", () => {
  it("entende números no formato brasileiro", () => {
    expect(parseDecimal("50.000")).toBe(50000);
    expect(parseDecimal("2,5")).toBe(2.5);
    expect(parseDecimal("R$ 1.200,50")).toBe(1200.5);
    expect(parseDecimal("2.5")).toBe(2.5);
    expect(parseDecimal("")).toBeNaN();
  });
});
