import type { TaskStatus } from "../lib/api/contracts";

/**
 * Recursos visuais cujo backend AINDA NÃO existe: histórico de atividades,
 * dependências e estimativa de duração. Só são preenchidos no modo
 * demonstração; no modo API as seções exibem "aguardando API".
 */
export interface PersonRef { id: string; displayName: string }
export interface ActivityEntry { id: string; actor: PersonRef; text: string; at: string }
export interface DependencyRef { id: string; title: string; status: TaskStatus }

export interface DemoTaskExtras {
  activity: ActivityEntry[];
  blockedBy: DependencyRef[];
  blocking: DependencyRef[];
  estimateMinutes: number | null;
}

export interface DemoOnlyExtras {
  get(taskId: string): DemoTaskExtras;
}
