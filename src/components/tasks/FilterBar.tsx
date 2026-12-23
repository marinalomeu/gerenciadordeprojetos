import { useRef, useState, type ReactNode } from "react";
import { ArrowDownUp, Bookmark, Check, ChevronDown, ListFilter, Search, X } from "lucide-react";
import { useWorkspace } from "../../app/workspace";
import { activeFilterCount, EMPTY_FILTERS, type SortKey, type TaskFilters } from "../../utils/tasks";
import { DEADLINE_META, DEADLINE_ORDER, PRIORITY_ORDER, STATUS_ORDER, projectColor } from "../../utils/tokens";
import { Avatar, PendingApiBadge, PriorityFlag, StatusDot } from "../ui/atoms";
import { PORTFOLIO } from "../../app/portfolio";
import { MenuItem, MenuLabel, Popover } from "../ui/Popover";

interface Option { value: string; label: string; icon?: ReactNode }

function MultiSelect({ label, options, value, onChange }: { label: string; options: Option[]; value: string[]; onChange(v: string[]): void }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const selected = options.filter(o => value.includes(o.value));
  const summary = selected.length === 0 ? null : selected.length === 1 ? selected[0].label : `${selected.length} selecionados`;
  return <>
    <button ref={anchor} className="chip-button" data-active={!!selected.length} onClick={() => setOpen(o => !o)} aria-haspopup="listbox">
      {label}{summary && <span className="max-w-[120px] truncate font-semibold">: {summary}</span>}<ChevronDown size={13} className="text-muted" />
    </button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={240}>
      <MenuLabel>{label}</MenuLabel>
      {options.map(o => {
        const on = value.includes(o.value);
        return <MenuItem key={o.value} active={on} onClick={() => onChange(on ? value.filter(v => v !== o.value) : [...value, o.value])} icon={o.icon}>
          <span className="flex-1 truncate">{o.label}</span>{on && <Check size={14} />}
        </MenuItem>;
      })}
      {value.length > 0 && <button className="mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] text-muted hover:bg-canvas" onClick={() => onChange([])}>Limpar seleção</button>}
    </Popover>
  </>;
}

function DateRange({ label, from, to, onChange }: { label: string; from: string; to: string; onChange(from: string, to: string): void }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const active = !!(from || to);
  return <>
    <button ref={anchor} className="chip-button" data-active={active} onClick={() => setOpen(o => !o)}>
      {label}{active && <span className="font-semibold">: {from || "…"} → {to || "…"}</span>}<ChevronDown size={13} className="text-muted" />
    </button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={250}>
      <MenuLabel>{label}</MenuLabel>
      <div className="space-y-2 px-1.5 pb-1.5">
        <label className="block text-[12px] text-muted">De<input type="date" className="field-input mt-1" value={from} onChange={e => onChange(e.target.value, to)} /></label>
        <label className="block text-[12px] text-muted">Até<input type="date" className="field-input mt-1" value={to} onChange={e => onChange(from, e.target.value)} /></label>
        {active && <button className="w-full rounded-lg px-2 py-1.5 text-left text-[12px] text-muted hover:bg-canvas" onClick={() => onChange("", "")}>Limpar período</button>}
      </div>
    </Popover>
  </>;
}

const SORTS: [SortKey, string][] = [["due", "Due date"], ["priority", "Prioridade"], ["created", "Data de criação"], ["title", "Título"]];

function SortMenu({ filters, onChange }: { filters: TaskFilters; onChange(f: TaskFilters): void }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button ref={anchor} className="chip-button" onClick={() => setOpen(o => !o)}><ArrowDownUp size={14} /> <span className="hidden sm:inline">{SORTS.find(s => s[0] === filters.sort)?.[1]}</span></button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={220} align="end">
      <MenuLabel>Ordenar por</MenuLabel>
      {SORTS.map(([key, label]) => <MenuItem key={key} active={filters.sort === key} onClick={() => onChange({ ...filters, sort: key })}><span className="flex-1">{label}</span>{filters.sort === key && <Check size={14} />}</MenuItem>)}
      <MenuLabel>Direção</MenuLabel>
      <MenuItem active={filters.dir === "asc"} onClick={() => onChange({ ...filters, dir: "asc" })}><span className="flex-1">Crescente</span>{filters.dir === "asc" && <Check size={14} />}</MenuItem>
      <MenuItem active={filters.dir === "desc"} onClick={() => onChange({ ...filters, dir: "desc" })}><span className="flex-1">Decrescente</span>{filters.dir === "desc" && <Check size={14} />}</MenuItem>
      <p className="px-2.5 pb-1 pt-1 text-[11px] text-muted">No Board e na Lista a ordenação vale dentro de cada status.</p>
    </Popover>
  </>;
}

