import { useMemo, useState } from "react";
import { Activity, Bell, CalendarDays, ChevronDown, CircleHelp, Command, FolderKanban, LayoutDashboard, ListTodo, Plus, Search, Settings2, SlidersHorizontal, Users, X } from "lucide-react";
import type { Task, TaskStatus } from "./types";
import { STATUSES } from "./types";

const initialTasks: Task[] = [
  { id: "T-104", title: "Revisar apresentação institucional", status: "Doing", priority: "High", dueLabel: "Hoje", assignees: ["ML", "MA"], projects: ["Institucional"] },
  { id: "T-103", title: "Consolidar indicadores da operação", status: "To do", priority: "Urgent", dueLabel: "Hoje", assignees: ["ML"], projects: ["Operação"] },
  { id: "T-102", title: "Atualizar documentação do processo", status: "To review", priority: "Medium", assignees: ["RC"], projects: ["Operação"] },
  { id: "T-101", title: "Mapear oportunidades de automação", status: "Backlog", priority: "Low", assignees: ["MA"], projects: ["Institucional", "Operação"] },
  { id: "T-100", title: "Preparar pauta da reunião semanal", status: "Done", priority: "None", dueLabel: "Ontem", assignees: ["RC"], projects: [] }
];

const nav = [
  { label: "Workspace", items: [{ label: "Dashboard", icon: LayoutDashboard }, { label: "My Tasks", icon: ListTodo }, { label: "All Tasks", icon: FolderKanban, active: true }, { label: "Calendar", icon: CalendarDays }, { label: "Workload", icon: Activity }] },
  { label: "Manage", items: [{ label: "Projects", icon: FolderKanban }, { label: "Team", icon: Users }] }
];

const priorityStyle: Record<string, string> = {
  Urgent: "bg-rose-50 text-rose-700", High: "bg-orange-50 text-orange-700",
  Medium: "bg-amber-50 text-amber-700", Low: "bg-sky-50 text-sky-700", None: "bg-slate-100 text-slate-500"
};
const statusStyle: Record<string, string> = {
  Backlog: "bg-slate-100 text-slate-600", "To plan": "bg-violet-50 text-violet-700",
  "To do": "bg-blue-50 text-blue-700", Doing: "bg-cyan-50 text-cyan-700",
  Waiting: "bg-amber-50 text-amber-700", "To Review": "bg-fuchsia-50 text-fuchsia-700", Done: "bg-emerald-50 text-emerald-700"
};

