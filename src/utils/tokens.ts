import { PORTFOLIO } from "../app/portfolio";
import type { TaskPriority, TaskStatus } from "../lib/api/contracts";

/** Ordem oficial dos status (D-007). Rótulos permanecem em inglês. */
export const STATUS_ORDER: TaskStatus[] = ["Backlog", "To plan", "To do", "Doing", "Waiting", "To Review", "Done", "Discarded"];
export const PRIORITY_ORDER: TaskPriority[] = ["Urgent", "High", "Medium", "Low", "None"];

/**
 * Cores funcionais de status. Paleta validada para separação em daltonismo;
 * sempre acompanhada de rótulo textual (nunca cor isolada).
 */
export const STATUS_META: Record<TaskStatus, { color: string; soft: string; text: string; hint: string }> = {
  Backlog: { color: "#94a3b8", soft: "#f1f4f7", text: "#475569", hint: "Registrada, ainda não planejada" },
  "To plan": { color: "#a855f7", soft: "#f6efff", text: "#7e22ce", hint: "Selecionada para planejamento" },
  "To do": { color: "#0ea5e9", soft: "#eaf6fd", text: "#0369a1", hint: "Pronta para execução" },
  Doing: { color: "#f59e0b", soft: "#fef6e7", text: "#b45309", hint: "Em execução" },
  Waiting: { color: "#e11d48", soft: "#fdecef", text: "#be123c", hint: "Aguardando dependência ou retorno" },
  "To Review": { color: "#6366f1", soft: "#eef0fe", text: "#4338ca", hint: "Aguardando revisão ou aprovação" },
  Done: { color: "#16a34a", soft: "#eaf7ee", text: "#15803d", hint: "Concluída" },
  Discarded: { color: "#78716c", soft: "#f2f1ef", text: "#57534e", hint: "Descartada, mas mantida para consulta" }
};

export const PRIORITY_META: Record<TaskPriority, { color: string; soft: string; text: string; label: string; rank: number }> = {
  Urgent: { color: "#dc2626", soft: "#fdecec", text: "#b91c1c", label: "Urgent", rank: 0 },
  High: { color: "#ea580c", soft: "#fdf0e8", text: "#c2410c", label: "High", rank: 1 },
  Medium: { color: "#ca8a04", soft: "#fdf7e3", text: "#a16207", label: "Medium", rank: 2 },
  Low: { color: "#3b82f6", soft: "#ecf3fe", text: "#1d4ed8", label: "Low", rank: 3 },
  None: { color: "#a3adb5", soft: "#f2f4f5", text: "#6b7780", label: "None", rank: 4 }
};

export type DeadlineState = "Overdue" | "On time" | "Done on time" | "Done late" | "No deadline";
export const DEADLINE_ORDER: DeadlineState[] = ["Overdue", "On time", "Done on time", "Done late", "No deadline"];
export const DEADLINE_META: Record<DeadlineState, { color: string; soft: string; text: string; label: string }> = {
  Overdue: { color: "#dc2626", soft: "#fdecec", text: "#b91c1c", label: "Overdue" },
  "On time": { color: "#0ea5e9", soft: "#eaf6fd", text: "#0369a1", label: "On time" },
  "Done on time": { color: "#16a34a", soft: "#eaf7ee", text: "#15803d", label: "Done on time" },
  "Done late": { color: "#ea580c", soft: "#fdf0e8", text: "#c2410c", label: "Done late" },
  "No deadline": { color: "#a3adb5", soft: "#f2f4f5", text: "#6b7780", label: "No deadline" }
};

const AVATAR_COLORS = ["#2d4a5e", "#5b7f8c", "#7a6a9a", "#3f7a68", "#9a6b4f", "#46608f", "#8a5a6e", "#5f7347"];

/**
 * Cor fixa de cada pessoa da equipe (D-159), pelo primeiro nome, sem acento e sem diferenciar maiúsculas.
 * Quem não está na lista recebe uma cor da paleta calculada pelo id.
 */
export const PERSON_COLORS: Record<string, string> = PORTFOLIO ? {} : {
  marina: "#d6487f", // rosa
  vyctor: "#2f9e7a", // verde
  daniel: "#3a6fd1"  // azul
};

function firstNameKey(name: string): string {
  return (name.trim().split(/\s+/)[0] ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function avatarColor(seed: string, name?: string): string {
  const fixed = name ? PERSON_COLORS[firstNameKey(name)] : undefined;
  if (fixed) return fixed;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Tons de média saturação: distintos entre si, harmônicos com o azul empoeirado.
const PROJECT_COLORS = ["#3a7ca5", "#2f9e7a", "#7b68d4", "#d9822b", "#d1566b", "#4a6fd1", "#8f9a2f", "#b05fa0"];
// Cores atribuídas pela ordem de criação: projetos diferentes não repetem cor até a 9ª.
const assigned = new Map<string, string>();
export function assignProjectColors(projects: Array<{ id: string; createdAt: string }>): void {
  const ordered = [...projects].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  assigned.clear();
  ordered.forEach((project, index) => assigned.set(project.id, PROJECT_COLORS[index % PROJECT_COLORS.length]));
}

export function projectColor(id: string): string {
  const known = assigned.get(id);
  if (known) return known;
  let hash = 7;
  for (let i = 0; i < id.length; i++) hash = (hash * 17 + id.charCodeAt(i)) | 0;
  return PROJECT_COLORS[Math.abs(hash) % PROJECT_COLORS.length];
}
