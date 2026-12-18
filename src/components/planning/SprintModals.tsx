import { useState } from "react";
import { usePlanning } from "../../app/planning";
import { addDays, diffDays } from "../../utils/dates";
import { nextSprintDates, nextSprintName, SPRINT_LENGTH_DAYS, type Sprint } from "../../utils/planning";
import { effectiveStatus } from "../../utils/tasks";
import { Modal } from "../ui/Modal";
import { SmartTextarea } from "../ui/SmartText";

export function SprintFormModal({ sprint, onClose }: { sprint?: Sprint; onClose(): void }) {
  const { sprints, createSprint, updateSprint } = usePlanning();
  const defaults = sprint ?? { name: nextSprintName(sprints), goal: "", ...nextSprintDates(sprints) };
  const [name, setName] = useState(defaults.name);
  const [goal, setGoal] = useState(defaults.goal ?? "");
  const [startDate, setStart] = useState(defaults.startDate);
  const [endDate, setEnd] = useState(defaults.endDate);
  const [submitted, setSubmitted] = useState(false);
  const days = startDate && endDate ? diffDays(endDate, startDate) + 1 : 0;
  const errors = { name: !name.trim() ? "Informe o nome do sprint." : null, dates: !startDate || !endDate ? "Informe as datas." : days < 1 ? "O fim precisa ser depois do início." : null };
  const overlapping = sprints.find(s => s.id !== sprint?.id && s.state !== "closed" && s.startDate <= endDate && s.endDate >= startDate);

  const submit = () => {
    setSubmitted(true);
    if (errors.name || errors.dates) return;
    const input = { name: name.trim(), goal: goal.trim() || null, startDate, endDate };
    if (sprint) updateSprint(sprint.id, input); else createSprint(input);
    onClose();
  };

  return <Modal open onClose={onClose} title={sprint ? "Editar sprint" : "Novo sprint"} description="Sprints são ciclos da área inteira e reúnem tarefas de qualquer projeto."
    footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" onClick={submit}>{sprint ? "Salvar" : "Criar sprint"}</button></>}>
    <div className="space-y-4 px-5 py-5 sm:px-6">
      <label className="block"><span className="field-label">Nome</span>
        <input className="field-input mt-1" value={name} onChange={e => setName(e.target.value)} data-autofocus />
        {submitted && errors.name && <span className="mt-1 block text-[12px] text-rose-700">{errors.name}</span>}
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="field-label">Início</span>
          <input type="date" className="field-input mt-1" value={startDate} onChange={e => { setStart(e.target.value); if (!sprint && e.target.value) setEnd(addDays(e.target.value, SPRINT_LENGTH_DAYS - 1)); }} /></label>
        <label className="block"><span className="field-label">Fim</span>
          <input type="date" className="field-input mt-1" value={endDate} onChange={e => setEnd(e.target.value)} /></label>
      </div>
      <p className="-mt-2 text-[12px] text-muted">{days > 0 ? `${days} dias${days === SPRINT_LENGTH_DAYS ? " · duração padrão de 2 semanas" : ""}` : ""}</p>
      {submitted && errors.dates && <p className="-mt-2 text-[12px] text-rose-700">{errors.dates}</p>}
      {overlapping && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900">As datas se sobrepõem a {overlapping.name}. A área trabalha com um sprint por vez.</p>}
      <label className="block"><span className="field-label">Objetivo do sprint <span className="font-normal text-muted">(opcional)</span></span>
        <SmartTextarea className="field-input mt-1 min-h-[76px]" value={goal} onValueChange={setGoal} placeholder="O que a área quer entregar ao fim deste ciclo?" /></label>
    </div>
  </Modal>;
}

export function CloseSprintModal({ sprint, onClose }: { sprint: Sprint; onClose(): void }) {
  const { tasksIn, sprints, closeSprint } = usePlanning();
  const list = tasksIn(sprint.id);
  const pending = list.filter(t => effectiveStatus(t) !== "Done");
  const next = sprints.filter(s => s.state === "planned").sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const [carry, setCarry] = useState<"next" | "backlog">("next");
  const nextName = next?.name ?? nextSprintName(sprints);
  return <Modal open onClose={onClose} title={`Encerrar ${sprint.name}?`} size="sm"
    footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" data-autofocus onClick={() => { closeSprint(sprint.id, carry); onClose(); }}>Encerrar sprint</button></>}>
    <div className="space-y-4 px-5 py-5 sm:px-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-canvas px-3 py-2.5"><p className="text-[11px] text-muted">Concluídas</p><p className="text-xl font-semibold tabular-nums text-navy-950">{list.length - pending.length}</p></div>
        <div className="rounded-xl bg-canvas px-3 py-2.5"><p className="text-[11px] text-muted">Pendentes</p><p className="text-xl font-semibold tabular-nums text-navy-950">{pending.length}</p></div>
      </div>
      {pending.length > 0 ? <fieldset className="space-y-2">
        <legend className="field-label mb-1">O que fazer com as {pending.length} tarefas pendentes?</legend>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line px-3 py-2.5 has-[:checked]:border-navy-700 has-[:checked]:bg-navy-50">
          <input type="radio" name="carry" className="mt-0.5" checked={carry === "next"} onChange={() => setCarry("next")} />
          <span className="text-[13px]"><strong className="font-medium">Levar para {nextName}</strong><span className="block text-muted">Ficam compartilhadas: continuam registradas em {sprint.name} e entram também em {nextName}.{next ? "" : " O próximo sprint de 2 semanas será criado automaticamente."}</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line px-3 py-2.5 has-[:checked]:border-navy-700 has-[:checked]:bg-navy-50">
          <input type="radio" name="carry" className="mt-0.5" checked={carry === "backlog"} onChange={() => setCarry("backlog")} />
          <span className="text-[13px]"><strong className="font-medium">Devolver ao backlog</strong><span className="block text-muted">Continuam registradas em {sprint.name}, mas sem sprint aberto até o próximo planejamento.</span></span>
        </label>
      </fieldset> : <p className="text-[13px] text-ink">Todas as tarefas do sprint foram concluídas.</p>}
      <p className="text-[12px] text-muted">O status das tarefas não muda; o resumo do sprint fica guardado no histórico.</p>
    </div>
  </Modal>;
}
