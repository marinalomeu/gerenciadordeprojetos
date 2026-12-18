import { useMemo, useState } from "react";
import { Lock, Globe2 } from "lucide-react";
import type { ProjectDetailResponse } from "../../lib/api/contracts";
import { useAuth } from "../../app/session";
import { useWorkspace } from "../../app/workspace";
import { Avatar } from "../ui/atoms";
import { ConfirmDialog, Modal } from "../ui/Modal";
import { SmartTextarea } from "../ui/SmartText";

const MAX_MEMBERS = 3; // inclui o criador (contrato atual da API)

/** Criação e edição de projeto (nome, descrição, restrição e membros). */
export function ProjectFormModal({ open, onClose, detail, onSaved }: { open: boolean; onClose(): void; detail?: ProjectDetailResponse; onSaved?(id: string): void }) {
  const { createProject, updateProject, members } = useWorkspace();
  const { user } = useAuth();
  const editing = !!detail && detail.project.canViewContent;
  const project = detail?.project.canViewContent ? detail.project : null;
  const creatorId = project?.createdBy ?? user.id;
  const initial = useMemo(() => ({
    name: project?.name ?? "", description: project?.description ?? "", isRestricted: project?.isRestricted ?? false,
    memberIds: detail?.members?.map(m => m.id) ?? [user.id]
  }), [project, detail, user.id]);
  const [form, setForm] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const nameError = touched && !form.name.trim() ? "Informe o nome do projeto." : null;
  const people = [...members, ...(detail?.members ?? []).filter(m => !members.some(x => x.id === m.id))];

  const toggleMember = (id: string) => setForm(f => {
    if (id === creatorId) return f;
    if (f.memberIds.includes(id)) return { ...f, memberIds: f.memberIds.filter(m => m !== id) };
    if (f.memberIds.length >= MAX_MEMBERS) return f;
    return { ...f, memberIds: [...f.memberIds, id] };
  });

  async function submit() {
    setTouched(true);
    if (!form.name.trim()) return;
    setBusy(true);
    const payload = { name: form.name.trim(), description: form.description.trim() || null, isRestricted: form.isRestricted };
    if (editing) {
      const ok = await updateProject(project!.id, { ...payload, memberIds: form.memberIds });
      setBusy(false);
      if (ok) { onSaved?.(project!.id); onClose(); }
    } else {
      const id = await createProject({ ...payload, memberIds: form.memberIds.filter(m => m !== user.id) });
      setBusy(false);
      if (id) { onSaved?.(id); onClose(); }
    }
  }

  const close = () => dirty ? setConfirm(true) : onClose();
  return <>
    <Modal open={open} onClose={close} title={editing ? "Configurações do projeto" : "Novo projeto"} description={editing ? undefined : "Projetos agrupam tarefas; uma tarefa pode pertencer a vários projetos."}
      footer={<><button className="btn-ghost" onClick={close}>Cancelar</button><button className="btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? "Salvando…" : editing ? "Salvar alterações" : "Criar projeto"}</button></>}>
      <form className="space-y-5 px-5 py-5 sm:px-6" onSubmit={e => { e.preventDefault(); void submit(); }}>
        <div>
          <label htmlFor="project-name" className="field-label">Nome <span className="text-rose-600">*</span></label>
          <input id="project-name" data-autofocus autoFocus maxLength={160} value={form.name} onBlur={() => setTouched(true)} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={`field-input min-h-[42px] ${nameError ? "border-rose-400" : ""}`} placeholder="Ex.: Operação" />
          {nameError && <p className="mt-1 text-[12px] text-rose-600">{nameError}</p>}
        </div>
        <div>
          <label htmlFor="project-desc" className="field-label">Descrição e objetivo</label>
          <SmartTextarea id="project-desc" rows={3} value={form.description} onValueChange={v => setForm(f => ({ ...f, description: v }))} className="field-input resize-y" placeholder="Contexto breve do projeto (opcional)." />
        </div>
        <fieldset>
          <legend className="field-label">Visibilidade</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([[false, "Geral", "Todos do workspace veem o projeto e suas tarefas.", Globe2], [true, "Restrito", "Somente membros abrem o projeto e veem suas tarefas.", Lock]] as const).map(([value, label, hint, Icon]) =>
              <label key={label} className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${form.isRestricted === value ? "border-navy-700 bg-navy-50" : "border-line hover:bg-canvas"}`}>
                <input type="radio" name="visibility" className="mt-0.5 text-navy-800 focus:ring-navy-600" checked={form.isRestricted === value} onChange={() => setForm(f => ({ ...f, isRestricted: value }))} />
                <span><span className="flex items-center gap-1.5 text-[13px] font-medium"><Icon size={14} />{label}</span><span className="mt-0.5 block text-[12px] leading-4 text-muted">{hint}</span></span>
              </label>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="field-label">Membros ({form.memberIds.length}/{MAX_MEMBERS}, incluindo o criador)</legend>
          <div className="divide-y divide-line rounded-xl border border-line">
            {people.map(p => {
              const on = form.memberIds.includes(p.id);
              const locked = p.id === creatorId;
              return <label key={p.id} className={`flex items-center gap-3 px-3 py-2 ${locked ? "" : "cursor-pointer hover:bg-canvas"}`}>
                <input type="checkbox" checked={on} disabled={locked || (!on && form.memberIds.length >= MAX_MEMBERS)} onChange={() => toggleMember(p.id)} className="rounded border-slate-300 text-navy-800 focus:ring-navy-600" />
                <Avatar id={p.id} name={p.displayName} size={24} /><span className="flex-1 text-[13px]">{p.displayName}</span>
                {locked && <span className="text-[11px] text-muted">Criador</span>}
              </label>;
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-muted">A lista mostra pessoas já conhecidas no workspace. Convites de novos usuários são feitos por administradores em Team.</p>
        </fieldset>
      </form>
    </Modal>
    <ConfirmDialog open={confirm} title="Descartar alterações?" message="As alterações no projeto não foram salvas." confirmLabel="Descartar" danger onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); onClose(); }} />
  </>;
}
