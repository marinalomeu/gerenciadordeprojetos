import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Archive, ArchiveRestore, CalendarDays, ChevronRight, FolderKanban, FolderPlus, Globe2, Info, LayoutDashboard, List, Lock, Plus, Settings2, Target, Trash2, Users } from "lucide-react";
import type { ProjectSummary, TaskSummary } from "../lib/api/contracts";
import { hrefTo, navigate, useRoute } from "../app/router";
import { useAuth } from "../app/session";
import { useWorkspace } from "../app/workspace";
import { PageHeader } from "../components/layout/AppShell";
import { ProjectFormModal } from "../components/projects/ProjectFormModal";
import { GoalFormModal } from "../components/planning/GoalFormModal";
import { GoalRow } from "../components/planning/goalParts";
import { usePlanning } from "../app/planning";
import { Avatar, AvatarStack, EmptyState, ErrorState, ProgressBar, Skeleton, StatusBadge, DueLabel } from "../components/ui/atoms";
import { ConfirmDialog } from "../components/ui/Modal";
import { TaskViews } from "../components/tasks/TaskViews";
import { useTaskCreator } from "../components/tasks/TaskCreateModal";
import { formatDateTime, formatShort, normalizeDate } from "../utils/dates";
import { deadlineState, effectiveStatus, isClosed } from "../utils/tasks";
import { STATUS_META, STATUS_ORDER, projectColor } from "../utils/tokens";
import { openTask } from "../app/router";
import { RichText } from "../components/ui/SmartText";
import { firstLine } from "../utils/smartText";

function projectStats(tasks: TaskSummary[], id: string) {
  const list = tasks.filter(t => t.projects.some(p => p.id === id));
  const done = list.filter(t => effectiveStatus(t) === "Done").length;
  // Descartadas não contam como abertas nem entram no percentual (D-158).
  const counted = list.filter(t => effectiveStatus(t) !== "Discarded").length;
  return { list, done, open: counted - done, overdue: list.filter(t => deadlineState(t) === "Overdue").length, pct: counted ? (done / counted) * 100 : 0 };
}

