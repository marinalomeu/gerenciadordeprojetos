import type { Priority, TaskStatus } from "../../types";
import { STATUSES } from "../../types";

export const PRIORITIES: Priority[] = ["Urgent", "High", "Medium", "Low", "None"];

export function isTaskStatus(value: string): value is TaskStatus {
  return STATUSES.includes(value as TaskStatus);
}
export function canAssignMore(currentAssignees: number): boolean {
  return currentAssignees < 3;
}
export function normalizeTaskTitle(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}