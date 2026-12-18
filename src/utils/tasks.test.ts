import { describe, expect, it } from "vitest";
import type { TaskSummary } from "../lib/api/contracts";
import { appendChecklistItem, checklistProgress, toggleChecklistLine } from "./checklist";
import { addDays, normalizeDate } from "./dates";
import { avatarColor } from "./tokens";
import { applyFilters, deadlineState, EMPTY_FILTERS, filtersFromParams, filtersToParams, groupByStatus, sortTasks } from "./tasks";

const base: TaskSummary = {
  id: "a", title: "Revisar relatório", description: null, status: "To do", priority: "None",
  start_date: null, due_date: null, completed_at: null, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z",
  projects: [], assignees: [], parent_task_id: null, parent_title: null, subtask_total: 0, subtask_done: 0, dependency_total: 0, blocked_by_count: 0
};
const task = (patch: Partial<TaskSummary>): TaskSummary => ({ ...base, ...patch });
const today = "2026-12-17";

describe("deadlineState", () => {
  it("classifica prazos conforme o briefing", () => {
    expect(deadlineState(task({}), today)).toBe("No deadline");
    expect(deadlineState(task({ due_date: "2026-12-16" }), today)).toBe("Overdue");
    expect(deadlineState(task({ due_date: today }), today)).toBe("On time");
    expect(deadlineState(task({ status: "Done", due_date: "2026-12-16", completed_at: "2026-12-16T18:00:00Z" }), today)).toBe("Done on time");
    expect(deadlineState(task({ status: "Done", due_date: "2026-12-10", completed_at: "2026-12-12T09:00:00Z" }), today)).toBe("Done late");
  });
});

describe("filtros e ordenação", () => {
  const tasks = [
    task({ id: "1", priority: "Low", due_date: "2026-12-20", projects: [{ id: "p1", name: "A" }, { id: "p2", name: "B" }] }),
    task({ id: "2", priority: "Urgent", due_date: "2026-12-18", assignees: [{ id: "u1", displayName: "Ana" }] }),
    task({ id: "3", priority: "High", status: "Done", description: "Contém palavra-chave orçamento" })
  ];
  it("combina filtros de projeto especiais e responsáveis", () => {
    expect(applyFilters(tasks, { ...EMPTY_FILTERS, projects: ["shared"] }).map(t => t.id)).toEqual(["1"]);
    expect(applyFilters(tasks, { ...EMPTY_FILTERS, projects: ["none"] }).map(t => t.id)).toEqual(["2", "3"]);
    expect(applyFilters(tasks, { ...EMPTY_FILTERS, assignees: ["none"], statuses: ["To do"] }).map(t => t.id)).toEqual(["1"]);
  });
  it("busca na descrição ignorando acentos", () => {
    expect(applyFilters(tasks, { ...EMPTY_FILTERS, search: "orcamento" }).map(t => t.id)).toEqual(["3"]);
  });
  it("ordena por prazo deixando tarefas sem prazo ao final", () => {
    expect(sortTasks(tasks, "due", "asc").map(t => t.id)).toEqual(["2", "1", "3"]);
    expect(sortTasks(tasks, "due", "desc").map(t => t.id)).toEqual(["1", "2", "3"]);
    expect(sortTasks(tasks, "priority", "asc").map(t => t.id)).toEqual(["2", "3", "1"]);
  });
  it("serializa filtros na URL de ida e volta", () => {
    const filters = { ...EMPTY_FILTERS, statuses: ["Doing" as const], projects: ["none"], dueFrom: "2026-12-01", sort: "priority" as const };
    expect(filtersFromParams(filtersToParams(filters, new URLSearchParams("view=list")))).toEqual(filters);
  });
  it("agrupa status desconhecido como Backlog", () => {
    const groups = groupByStatus([task({ status: "Invalido" as never })]);
    expect(groups.Backlog).toHaveLength(1);
  });
});

describe("checklist na descrição", () => {
  it("calcula progresso e alterna itens", () => {
    const text = "Intro\n- [x] um\n- [ ] dois";
    expect(checklistProgress(text)).toEqual({ done: 1, total: 2, percent: 50 });
    expect(checklistProgress(toggleChecklistLine(text, 2)).percent).toBe(100);
    expect(appendChecklistItem(null, "novo")).toBe("- [ ] novo");
  });
});

describe("datas", () => {
  it("normaliza datas da API sem deslocar o dia", () => {
    expect(normalizeDate("2026-12-17")).toBe("2026-12-17");
    expect(normalizeDate("2026-12-17T00:00:00.000Z")).toBe("2026-12-17");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("cores das pessoas", () => {
  it("usa a cor fixa pelo primeiro nome, sem acento nem maiúsculas", () => {
    expect(avatarColor("id-1", "Marina Lomeu")).toBe("#d6487f");
    expect(avatarColor("id-2", "vyctor")).toBe("#2f9e7a");
    expect(avatarColor("id-3", "Dániel Souza")).toBe("#3a6fd1");
  });
  it("cai na paleta calculada para outros nomes", () => {
    expect(avatarColor("abc", "Ana Lima")).toBe(avatarColor("abc"));
  });
});