function ProjectCard({ project }: { project: ProjectSummary }) {
  const { tasks, projectDetails } = useWorkspace();
  const s = projectStats(tasks, project.id);
  const members = projectDetails[project.id]?.members ?? [];
  const locked = !project.canViewContent;
  const color = projectColor(project.id);
  return <a href={hrefTo(`/projects/${project.id}`)} className={`card group relative flex flex-col overflow-hidden p-5 pt-6 transition hover:-translate-y-px hover:shadow-soft ${locked ? "bg-canvas/60" : ""}`}>
    <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
    <div className="flex items-start gap-3">
      <span className="font-display flex h-10 w-10 flex-none items-center justify-center rounded-xl text-[15px] font-bold" style={{ background: `${color}1f`, color }}>{project.name.charAt(0).toUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-1.5 truncate text-[15px] font-semibold text-navy-950">{project.name}{project.isRestricted && <Lock size={13} className="flex-none text-muted" aria-label="Restrito" />}</h3>
        <p className="mt-0.5 line-clamp-2 text-[12px] leading-5 text-muted">{locked ? "Projeto restrito. Você não é membro." : firstLine(project.description) || "Sem descrição."}</p>
      </div>
    </div>
    {locked ? <p className="mt-5 flex items-center gap-1.5 text-[12px] text-muted"><Lock size={12} /> Conteúdo disponível apenas para membros</p> : <>
      <div className="mt-5"><ProgressBar value={s.pct} color="#16a34a" label="Concluídas" /></div>
      <div className="mt-4 flex items-center justify-between text-[12px]">
        <div className="flex gap-4 text-muted"><span><strong className="font-semibold text-ink tabular-nums">{s.open}</strong> abertas</span>{s.overdue > 0 && <span className="font-medium text-rose-700">{s.overdue} atrasadas</span>}</div>
        <AvatarStack people={members} size={22} />
      </div>
    </>}
  </a>;
}

export function ProjectsPage() {
  const { projects, status, error, refresh, canCreateProject } = useWorkspace();
  const [creating, setCreating] = useState(false);
  const { user } = useAuth();
  const canSeeArchived = user.role === "Admin" || user.role === "Manager";
  return <>
    <PageHeader breadcrumb={<span>Gestão</span>} title="Projects" description="Projetos do workspace. Tarefas podem pertencer a nenhum, um ou vários projetos."
      actions={canCreateProject && <button className="btn-primary" onClick={() => setCreating(true)}><FolderPlus size={16} /> Novo projeto</button>} />
    <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8">
      {status === "loading" ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-44" />)}</div>
        : status === "error" ? <div className="card"><ErrorState message={error ?? ""} onRetry={() => void refresh()} /></div>
        : projects.length === 0 ? <div className="card"><EmptyState icon={<FolderKanban size={22} />} title="Nenhum projeto ainda"
          description={canCreateProject ? "Crie um projeto para agrupar tarefas relacionadas." : "Administradores e gestores podem criar projetos."}
          action={canCreateProject && <button className="btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> Criar projeto</button>} /></div>
        : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{projects.map(p => <ProjectCard key={p.id} project={p} />)}</div>}
      {canSeeArchived && status === "ready" && <ArchivedProjects />}
      {!canCreateProject && projects.length > 0 && <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted"><Info size={13} /> Somente administradores e gestores podem criar projetos.</p>}
    </div>
    {creating && <ProjectFormModal open onClose={() => setCreating(false)} onSaved={id => navigate(`/projects/${id}`)} />}
  </>;
}

/** Projetos arquivados: visíveis a Admin/Manager via ?includeArchived=true e restauráveis por PATCH { archived: false }. */
function ArchivedProjects() {
  const { source, projects, updateProject } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ProjectSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const activeKey = projects.map(p => p.id).join(",");
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setFailed(false);
    source.listProjects(true).then(res => { if (alive) setItems(res.filter(p => p.archivedAt)); }, () => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [open, source, activeKey]);
  const restore = async (p: ProjectSummary) => {
    setBusy(p.id);
    if (await updateProject(p.id, { archived: false }, `Projeto “${p.name}” restaurado.`)) setItems(list => list?.filter(x => x.id !== p.id) ?? null);
    setBusy(null);
  };
  return <section className="mt-8">
    <button onClick={() => setOpen(v => !v)} aria-expanded={open} className="flex items-center gap-2 text-[13px] font-semibold text-muted hover:text-ink">
      <ChevronRight size={15} className={`transition ${open ? "rotate-90" : ""}`} /><Archive size={15} /> Projetos arquivados{items && <span className="font-normal tabular-nums">({items.length})</span>}
    </button>
    {open && <div className="card mt-3 divide-y divide-line">
      {failed ? <p className="px-5 py-4 text-[13px] text-rose-700">Não foi possível carregar os projetos arquivados.</p>
        : items === null ? <div className="p-4"><Skeleton className="h-10" /></div>
        : items.length === 0 ? <p className="px-5 py-4 text-[13px] text-muted">Nenhum projeto arquivado.</p>
        : items.map(p => <div key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-[13px] font-semibold text-white opacity-70" style={{ background: projectColor(p.id) }}>{p.name.charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{p.name}</p><p className="text-[11px] text-muted">Arquivado em {formatDateTime(p.archivedAt ?? "")}</p></div>
          <button className="btn-secondary py-1.5" disabled={busy === p.id} onClick={() => void restore(p)}><ArchiveRestore size={14} /> Restaurar</button>
        </div>)}
    </div>}
  </section>;
}

type ProjectTab = "overview" | "board" | "list" | "calendar" | "workload";
const TABS: { id: ProjectTab; label: string; icon: typeof List }[] = [
  { id: "overview", label: "Visão geral", icon: LayoutDashboard }, { id: "board", label: "Board", icon: FolderKanban },
  { id: "list", label: "List", icon: List }, { id: "calendar", label: "Calendar", icon: CalendarDays }, { id: "workload", label: "Workload", icon: Activity }
];

function ProjectGoals({ projectId }: { projectId: string }) {
  const { available, goals, canManage } = usePlanning();
  const [creating, setCreating] = useState(false);
  const list = goals.filter(g => g.kind === "project" && g.projectId === projectId);
  return <section className="card overflow-hidden">
    <header className="flex items-center justify-between border-b border-line px-5 py-3">
      <h2 className="flex items-center gap-2 text-[13px] font-semibold"><Target size={15} /> Metas do projeto</h2>
      {canManage && <button className="btn-ghost py-1 text-[12px]" onClick={() => setCreating(true)}><Plus size={14} /> Meta</button>}
    </header>
    {!available ? <div className="p-4"><Skeleton className="h-16" /></div>
      : list.length ? <div className="divide-y divide-line/70">{list.map(g => <GoalRow key={g.id} goal={g} hideProject />)}</div>
      : <p className="px-5 py-5 text-[13px] text-muted">Nenhuma meta para este projeto. <a className="text-navy-800 hover:underline" href={hrefTo("/goals")}>Ver todas as metas</a></p>}
    {creating && <GoalFormModal defaults={{ kind: "project", projectId }} onClose={() => setCreating(false)} />}
  </section>;
}

function Overview({ projectId, description, members, createdAt }: { projectId: string; description: string | null; members: { id: string; displayName: string; email: string }[]; createdAt: string }) {
  const { tasks } = useWorkspace();
  const s = projectStats(tasks, projectId);
  const upcoming = s.list.filter(t => !isClosed(t) && t.due_date).sort((a, b) => (normalizeDate(a.due_date) ?? "").localeCompare(normalizeDate(b.due_date) ?? "")).slice(0, 6);
  return <div className="mx-auto grid max-w-[1500px] gap-4 px-4 py-6 md:px-8 xl:grid-cols-3">
    <section className="card p-5 xl:col-span-2">
      <h2 className="section-title">Descrição e objetivo</h2>
      {description ? <RichText text={description} className="mt-2 text-[14px] leading-6 text-ink" /> : <p className="mt-2 text-[14px] leading-6 text-muted">Sem descrição.</p>}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Total", s.list.length], ["Abertas", s.open], ["Concluídas", s.done], ["Atrasadas", s.overdue]].map(([label, n]) => <div key={label as string} className="rounded-xl bg-canvas px-3 py-2.5">
          <p className="text-[11px] text-muted">{label}</p><p className={`text-xl font-semibold tabular-nums ${label === "Atrasadas" && (n as number) > 0 ? "text-rose-700" : "text-navy-950"}`}>{n}</p></div>)}
      </div>
      <div className="mt-6">
        <h3 className="section-title mb-2">Por status</h3>
        <div className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Distribuição por status">
          {STATUS_ORDER.map(st => { const n = s.list.filter(t => effectiveStatus(t) === st).length; return n ? <span key={st} title={`${st}: ${n}`} style={{ flex: n, background: STATUS_META[st].color }} /> : null; })}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">{STATUS_ORDER.map(st => <span key={st} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: STATUS_META[st].color }} />{st} <strong className="font-medium text-ink tabular-nums">{s.list.filter(t => effectiveStatus(t) === st).length}</strong></span>)}</div>
      </div>
    </section>
    <div className="space-y-4">
      <ProjectGoals projectId={projectId} />
      <section className="card p-5">
        <h2 className="section-title mb-3 flex items-center gap-1.5"><Users size={13} /> Membros</h2>
        <ul className="space-y-2.5">{members.map(m => <li key={m.id} className="flex items-center gap-2.5"><Avatar id={m.id} name={m.displayName} size={28} /><span className="min-w-0"><span className="block truncate text-[13px] font-medium">{m.displayName}</span><span className="block truncate text-[11px] text-muted">{m.email}</span></span></li>)}</ul>
        <p className="mt-4 text-[11px] text-muted">Criado em {formatShort(normalizeDate(createdAt) ?? "")}</p>
      </section>
      <section className="card p-5">
        <h2 className="section-title mb-3">Próximas entregas</h2>
        {upcoming.length ? <ul className="space-y-1">{upcoming.map(t => <li key={t.id}><button onClick={() => openTask(t.id)} className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-canvas">
          <span className="min-w-0 flex-1 truncate text-[13px]">{t.title}</span><StatusBadge status={effectiveStatus(t)} compact /><DueLabel date={normalizeDate(t.due_date)} state={deadlineState(t)} compact />
        </button></li>)}</ul> : <p className="text-[13px] text-muted">Nenhuma entrega com prazo definido.</p>}
      </section>
    </div>
  </div>;
}

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const { projects, projectDetails, status, error, refresh, canCreateTask, deleteProject, updateProject } = useWorkspace();
  const { user } = useAuth();
  const { params, setParams } = useRoute();
  const { openCreate } = useTaskCreator();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const summary = projects.find(p => p.id === projectId);
  const detail = projectDetails[projectId];
  const tab = (TABS.some(t => t.id === params.get("view")) ? params.get("view") : "board") as ProjectTab;
  const inProject = useCallback((t: TaskSummary) => t.projects.some(p => p.id === projectId), [projectId]);
  const scope = useMemo(() => ({ projectId }), [projectId]);

  if (status === "loading") return <div className="p-8"><Skeleton className="h-10 w-64" /><Skeleton className="mt-6 h-72 w-full" /></div>;
  if (status === "error") return <ErrorState message={error ?? ""} onRetry={() => void refresh()} />;
  if (!summary) return <EmptyState icon={<FolderKanban size={22} />} title="Projeto não encontrado" description="Ele pode ter sido excluído ou o link está incorreto." action={<a className="btn-secondary" href={hrefTo("/projects")}>Ver projetos</a>} />;

  if (!summary.canViewContent) {
    return <>
      <PageHeader breadcrumb={<a href={hrefTo("/projects")} className="hover:underline">Projects</a>} title={<><span className="h-3.5 w-3.5 rounded" style={{ background: projectColor(summary.id) }} />{summary.name}<Lock size={18} className="text-muted" /></>} />
      <EmptyState icon={<Lock size={22} />} title="Projeto restrito" description="Você pode ver que este projeto existe, mas somente membros podem abri-lo e visualizar suas tarefas. Solicite acesso ao criador do projeto, a um gestor ou administrador." />
    </>;
  }

  const project = detail?.project.canViewContent ? detail.project : null;
  const permissions = detail?.permissions;
  const canManage = permissions?.canManage ?? (user.role === "Admin" || user.role === "Manager");
  const canDelete = permissions?.canDelete ?? user.role === "Admin";

  return <>
    <PageHeader breadcrumb={<a href={hrefTo("/projects")} className="hover:underline">Projects</a>}
      title={<><span className="h-3.5 w-3.5 flex-none rounded" style={{ background: projectColor(summary.id) }} /><span className="truncate">{summary.name}</span>
        <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-muted">{summary.isRestricted ? <><Lock size={11} /> Restrito</> : <><Globe2 size={11} /> Geral</>}</span></>}
      description={firstLine(summary.description) || undefined}
      actions={<>
        {detail?.members && <AvatarStack people={detail.members} size={28} />}
        {canManage && <button className="btn-secondary" onClick={() => setEditing(true)} disabled={!detail}><Settings2 size={15} /> Configurar</button>}
        {canManage && <button className="icon-button" aria-label="Arquivar projeto" title="Arquivar projeto" onClick={() => setConfirmArchive(true)}><Archive size={16} /></button>}
        {canDelete && <button className="icon-button hover:text-rose-600" aria-label="Excluir projeto" title="Excluir projeto" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /></button>}
        {canCreateTask && <button className="btn-primary" onClick={() => openCreate({ lockedProjectId: projectId, projectIds: [projectId] })}><Plus size={16} /> Nova tarefa</button>}
      </>}>
      <nav role="tablist" aria-label="Seções do projeto" className="scroll-thin -mb-px flex gap-1 overflow-x-auto">
        {TABS.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setParams(p => { p.set("view", t.id); }, { replace: false })}
          className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 pb-2.5 pt-1 text-[13px] font-medium ${tab === t.id ? "border-navy-900 text-navy-950" : "border-transparent text-muted hover:text-ink"}`}><t.icon size={15} />{t.label}</button>)}
      </nav>
    </PageHeader>
    {tab === "overview"
      ? (project ? <Overview projectId={projectId} description={project.description} members={detail?.members ?? []} createdAt={project.createdAt} /> : <div className="p-8"><Skeleton className="h-60" /></div>)
      : <TaskViews scope={scope} baseFilter={inProject} emptyTitle="Nenhuma tarefa neste projeto" emptyDescription="Tarefas criadas aqui são associadas automaticamente ao projeto e podem ser vinculadas a outros." />}
    {editing && detail && <ProjectFormModal open detail={detail} onClose={() => setEditing(false)} />}
    <ConfirmDialog open={confirmArchive} title="Arquivar projeto?" confirmLabel="Arquivar"
      message={<><p>O projeto <strong className="font-semibold">{summary.name}</strong> sairá da lista de projetos ativos.</p><p className="mt-2 text-muted">As tarefas continuam existindo. Admins e Managers podem restaurá-lo em Projects › Projetos arquivados.</p></>}
      onCancel={() => setConfirmArchive(false)} onConfirm={async () => { setConfirmArchive(false); if (await updateProject(projectId, { archived: true }, `Projeto “${summary.name}” arquivado.`)) navigate("/projects"); }} />
    <ConfirmDialog open={confirmDelete} danger title="Excluir projeto?" confirmLabel="Excluir definitivamente"
      message={<><p>O projeto <strong className="font-semibold">{summary.name}</strong> será excluído definitivamente.</p><p className="mt-2 text-muted">{summary.isRestricted
        ? "Como o projeto é restrito, as tarefas que só pertencem a ele vão para a lixeira (restauráveis por 60 dias) e continuam visíveis apenas para quem participava do projeto. Tarefas que também estão em outros projetos seguem neles."
        : "As tarefas não são apagadas: elas apenas deixam de estar vinculadas a este projeto."} A exclusão do projeto não pode ser desfeita.</p></>}
      onCancel={() => setConfirmDelete(false)} onConfirm={async () => { setConfirmDelete(false); if (await deleteProject(projectId)) navigate("/projects"); }} />
  </>;
}
