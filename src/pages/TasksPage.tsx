import { useCallback } from "react";
import { Plus } from "lucide-react";
import type { TaskSummary } from "../lib/api/contracts";
import { useAuth } from "../app/session";
import { useWorkspace } from "../app/workspace";
import { PageHeader } from "../components/layout/AppShell";
import { useTaskCreator } from "../components/tasks/TaskCreateModal";
import { TaskViews, ViewTabs } from "../components/tasks/TaskViews";

export function AllTasksPage() {
  const { canCreateTask } = useWorkspace();
  const { openCreate } = useTaskCreator();
  return <>
    <PageHeader breadcrumb={<span>Workspace</span>} title="All Tasks" description="Todas as tarefas da equipe, com ou sem projeto. Tarefas compartilhadas aparecem uma única vez."
      actions={canCreateTask && <button className="btn-primary" onClick={() => openCreate()}><Plus size={16} /> Nova tarefa</button>}>
      <ViewTabs />
    </PageHeader>
    <TaskViews scope={{}} emptyTitle="Nenhuma tarefa no workspace" emptyDescription="Crie a primeira tarefa. Ela pode ficar sem projeto ou ser associada a um ou mais projetos." />
  </>;
}

export function MyTasksPage() {
  const { user } = useAuth();
  const { canCreateTask } = useWorkspace();
  const { openCreate } = useTaskCreator();
  const mine = useCallback((t: TaskSummary) => t.assignees.some(a => a.id === user.id), [user.id]);
  return <>
    <PageHeader breadcrumb={<span>Workspace</span>} title="My Tasks" description="Tarefas em que você é responsável."
      actions={canCreateTask && <button className="btn-primary" onClick={() => openCreate({ assigneeIds: [user.id] })}><Plus size={16} /> Nova tarefa</button>}>
      <ViewTabs />
    </PageHeader>
    <TaskViews scope={{ assigneeId: user.id }} baseFilter={mine} emptyTitle="Nenhuma tarefa atribuída a você" emptyDescription="Quando alguém atribuir uma tarefa a você, ela aparecerá aqui." />
  </>;
}