/** Barra superior de filtros com painel expansível (D-101). */
export function FilterBar({ filters, onChange, hide = [], resultCount }: { filters: TaskFilters; onChange(f: TaskFilters): void; hide?: ("projects" | "assignees")[]; resultCount: number }) {
  const { members, projects } = useWorkspace();
  const count = activeFilterCount(filters);
  const [expanded, setExpanded] = useState(count > 0);
  const set = <K extends keyof TaskFilters>(key: K, value: TaskFilters[K]) => onChange({ ...filters, [key]: value });
  const clear = () => onChange({ ...EMPTY_FILTERS, sort: filters.sort, dir: filters.dir });

  return <div className="border-b border-line bg-white/60 px-4 py-2.5 md:px-8">
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input value={filters.search} onChange={e => set("search", e.target.value)} placeholder="Buscar por título ou descrição…" aria-label="Buscar tarefas" className="field-input min-h-[34px] pl-9 pr-8" />
        {filters.search && <button aria-label="Limpar busca" onClick={() => set("search", "")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink"><X size={14} /></button>}
      </div>
      <button className="chip-button" data-active={expanded || count > 0} aria-expanded={expanded} onClick={() => setExpanded(e => !e)}>
        <ListFilter size={14} /> Filtros{count > 0 && <span className="rounded-full bg-navy-900 px-1.5 text-[10px] font-semibold text-white">{count}</span>}
      </button>
      <SortMenu filters={filters} onChange={onChange} />
      {(count > 0 || filters.search) && <button className="btn-ghost px-2 py-1 text-[12px]" onClick={clear}><X size={13} /> Limpar</button>}
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden text-[12px] tabular-nums text-muted md:inline">{resultCount} resultado{resultCount === 1 ? "" : "s"}</span>
        <button className="chip-button hidden sm:inline-flex" disabled title="Visualizações salvas privadas: aguardando API"><Bookmark size={14} /> Salvar visualização</button>
      </div>
    </div>
    {expanded && <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-2.5 animate-fade">
      <MultiSelect label="Status" value={filters.statuses} onChange={v => set("statuses", v as TaskFilters["statuses"])}
        options={STATUS_ORDER.map(s => ({ value: s, label: s, icon: <StatusDot status={s} size={8} /> }))} />
      <MultiSelect label="Prioridade" value={filters.priorities} onChange={v => set("priorities", v as TaskFilters["priorities"])}
        options={PRIORITY_ORDER.map(p => ({ value: p, label: p, icon: <PriorityFlag priority={p} showLabel={false} /> }))} />
      {!hide.includes("assignees") && <MultiSelect label="Responsável" value={filters.assignees} onChange={v => set("assignees", v)}
        options={[{ value: "none", label: "Sem responsável" }, ...members.map(m => ({ value: m.id, label: m.displayName, icon: <Avatar id={m.id} name={m.displayName} size={18} /> }))]} />}
      {!hide.includes("projects") && <MultiSelect label="Projeto" value={filters.projects} onChange={v => set("projects", v)}
        options={[{ value: "none", label: "Sem projeto" }, { value: "shared", label: "Compartilhadas (2+ projetos)" },
          ...projects.filter(p => p.canViewContent).map(p => ({ value: p.id, label: p.name, icon: <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: projectColor(p.id) }} /> }))]} />}
      <MultiSelect label="Prazo" value={filters.deadlines} onChange={v => set("deadlines", v as TaskFilters["deadlines"])}
        options={DEADLINE_ORDER.map(d => ({ value: d, label: d, icon: <span className="h-2 w-2 rounded-full" style={{ background: DEADLINE_META[d].color }} /> }))} />
      <DateRange label="Start date" from={filters.startFrom} to={filters.startTo} onChange={(a, b) => onChange({ ...filters, startFrom: a, startTo: b })} />
      <DateRange label="Due date" from={filters.dueFrom} to={filters.dueTo} onChange={(a, b) => onChange({ ...filters, dueFrom: a, dueTo: b })} />
      {!PORTFOLIO && <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">Criador <PendingApiBadge /></span>}
    </div>}
  </div>;
}
