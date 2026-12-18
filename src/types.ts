export type TaskStatus = "Backlog" | "To plan" | "To do" | "Doing" | "Waiting" | "To Review" | "Done" | "Discarded";
export type Priority = "Urgent" | "High" | "Medium" | "Low" | "None";
export type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  dueLabel?: string;
  assignees: string[];
  projects: string[];
};

export const STATUSES: TaskStatus[] = ["Backlog", "To plan", "To do", "Doing", "Waiting", "To Review", "Done", "Discarded"];