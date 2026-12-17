import { describe, expect, it } from "vitest";
import { canAssignMore, isTaskStatus, normalizeTaskTitle, PRIORITIES } from "./rules";

describe("task domain rules", () => {
  it("accepts only the seven canonical statuses", () => {
    expect(isTaskStatus("To Review")).toBe(true);
    expect(isTaskStatus("To review")).toBe(false);
    expect(isTaskStatus("Unknown")).toBe(false);
  });
  it("limits assignees to three", () => {
    expect(canAssignMore(2)).toBe(true);
    expect(canAssignMore(3)).toBe(false);
  });
  it("normalizes titles", () => {
    expect(normalizeTaskTitle("  revisar   contrato  ")).toBe("revisar contrato");
    expect(normalizeTaskTitle("   ")).toBe("");
  });
  it("exposes the agreed priority order", () => {
    expect(PRIORITIES).toEqual(["Urgent", "High", "Medium", "Low", "None"]);
  });
});