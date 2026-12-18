import { useState } from "react";
import { Hash, ListChecks, Plus, Trash2 } from "lucide-react";
import { usePlanning, type GoalInput } from "../../app/planning";
import { useWorkspace } from "../../app/workspace";
import { addDays, todayISO } from "../../utils/dates";
import { parseDecimal, quarterOf, type Goal, type GoalKind, type GoalPeriod, type KeyResult } from "../../utils/planning";
import { Modal } from "../ui/Modal";
import { TaskLinker } from "./goalParts";
import { SmartTextarea } from "../ui/SmartText";

type DraftKr = Omit<KeyResult, "start" | "target" | "current"> & { start: string; target: string; current: string };

const newKr = (): DraftKr => ({ id: `kr-${Math.random().toString(36).slice(2, 8)}`, title: "", type: "number", start: "0", target: "", current: "0", unit: "", taskIds: [] });
const toDraft = (kr: KeyResult): DraftKr => ({ ...kr, start: String(kr.start), target: String(kr.target), current: String(kr.current), unit: kr.unit ?? "" });
const UNIT_SUGGESTIONS = ["R$", "%", "horas", "parcerias", "pessoas", "eventos"];

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange(v: T): void; label: string }) {
  return <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-lg bg-canvas p-0.5">
    {options.map(o => <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
      className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition ${value === o.id ? "bg-white text-navy-950 shadow-soft" : "text-muted hover:text-ink"}`}>{o.label}</button>)}
  </div>;
}

export function GoalFormModal({ goal, defaults, onClose }: { goal?: Goal; defaults?: Partial<GoalInput>; onClose(): void }) {
  const { members, projects } = useWorkspace();
  const { goals, createGoal, updateGoal } = usePlanning();
  const base = goal ?? defaults;
  const today = todayISO();
  const cq = quarterOf(today);
  const [title, setTitle] = useState(base?.title ?? "");
  const [description, setDescription] = useState(base?.description ?? "");
  const [kind, setKind] = useState<GoalKind>(base?.kind ?? "area");
  const [projectId, setProjectId] = useState(base?.projectId ?? "");
  const [ownerKind, setOwnerKind] = useState<"person" | "role">(base?.owner?.kind ?? "person");
  const [memberId, setMemberId] = useState(base?.owner?.kind === "person" ? base.owner.memberId : "");
  const [role, setRole] = useState(base?.owner?.kind === "role" ? base.owner.role : "");
  const initialPeriod: GoalPeriod = base?.period ?? { kind: "quarter", ...cq };
  const [periodKind, setPeriodKind] = useState<GoalPeriod["kind"]>(initialPeriod.kind);
  const [year, setYear] = useState(initialPeriod.kind === "quarter" ? initialPeriod.year : cq.year);
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(initialPeriod.kind === "quarter" ? initialPeriod.quarter : cq.quarter);
  const [startDate, setStart] = useState(initialPeriod.kind === "custom" ? initialPeriod.startDate : today);
  const [endDate, setEnd] = useState(initialPeriod.kind === "custom" ? initialPeriod.endDate : addDays(today, 90));
  const [krs, setKrs] = useState<DraftKr[]>(base?.keyResults?.length ? base.keyResults.map(toDraft) : [newKr()]);
  const [submitted, setSubmitted] = useState(false);

  const roles = Array.from(new Set(goals.flatMap(g => g.owner?.kind === "role" ? [g.owner.role] : [])));
  const visibleProjects = projects.filter(p => p.canViewContent && !p.archivedAt);
  const patchKr = (id: string, patch: Partial<DraftKr>) => setKrs(list => list.map(k => k.id === id ? { ...k, ...patch } : k));
  const num = parseDecimal;

  const krErrors = krs.map(k => !k.title.trim() ? "Descreva o resultado-chave."
    : k.type === "number" && (k.target.trim() === "" || Number.isNaN(num(k.target))) ? "Informe o valor-alvo."
    : k.type === "number" && (Number.isNaN(num(k.start)) || Number.isNaN(num(k.current))) ? "Use apenas números."
    : k.type === "number" && num(k.target) === num(k.start) ? "O alvo precisa ser diferente do valor inicial."
    : null);
  const errors = {
    title: !title.trim() ? "Dê um nome à meta." : null,
    project: kind === "project" && !projectId ? "Escolha o projeto." : null,
    owner: kind === "individual" && (ownerKind === "person" ? !memberId : !role.trim()) ? "Metas individuais precisam de uma pessoa ou cargo responsável." : null,
    period: periodKind === "custom" && (!startDate || !endDate || endDate < startDate) ? "Confira as datas do período." : null
  };
  const invalid = Object.values(errors).some(Boolean) || krErrors.some(Boolean);

  const submit = () => {
    setSubmitted(true);
    if (invalid) return;
    const input: GoalInput = {
      title: title.trim(), description: description.trim() || null, kind,
      projectId: kind === "project" ? projectId : null,
      owner: ownerKind === "person" ? (memberId ? { kind: "person", memberId } : null) : (role.trim() ? { kind: "role", role: role.trim() } : null),
      period: periodKind === "quarter" ? { kind: "quarter", year, quarter } : { kind: "custom", startDate, endDate },
      keyResults: krs.map(k => ({ id: k.id, title: k.title.trim(), type: k.type, start: k.type === "number" ? num(k.start) : 0, target: k.type === "number" ? num(k.target) : 100,
        current: k.type === "number" ? num(k.current) : 0, unit: k.type === "number" ? (k.unit?.trim() || null) : null, taskIds: k.type === "tasks" ? k.taskIds : [] }))
    };
    if (goal) updateGoal(goal.id, input); else createGoal(input);
    onClose();
  };

  const err = (msg: string | null) => submitted && msg ? <span className="mt-1 block text-[12px] text-rose-700">{msg}</span> : null;

  return <Modal open onClose={onClose} size="lg" title={goal ? "Editar meta" : "Nova meta"} description="Uma meta reúne um ou mais resultados-chave. O progresso é a média deles."
    footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" onClick={submit}>{goal ? "Salvar meta" : "Criar meta"}</button></>}>
    <div className="space-y-5 px-5 py-5 sm:px-6">
      <label className="block"><span className="field-label">Meta</span>
        <input className="field-input mt-1" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex.: Ampliar a rede de parceiros internacionais" data-autofocus />{err(errors.title)}</label>
      <label className="block"><span className="field-label">Descrição <span className="font-normal text-muted">(opcional)</span></span>
        <SmartTextarea className="field-input mt-1 min-h-[64px]" value={description} onValueChange={setDescription} placeholder="Por que esta meta importa?" /></label>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <span className="field-label">Tipo de meta</span>
          <div className="mt-1.5"><Segmented<GoalKind> label="Tipo de meta" value={kind} onChange={setKind} options={[{ id: "area", label: "Área" }, { id: "project", label: "Projeto" }, { id: "individual", label: "Pessoa ou cargo" }]} /></div>
          <p className="mt-1.5 text-[12px] text-muted">{kind === "area" ? "Meta geral da área, pode envolver vários projetos." : kind === "project" ? "Meta de um projeto específico." : "Meta designada a uma pessoa ou a um cargo."}</p>
          {kind === "project" && <label className="mt-2 block"><span className="sr-only">Projeto</span>
            <select className="field-input" value={projectId} onChange={e => setProjectId(e.target.value)}>
              <option value="">Escolha o projeto…</option>{visibleProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>{err(errors.project)}</label>}
        </div>
        <div>
          <span className="field-label">Responsável{kind !== "individual" && <span className="font-normal text-muted"> (opcional)</span>}</span>
          <div className="mt-1.5"><Segmented<"person" | "role"> label="Tipo de responsável" value={ownerKind} onChange={setOwnerKind} options={[{ id: "person", label: "Pessoa" }, { id: "role", label: "Cargo" }]} /></div>
          <div className="mt-2">
            {ownerKind === "person"
              ? <select className="field-input" value={memberId} onChange={e => setMemberId(e.target.value)} aria-label="Pessoa responsável">
                <option value="">Sem responsável</option>{members.map(m => <option key={m.id} value={m.id}>{m.displayName}</option>)}
              </select>
              : <><input className="field-input" list="goal-roles" value={role} onChange={e => setRole(e.target.value)} placeholder="Ex.: Coordenação de parcerias" aria-label="Cargo responsável" />
                <datalist id="goal-roles">{roles.map(r => <option key={r} value={r} />)}</datalist></>}
            {err(errors.owner)}
          </div>
        </div>
      </div>

      <div>
        <span className="field-label">Período</span>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <Segmented<GoalPeriod["kind"]> label="Tipo de período" value={periodKind} onChange={setPeriodKind} options={[{ id: "quarter", label: "Trimestre" }, { id: "custom", label: "Datas livres" }]} />
          {periodKind === "quarter" ? <>
            <select className="field-input w-auto py-1.5" value={quarter} onChange={e => setQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)} aria-label="Trimestre">{[1, 2, 3, 4].map(q => <option key={q} value={q}>Q{q}</option>)}</select>
            <select className="field-input w-auto py-1.5" value={year} onChange={e => setYear(Number(e.target.value))} aria-label="Ano">{[cq.year - 1, cq.year, cq.year + 1].map(y => <option key={y} value={y}>{y}</option>)}</select>
          </> : <>
            <input type="date" className="field-input w-auto py-1.5" value={startDate} onChange={e => setStart(e.target.value)} aria-label="Início" />
            <span className="text-muted">até</span>
            <input type="date" className="field-input w-auto py-1.5" value={endDate} onChange={e => setEnd(e.target.value)} aria-label="Fim" />
          </>}
        </div>
        {err(errors.period)}
      </div>

      <div>
        <div className="flex items-center justify-between"><span className="field-label">Resultados-chave</span><span className="text-[12px] text-muted">{krs.length} de até 5</span></div>
        <div className="mt-2 space-y-3">
          {krs.map((k, i) => <div key={k.id} className="rounded-xl border border-line bg-[#fcfcfa] p-3">
            <div className="flex items-start gap-2">
              <span className="mt-2 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-navy-50 text-[11px] font-semibold text-navy-800">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-2.5">
                <input className="field-input" value={k.title} onChange={e => patchKr(k.id, { title: e.target.value })} placeholder="Ex.: Parcerias internacionais formalizadas" aria-label={`Resultado-chave ${i + 1}`} />
                <Segmented<KeyResult["type"]> label="Como medir" value={k.type} onChange={type => patchKr(k.id, { type })} options={[{ id: "number", label: "Número-alvo" }, { id: "tasks", label: "Tarefas vinculadas" }]} />
                {k.type === "number" ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="block"><span className="text-[11px] text-muted">Inicial</span><input inputMode="decimal" className="field-input mt-0.5 py-1.5" value={k.start} onChange={e => patchKr(k.id, { start: e.target.value })} /></label>
                  <label className="block"><span className="text-[11px] text-muted">Alvo</span><input inputMode="decimal" className="field-input mt-0.5 py-1.5" value={k.target} onChange={e => patchKr(k.id, { target: e.target.value })} /></label>
                  <label className="block"><span className="text-[11px] text-muted">Atual</span><input inputMode="decimal" className="field-input mt-0.5 py-1.5" value={k.current} onChange={e => patchKr(k.id, { current: e.target.value })} /></label>
                  <label className="block"><span className="text-[11px] text-muted">Unidade</span><input list="kr-units" className="field-input mt-0.5 py-1.5" value={k.unit ?? ""} onChange={e => patchKr(k.id, { unit: e.target.value })} placeholder="R$, %…" /></label>
                  <p className="col-span-full flex items-center gap-1 text-[11px] text-muted"><Hash size={11} /> Alvo menor que o inicial indica meta de redução (ex.: tempo de resposta).</p>
                </div> : <>
                  <p className="flex items-center gap-1 text-[11px] text-muted"><ListChecks size={12} /> Progresso automático: % de tarefas vinculadas concluídas.</p>
                  <TaskLinker value={k.taskIds} onChange={taskIds => patchKr(k.id, { taskIds })} projectId={kind === "project" ? projectId || null : null} />
                </>}
                {submitted && krErrors[i] && <span className="block text-[12px] text-rose-700">{krErrors[i]}</span>}
              </div>
              {krs.length > 1 && <button type="button" className="icon-button h-8 w-8 text-muted hover:text-rose-600" aria-label={`Remover resultado-chave ${i + 1}`} onClick={() => setKrs(list => list.filter(x => x.id !== k.id))}><Trash2 size={14} /></button>}
            </div>
          </div>)}
        </div>
        <datalist id="kr-units">{UNIT_SUGGESTIONS.map(u => <option key={u} value={u} />)}</datalist>
        {krs.length < 5 && <button type="button" className="btn-ghost mt-2" onClick={() => setKrs(list => [...list, newKr()])}><Plus size={15} /> Adicionar resultado-chave</button>}
      </div>
    </div>
  </Modal>;
}
