import { useEffect } from "react";
import { useRoute } from "./app/router";
import { SessionProvider, useSession } from "./app/session";
import { PlanningProvider } from "./app/planning";
import { WorkspaceProvider } from "./app/workspace";
import { AppShell } from "./components/layout/AppShell";
import { TaskCreatorProvider, useTaskCreator } from "./components/tasks/TaskCreateModal";
import { GoalDetailHost } from "./components/planning/GoalDetail";
import { TaskDetailHost } from "./components/tasks/TaskDetail";
import { BrandLogo } from "./components/ui/BrandLogo";
import { Spinner } from "./components/ui/atoms";
import { ToastProvider } from "./components/ui/Toast";
import { CustomFieldsPage } from "./pages/CustomFieldsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { GoalsPage } from "./pages/GoalsPage";
import { SprintsPage } from "./pages/SprintsPage";
import { LoginPage } from "./pages/LoginPage";
import { SetupPage } from "./pages/SetupPage";
import { NotFoundPage, SettingsPage, TeamPage, TrashPage } from "./pages/OtherPages";
import { ProjectDetailPage, ProjectsPage } from "./pages/ProjectsPage";
import { AllTasksPage, MyTasksPage } from "./pages/TasksPage";

const TITLES: Record<string, string> = {
  dashboard: "Dashboard", "my-tasks": "My Tasks", tasks: "All Tasks", projects: "Projects", sprints: "Sprints", goals: "Metas", team: "Team", trash: "Lixeira", "custom-fields": "Campos personalizados", settings: "Configurações"
};

function Routes() {
  const { segments } = useRoute();
  const [first, second] = segments;
  useEffect(() => { document.title = `${TITLES[first ?? "dashboard"] ?? "Workspace"} | Valor Internacional`; }, [first]);
  switch (first ?? "dashboard") {
    case "dashboard": return <DashboardPage />;
    case "tasks": return <AllTasksPage />;
    case "my-tasks": return <MyTasksPage />;
    case "sprints": return <SprintsPage />;
    case "goals": return <GoalsPage />;
    case "projects": return second ? <ProjectDetailPage key={second} projectId={second} /> : <ProjectsPage />;
    case "team": return <TeamPage />;
    case "trash": return <TrashPage />;
    case "custom-fields": return <CustomFieldsPage />;
    case "settings": return <SettingsPage />;
    default: return <NotFoundPage />;
  }
}

function Workspace() {
  const { openCreate } = useTaskCreator();
  return <AppShell onCreateTask={() => openCreate()}>
    <Routes />
    <TaskDetailHost />
    <GoalDetailHost />
  </AppShell>;
}

function Root() {
  const { state } = useSession();
  const { segments } = useRoute();
  if (segments[0] === "setup" && state.status !== "authenticated") return <SetupPage />;
  if (state.status === "loading") {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-navy-950">
      <BrandLogo className="h-10" /><span className="text-slate-300 [&_*]:text-slate-300"><Spinner label="Carregando workspace…" /></span>
    </div>;
  }
  if (state.status === "anonymous") return <LoginPage apiAvailable={state.apiAvailable} notice={state.notice} />;
  return <WorkspaceProvider key={state.source.mode + state.user.id}>
    <PlanningProvider><TaskCreatorProvider><Workspace /></TaskCreatorProvider></PlanningProvider>
  </WorkspaceProvider>;
}

export default function App() {
  return <ToastProvider><SessionProvider><Root /></SessionProvider></ToastProvider>;
}
