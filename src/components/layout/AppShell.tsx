import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity, CalendarDays, ChevronDown, CircleUser, FlaskConical, FolderKanban, LayoutDashboard, ListChecks, Lock, LogOut,
  Menu, Plus, Rocket, Settings2, SlidersHorizontal, Target, Trash2, Users, X, type LucideIcon
} from "lucide-react";
import { hrefTo, useRoute } from "../../app/router";
import { useAuth } from "../../app/session";
import { useWorkspace } from "../../app/workspace";
import { projectColor } from "../../utils/tokens";
import { Avatar } from "../ui/atoms";
import { BrandLogo } from "../ui/BrandLogo";
import { MenuDivider, MenuItem, Popover } from "../ui/Popover";

interface NavLink { label: string; icon: LucideIcon; href: string; match: (path: string, view: string | null) => boolean }

const WORKSPACE_LINKS: NavLink[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: hrefTo("/dashboard"), match: p => p === "/dashboard" },
  { label: "My Tasks", icon: ListChecks, href: hrefTo("/my-tasks"), match: p => p === "/my-tasks" },
  { label: "All Tasks", icon: FolderKanban, href: hrefTo("/tasks"), match: (p, v) => p === "/tasks" && v !== "calendar" && v !== "workload" },
  { label: "Calendar", icon: CalendarDays, href: hrefTo("/tasks", { view: "calendar" }), match: (p, v) => p === "/tasks" && v === "calendar" },
  { label: "Workload", icon: Activity, href: hrefTo("/tasks", { view: "workload" }), match: (p, v) => p === "/tasks" && v === "workload" },
  { label: "Sprints", icon: Rocket, href: hrefTo("/sprints"), match: p => p === "/sprints" },
  { label: "Metas", icon: Target, href: hrefTo("/goals"), match: p => p === "/goals" }
];
const MANAGE_LINKS: NavLink[] = [
  { label: "Projects", icon: FolderKanban, href: hrefTo("/projects"), match: p => p === "/projects" },
  { label: "Team", icon: Users, href: hrefTo("/team"), match: p => p === "/team" },
  { label: "Campos", icon: SlidersHorizontal, href: hrefTo("/custom-fields"), match: p => p === "/custom-fields" },
  { label: "Lixeira", icon: Trash2, href: hrefTo("/trash"), match: p => p === "/trash" }
];

