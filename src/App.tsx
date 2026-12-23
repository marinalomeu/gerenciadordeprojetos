import { lazy, Suspense, useEffect } from "react";
import { useRoute } from "./app/router";
import { PORTFOLIO } from "./app/portfolio";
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
import { LoginPage } from "./pages/LoginPage";

// Telas carregadas sob demanda: o primeiro acesso baixa só o necessário.
const CustomFieldsPage = lazy(() => import("./pages/CustomFieldsPage").then(m => ({ default: m.CustomFieldsPage })));
const DashboardPage = lazy(() => import("./pages/DashboardPage").then(m => ({ default: m.DashboardPage })));
const GoalsPage = lazy(() => import("./pages/GoalsPage").then(m => ({ default: m.GoalsPage })));
const SprintsPage = lazy(() => import("./pages/SprintsPage").then(m => ({ default: m.SprintsPage })));
const ClaudeConnectPage = lazy(() => import("./pages/ClaudeConnectPage").then(m => ({ default: m.ClaudeConnectPage })));
// Portfólio: a instalação inicial nem entra no build.
const SetupPage = PORTFOLIO ? null : lazy(() => import("./pages/SetupPage").then(m => ({ default: m.SetupPage })));
const NotFoundPage = lazy(() => import("./pages/OtherPages").then(m => ({ default: m.NotFoundPage })));
const SettingsPage = lazy(() => import("./pages/OtherPages").then(m => ({ default: m.SettingsPage })));
const TeamPage = lazy(() => import("./pages/OtherPages").then(m => ({ default: m.TeamPage })));
const TrashPage = lazy(() => import("./pages/OtherPages").then(m => ({ default: m.TrashPage })));
const ProjectDetailPage = lazy(() => import("./pages/ProjectsPage").then(m => ({ default: m.ProjectDetailPage })));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage").then(m => ({ default: m.ProjectsPage })));
const AllTasksPage = lazy(() => import("./pages/TasksPage").then(m => ({ default: m.AllTasksPage })));
const MyTasksPage = lazy(() => import("./pages/TasksPage").then(m => ({ default: m.MyTasksPage })));

const PageFallback = () => <div className="flex justify-center py-16"><Spinner label="Carregando…" /></div>;

const TITLES: Record<string, string> = {
  dashboard: "Dashboard", "my-tasks": "My Tasks", tasks: "All Tasks", projects: "Projects", sprints: "Sprints", goals: "Metas", team: "Team", trash: "Lixeira", "custom-fields": "Campos personalizados", settings: "Configurações"
};

function Routes() {
  const { segments } = useRoute();
  const [first, second] = segments;
  useEffect(() => { document.title = `${TITLES[first ?? "dashboard"] ?? "Workspace"} | ${PORTFOLIO ? "Gerenciador de projetos (demo)" : "Valor Internacional"}`; }, [first]);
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
    <Suspense fallback={<PageFallback />}><Routes /></Suspense>
    <TaskDetailHost />
    <GoalDetailHost />
  </AppShell>;
}

function Root() {
  const { state } = useSession();
  const { segments } = useRoute();
  if (SetupPage && segments[0] === "setup" && state.status !== "authenticated") return <Suspense fallback={<PageFallback />}><SetupPage /></Suspense>;
  if (state.status === "loading") {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-navy-950">
      <BrandLogo className="h-10" /><span className="text-slate-300 [&_*]:text-slate-300"><Spinner label="Carregando workspace…" /></span>
    </div>;
  }
  // D-160: o pedido de conexão do Claude fica no endereço; depois do login a tela de consentimento abre sozinha.
  const connectingClaude = segments[0] === "conectar-claude";
  if (state.status === "anonymous") return <LoginPage apiAvailable={state.apiAvailable} notice={state.notice ?? (connectingClaude ? "Entre na sua conta para conectar o Claude." : undefined)} />;
  if (connectingClaude) return <Suspense fallback={<PageFallback />}><ClaudeConnectPage /></Suspense>;
  return <WorkspaceProvider key={state.source.mode + state.user.id}>
    <PlanningProvider><TaskCreatorProvider><Workspace /></TaskCreatorProvider></PlanningProvider>
  </WorkspaceProvider>;
}

export default function App() {
  return <ToastProvider><SessionProvider><Root /></SessionProvider></ToastProvider>;
}
