import type { ReactNode } from "react";
import { CornerDownRight, Link2, Lock } from "lucide-react";
import type { TaskSummary } from "../../lib/api/contracts";
import { Tag } from "../ui/atoms";

/** Cores das relações entre tarefas (D-157). */
export const RELATION_COLORS = {
  subtask: "#7b68d4",
  blocked: "#d1566b",
  linked: "#2f9e7a",
  checklist: "#2f9e7a",
  dependency: "#d9822b",
  links: "#3a7ca5",
  time: "#d1566b",
  fields: "#4a6fd1"
} as const;

/** Selo "Subtarefa", com o nome da tarefa mãe na dica. */
export function SubtaskBadge({ task, compact }: { task: Pick<TaskSummary, "parent_task_id" | "parent_title">; compact?: boolean }) {
  if (!task.parent_task_id) return null;
  return <Tag compact={compact} color={RELATION_COLORS.subtask} title={task.parent_title ? `Subtarefa de “${task.parent_title}”` : "Subtarefa"}>
    <CornerDownRight size={compact ? 10 : 11} strokeWidth={2.5} />Subtarefa
  </Tag>;
}

/** Selo de dependência: bloqueada (dependências em aberto) ou liberada (todas concluídas). */
export function DependencyBadge({ task, compact }: { task: Pick<TaskSummary, "dependency_total" | "blocked_by_count">; compact?: boolean }) {
  if (!task.dependency_total) return null;
  if (task.blocked_by_count > 0) {
    const n = task.blocked_by_count;
    return <Tag compact={compact} color={RELATION_COLORS.blocked} title={`Depende de ${n} tarefa${n === 1 ? "" : "s"} ainda em aberto`}>
      <Lock size={compact ? 10 : 11} strokeWidth={2.5} />Bloqueada
    </Tag>;
  }
  return <Tag compact={compact} color={RELATION_COLORS.linked} title="Todas as dependências foram concluídas">
    <Link2 size={compact ? 10 : 11} strokeWidth={2.5} />Liberada
  </Tag>;
}

/** Ícone colorido de seção do detalhe da tarefa. */
export function IconTile({ color, children, size = 26 }: { color: string; children: ReactNode; size?: number }) {
  return <span className="inline-flex flex-none items-center justify-center rounded-lg" style={{ width: size, height: size, color, background: `${color}1c`, boxShadow: `inset 0 0 0 1px ${color}2e` }}>{children}</span>;
}