function SidebarLink({ link, active, onNavigate }: { link: NavLink; active: boolean; onNavigate?(): void }) {
  return <a href={link.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
    className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition ${active ? "bg-white/[.12] font-medium text-white before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-[#8cc4d4]" : "text-slate-300 hover:bg-white/[.07] hover:text-white"}`}>
    <link.icon size={17} strokeWidth={1.8} className={active ? "text-[#a9d6e2]" : "text-slate-400 group-hover:text-slate-200"} />{link.label}
  </a>;
}

function Sidebar({ onNavigate, onCreateTask }: { onNavigate?(): void; onCreateTask(): void }) {
  const { path, params, segments } = useRoute();
  const { projects, canCreateTask } = useWorkspace();
  const { user, logout } = useAuth();
  const view = params.get("view");
  const userAnchor = useRef<HTMLButtonElement>(null);
  const [userOpen, setUserOpen] = useState(false);

  return <div className="flex h-full flex-col bg-[linear-gradient(180deg,#1b3245_0%,#152635_100%)] text-white">
    <div className="flex h-[64px] flex-none items-center px-5">
      <a href={hrefTo("/dashboard")} onClick={onNavigate} className="flex items-center" aria-label="Início"><BrandLogo /></a>
    </div>
    {canCreateTask && <div className="px-3 pb-2">
      <button onClick={onCreateTask} className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/[.1] px-3 py-2 text-[13px] font-medium text-white transition hover:bg-white/[.16]">
        <Plus size={16} /> Nova tarefa
      </button>
    </div>}
    <nav aria-label="Navegação principal" className="scroll-thin flex-1 space-y-6 overflow-y-auto px-3 pb-4 pt-3">
      <div>
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-500">Workspace</p>
        <div className="space-y-0.5">{WORKSPACE_LINKS.map(link => <SidebarLink key={link.label} link={link} active={link.match(path, view)} onNavigate={onNavigate} />)}</div>
      </div>
      <div>
        <div className="flex items-center justify-between px-3 pb-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-slate-500">Projetos</p>
          <a href={hrefTo("/projects")} onClick={onNavigate} className="text-[11px] text-slate-400 hover:text-white">Ver todos</a>
        </div>
        <div className="space-y-0.5">
          {projects.slice(0, 8).map(project => {
            const active = segments[0] === "projects" && segments[1] === project.id;
            return <a key={project.id} href={hrefTo(`/projects/${project.id}`)} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-1.5 text-[13px] transition ${active ? "bg-white/[.13] text-white" : "text-slate-300 hover:bg-white/[.07] hover:text-white"}`}>
              <span className="h-2.5 w-2.5 flex-none rounded-full ring-2 ring-white/10" style={{ background: projectColor(project.id) }} />
              <span className="flex-1 truncate">{project.name}</span>
              {project.isRestricted && <Lock size={12} className="text-slate-500" aria-label="Projeto restrito" />}
            </a>;
          })}
          {!projects.length && <p className="px-3 py-1 text-[12px] text-slate-500">Nenhum projeto ainda.</p>}
        </div>
      </div>
      <div>
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-500">Gestão</p>
        <div className="space-y-0.5">{MANAGE_LINKS.map(link => <SidebarLink key={link.label} link={link} active={link.match(path, view)} onNavigate={onNavigate} />)}</div>
      </div>
    </nav>
    <div className="flex-none border-t border-white/10 p-3">
      <a href={hrefTo("/settings")} onClick={onNavigate} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] ${path === "/settings" ? "bg-white/[.13] text-white" : "text-slate-300 hover:bg-white/[.07] hover:text-white"}`}><Settings2 size={17} strokeWidth={1.8} /> Configurações</a>
      <button ref={userAnchor} onClick={() => setUserOpen(o => !o)} className="mt-2 flex w-full items-center gap-3 rounded-lg bg-white/[.05] p-2.5 text-left hover:bg-white/[.09]">
        <Avatar id={user.id} name={user.displayName} size={30} />
        <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{user.displayName}</span><span className="block text-[11px] text-slate-400">{user.role}</span></span>
        <ChevronDown size={15} className="text-slate-400" />
      </button>
      <Popover anchor={userAnchor} open={userOpen} onClose={() => setUserOpen(false)} width={230}>
        <div className="px-2.5 py-2"><p className="truncate text-[13px] font-medium">{user.displayName}</p><p className="truncate text-[12px] text-muted">{user.email}</p></div>
        <MenuDivider />
        <a href={hrefTo("/settings")} onClick={() => { setUserOpen(false); onNavigate?.(); }} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] hover:bg-canvas"><CircleUser size={15} /> Meu perfil</a>
        <MenuItem danger icon={<LogOut size={15} />} onClick={() => { setUserOpen(false); void logout(); }}>Sair</MenuItem>
      </Popover>
    </div>
  </div>;
}

export function DemoBanner() {
  const { mode } = useWorkspace();
  if (mode !== "demo") return null;
  return <div role="note" className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-center text-[12px] font-medium text-amber-900">
    <FlaskConical size={14} className="flex-none" />
    <span className="hidden sm:inline">Modo demonstração · dados fictícios em memória · nada é enviado ao servidor; recarregar a página restaura os dados iniciais.</span><span className="sm:hidden">Modo demonstração · dados fictícios, nada é salvo</span>
  </div>;
}

export function AppShell({ children, onCreateTask }: { children: ReactNode; onCreateTask(): void }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { path } = useRoute();
  useEffect(() => { setMobileOpen(false); }, [path]);

  return <div className="min-h-screen bg-canvas text-ink">
    <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Pular para o conteúdo</a>
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[244px] lg:block"><Sidebar onCreateTask={onCreateTask} /></aside>
    {mobileOpen && <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-navy-950/50 animate-fade" onClick={() => setMobileOpen(false)} />
      <div className="relative h-full w-[272px] max-w-[85vw] shadow-2xl animate-slide-left">
        <button aria-label="Fechar menu" onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><X size={18} /></button>
        <Sidebar onNavigate={() => setMobileOpen(false)} onCreateTask={() => { setMobileOpen(false); onCreateTask(); }} />
      </div>
    </div>}
    <div className="lg:pl-[244px]">
      <DemoBanner />
      <div className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-navy-950 px-4 lg:hidden">
        <button aria-label="Abrir menu" onClick={() => setMobileOpen(true)} className="rounded-lg p-1.5 text-white hover:bg-white/10"><Menu size={20} /></button>
        <BrandLogo className="h-6" />
      </div>
      <main id="conteudo" className="min-w-0">{children}</main>
    </div>
  </div>;
}

/** Cabeçalho de página consistente: trilha, título, descrição e ações. */
export function PageHeader({ breadcrumb, title, description, actions, children }: { breadcrumb?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return <header className="border-b border-line bg-white/80 bg-[radial-gradient(900px_220px_at_100%_0%,rgba(58,124,165,.09),transparent_70%),radial-gradient(600px_180px_at_0%_0%,rgba(123,104,212,.05),transparent_70%)] px-4 pb-0 pt-6 backdrop-blur md:px-8">
    <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumb && <div className="mb-1.5 flex items-center gap-1.5 text-[12px] text-muted">{breadcrumb}</div>}
        <h1 className="flex items-center gap-2 text-[24px] font-bold text-navy-950 md:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
    {children}
  </header>;
}