function App() {
  const [tasks, setTasks] = useState(initialTasks);
  const [query, setQuery] = useState("");
  const [activeStatus, setActiveStatus] = useState<TaskStatus | "All">("All");
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const filtered = useMemo(() => tasks.filter(t =>
    (activeStatus === "All" || t.status === activeStatus) &&
    t.title.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))
  ), [tasks, activeStatus, query]);

  function createTask() {
    const title = newTitle.trim();
    if (!title) return;
    setTasks(current => [{ id: `T-${Math.max(0, ...current.map(t => Number(t.id.slice(2)) || 0)) + 1}`, title, status: "Backlog", priority: "None", assignees: [], projects: [] }, ...current]);
    setNewTitle("");
    setShowCreate(false);
  }

  return <div className="min-h-screen bg-canvas text-ink">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col bg-navy-950 text-white lg:flex">
      <div className="flex h-[76px] items-center border-b border-white/10 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10"><Command size={21} /></div>
        <div className="ml-3 leading-tight"><div className="text-[13px] font-semibold tracking-[.16em]">VALOR</div><div className="text-[10px] tracking-[.22em] text-slate-300">INTERNACIONAL</div></div>
      </div>
      <div className="px-4 pt-5">
        <button className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left hover:bg-white/10">
          <span><span className="block text-xs text-slate-400">Workspace</span><span className="mt-1 block text-sm font-medium">Equipe principal</span></span><ChevronDown size={16} className="text-slate-400" />
        </button>
      </div>
      <nav className="flex-1 space-y-7 px-3 pt-7">{nav.map(group => <div key={group.label}>
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-500">{group.label}</p>
        <div className="space-y-1">{group.items.map(item => <button key={item.label} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${item.active ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/7 hover:text-white"}`}><item.icon size={17} strokeWidth={1.8} />{item.label}</button>)}</div>
      </div>)}</nav>
      <div className="border-t border-white/10 p-3"><button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-300 hover:bg-white/10"><Settings2 size={17}/> Settings</button><div className="mt-3 flex items-center gap-3 rounded-lg bg-white/5 p-3"><div className="avatar bg-[#d8e2df] text-navy-950">ML</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">Marina L.</p><p className="text-xs text-slate-400">Administrator</p></div><ChevronDown size={15} className="text-slate-400"/></div></div>
    </aside>
    <main className="lg:pl-[248px]">
      <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-line bg-white/90 px-5 backdrop-blur md:px-9">
        <div className="flex items-center gap-2 text-sm text-muted"><span>Workspace</span><span>/</span><span className="font-medium text-ink">All Tasks</span></div>
        <div className="flex items-center gap-2"><button aria-label="Ajuda" className="icon-button"><CircleHelp size={18}/></button><button aria-label="Notificações" className="icon-button"><Bell size={18}/></button><div className="avatar bg-[#e5ecea] text-navy-900">ML</div></div>
      </header>
      <div className="mx-auto max-w-[1500px] px-5 py-8 md:px-9">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-muted">Workspace / Tasks</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-950">All Tasks</h1><p className="mt-2 text-sm text-muted">Acompanhe todas as demandas, independentemente do projeto.</p></div>
          <button onClick={() => setShowCreate(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-navy-800"><Plus size={17}/> Nova tarefa</button>
        </div>
        <section className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric label="Total de tarefas" value={tasks.length.toString()} note="No workspace" />
          <Metric label="Em andamento" value={tasks.filter(t=>t.status==="Doing").length.toString()} note="Execução ativa" />
          <Metric label="Aguardando revisão" value={tasks.filter(t=>t.status==="To Review").length.toString()} note="Próxima etapa" />
          <Metric label="Concluídas" value={tasks.filter(t=>t.status==="Done").length.toString()} note="Registradas" />
        </section>
        <section className="mt-8 overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
          <div className="flex flex-col gap-4 border-b border-line p-4 md:flex-row md:items-center md:justify-between md:px-5">
            <div className="flex items-center gap-2"><div className="rounded-lg bg-navy-900 p-2 text-white"><FolderKanban size={17}/></div><div><h2 className="text-sm font-semibold">Board</h2><p className="text-xs text-muted">Visão geral por status</p></div></div>
            <div className="flex flex-wrap items-center gap-2"><div className="relative min-w-[190px] flex-1 md:flex-none"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar tarefas..." className="field-input pl-9"/></div><select value={activeStatus} onChange={e=>setActiveStatus(e.target.value as TaskStatus | "All")} className="field-input w-auto"><option value="All">Todos os status</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select><button className="icon-button"><SlidersHorizontal size={17}/></button></div>
          </div>
          <div className="grid gap-4 overflow-x-auto p-4 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
            {STATUSES.map(status => <div key={status} className="min-w-[205px]">
              <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${status==="Done"?"bg-emerald-500":status==="Doing"?"bg-cyan-500":status==="Waiting"?"bg-amber-500":"bg-slate-400"}`}/><h3 className="text-xs font-semibold text-navy-950">{status}</h3><span className="text-xs text-muted">{filtered.filter(t=>t.status===status).length}</span></div><button aria-label={`Adicionar em ${status}`} className="rounded-md p-1 text-muted hover:bg-slate-100" onClick={()=>{setActiveStatus(status);setShowCreate(true)}}><Plus size={15}/></button></div>
              <div className="space-y-2">{filtered.filter(t=>t.status===status).map(task=><article key={task.id} className="rounded-xl border border-line bg-white p-3 transition hover:border-slate-300 hover:shadow-sm"><div className="flex items-start justify-between gap-2"><span className="text-[10px] font-medium text-muted">{task.id}</span><span className={`rounded-md px-2 py-1 text-[10px] font-semibold ${priorityStyle[task.priority]}`}>{task.priority}</span></div><h4 className="mt-2 text-[13px] font-medium leading-5 text-ink">{task.title}</h4><div className="mt-3 flex flex-wrap gap-1">{task.projects.length?task.projects.map(p=><span key={p} className="rounded-md bg-slate-100 px-2 py-1 text-[10px] text-slate-600">{p}</span>):<span className="text-[10px] text-muted">Sem projeto</span>}</div><div className="mt-3 flex items-center justify-between border-t border-line pt-2.5"><span className="text-[10px] text-muted">{task.dueLabel??"Sem prazo"}</span><div className="flex -space-x-1">{task.assignees.map(a=><span key={a} className="avatar h-6 w-6 border-2 border-white text-[9px]">{a}</span>)}{!task.assignees.length&&<span className="text-[10px] text-muted">Sem responsável</span>}</div></div></article>)}</div>
            </div>)}
          </div>
        </section>
        <p className="mt-4 text-center text-xs text-muted">Prévia de interface · dados demonstrativos locais · ainda não conectada ao banco.</p>
      </div>
    </main>
    {showCreate&&<div className="fixed inset-0 z-30 flex items-center justify-center bg-navy-950/40 p-4"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-navy-950">Nova tarefa</h2><button onClick={()=>setShowCreate(false)} className="icon-button"><X size={18}/></button></div><label className="mt-5 block text-sm font-medium">Título</label><input autoFocus value={newTitle} onChange={e=>setNewTitle(e.target.value)} onKeyDown={e=>e.key==="Enter"&&createTask()} placeholder="Descreva a tarefa" className="field-input mt-2 w-full"/><div className="mt-6 flex justify-end gap-2"><button onClick={()=>setShowCreate(false)} className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-slate-100">Cancelar</button><button onClick={createTask} disabled={!newTitle.trim()} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">Criar tarefa</button></div></div></div>}
  </div>;
}

function Metric({label,value,note}:{label:string;value:string;note:string}) {
  return <div className="rounded-2xl border border-line bg-white p-4 shadow-soft md:p-5"><p className="text-xs text-muted">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-navy-950">{value}</p><p className="mt-1 text-[11px] text-muted">{note}</p></div>;
}
export default App;