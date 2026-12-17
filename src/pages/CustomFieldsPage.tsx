import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Globe2, MoreHorizontal, Pencil, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import type { CustomFieldDefinition, CustomFieldType } from "../lib/api/contracts";
import { useAuth } from "../app/session";
import { errorMessage, useWorkspace } from "../app/workspace";
import { PageHeader } from "../components/layout/AppShell";
import { EmptyState, ErrorState, ProjectChip, Skeleton } from "../components/ui/atoms";
import { ConfirmDialog, Modal } from "../components/ui/Modal";
import { MenuDivider, MenuItem, Popover } from "../components/ui/Popover";
import { useToast } from "../components/ui/Toast";
import { formatDateTime } from "../utils/dates";
import { FIELD_TYPE_LABEL, FIELD_TYPES } from "../utils/customFields";

const TYPE_HINT: Record<CustomFieldType, string> = {
  short_text: "Até 500 caracteres", long_text: "Texto livre, várias linhas", number: "Valores numéricos", date: "Uma data do calendário",
  select: "Uma opção de uma lista", checkbox: "Sim ou não", url: "Endereço http(s)", currency: "Valor em reais (R$)"
};

function FieldFormModal({ field, onClose, onSaved }: { field?: CustomFieldDefinition; onClose(): void; onSaved(): void }) {
  const { source, projects, handleError } = useWorkspace();
  const { notify } = useToast();
  const [name, setName] = useState(field?.name ?? "");
  const [fieldType, setFieldType] = useState<CustomFieldType>(field?.fieldType ?? "short_text");
  const [projectId, setProjectId] = useState(field?.projectId ?? "");
  const [isRequired, setRequired] = useState(field?.isRequired ?? false);
  const [options, setOptions] = useState<string[]>(field?.options ?? ["", ""]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const editing = !!field;
  const cleanOptions = options.map(o => o.trim()).filter(Boolean);
  const removedOptions = (field?.options ?? []).filter(o => !cleanOptions.includes(o));
  const errors = {
    name: !name.trim() ? "Informe o nome do campo." : name.trim().length > 100 ? "Máximo de 100 caracteres." : null,
    options: fieldType !== "select" ? null : cleanOptions.length === 0 ? "Adicione ao menos uma opção." : new Set(cleanOptions).size !== cleanOptions.length ? "As opções não podem se repetir." : cleanOptions.some(o => o.length > 100) ? "Cada opção tem no máximo 100 caracteres." : null
  };
  const visibleProjects = projects.filter(p => p.canViewContent && !p.archivedAt);

  const submit = async () => {
    setSubmitted(true);
    if (errors.name || errors.options) return;
    setBusy(true);
    try {
      if (editing) await source.updateCustomField(field.id, { name: name.trim(), isRequired, ...(field.fieldType === "select" ? { options: cleanOptions } : {}) });
      else await source.createCustomField({ name: name.trim(), fieldType, projectId: projectId || null, isRequired, options: fieldType === "select" ? cleanOptions : null });
      notify("success", editing ? "Campo atualizado." : "Campo criado.");
      onSaved(); onClose();
    } catch (err) { handleError(err, "Não foi possível salvar o campo."); }
    finally { setBusy(false); }
  };
  const move = (i: number, d: number) => setOptions(list => { const next = [...list]; const [x] = next.splice(i, 1); next.splice(i + d, 0, x); return next; });

  return <Modal open onClose={onClose} title={editing ? "Editar campo" : "Novo campo personalizado"} description={editing ? undefined : "Campos do workspace aparecem em todas as tarefas; campos de projeto, só nas tarefas daquele projeto."}
    footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? "Salvando…" : editing ? "Salvar" : "Criar campo"}</button></>}>
    <div className="space-y-4 px-5 py-5 sm:px-6">
      <label className="block"><span className="field-label">Nome</span>
        <input className="field-input mt-1" value={name} maxLength={100} onChange={e => setName(e.target.value)} placeholder="Ex.: Centro de custo" data-autofocus />
        {submitted && errors.name && <span className="mt-1 block text-[12px] text-rose-700">{errors.name}</span>}</label>
      <div>
        <span className="field-label">Tipo</span>
        {editing ? <p className="mt-1 text-[13px]"><strong className="font-medium">{FIELD_TYPE_LABEL[field.fieldType]}</strong> <span className="text-muted">· o tipo não pode ser alterado depois da criação.</span></p>
          : <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">{FIELD_TYPES.map(t => <button key={t} type="button" aria-pressed={fieldType === t} onClick={() => setFieldType(t)}
            className={`rounded-lg border px-2.5 py-2 text-left ${fieldType === t ? "border-navy-800 bg-navy-50" : "border-line hover:bg-canvas"}`}>
            <span className="block text-[13px] font-medium">{FIELD_TYPE_LABEL[t]}</span><span className="block text-[11px] leading-4 text-muted">{TYPE_HINT[t]}</span>
          </button>)}</div>}
      </div>
      <label className="block"><span className="field-label">Onde se aplica</span>
        <select className="field-input mt-1" value={projectId} disabled={editing} onChange={e => setProjectId(e.target.value)}>
          <option value="">Todo o workspace (campo global)</option>
          {visibleProjects.map(p => <option key={p.id} value={p.id}>Projeto: {p.name}</option>)}
        </select>
        {editing && <span className="mt-1 block text-[12px] text-muted">O escopo não pode ser alterado depois da criação.</span>}
      </label>
      {(editing ? field.fieldType : fieldType) === "select" && <div>
        <span className="field-label">Opções</span>
        <ul className="mt-1.5 space-y-1.5">{options.map((o, i) => <li key={i} className="flex items-center gap-1.5">
          <input className="field-input py-1.5" value={o} maxLength={100} placeholder={`Opção ${i + 1}`} onChange={e => setOptions(list => list.map((x, j) => j === i ? e.target.value : x))} aria-label={`Opção ${i + 1}`} />
          <button type="button" className="icon-button h-8 w-8" aria-label="Mover para cima" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={13} /></button>
          <button type="button" className="icon-button h-8 w-8" aria-label="Mover para baixo" disabled={i === options.length - 1} onClick={() => move(i, 1)}><ArrowDown size={13} /></button>
          <button type="button" className="icon-button h-8 w-8 hover:text-rose-600" aria-label={`Remover opção ${i + 1}`} disabled={options.length <= 1} onClick={() => setOptions(list => list.filter((_, j) => j !== i))}><X size={13} /></button>
        </li>)}</ul>
        {options.length < 100 && <button type="button" className="btn-ghost mt-1.5 py-1 text-[12px]" onClick={() => setOptions(list => [...list, ""])}><Plus size={13} /> Adicionar opção</button>}
        {submitted && errors.options && <p className="mt-1 text-[12px] text-rose-700">{errors.options}</p>}
        {editing && removedOptions.length > 0 && <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900">Tarefas que já usam {removedOptions.map(o => `“${o}”`).join(", ")} precisarão de outra opção na próxima vez que os campos forem salvos.</p>}
      </div>}
      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line px-3 py-2.5">
        <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-navy-800" checked={isRequired} onChange={e => setRequired(e.target.checked)} />
        <span className="text-[13px]"><strong className="font-medium">Obrigatório</strong><span className="block text-muted">Os campos de uma tarefa só podem ser salvos com este preenchido.</span></span>
      </label>
    </div>
  </Modal>;
}

function RowMenu({ field, onEdit, onToggleArchive, onDelete }: { field: CustomFieldDefinition; onEdit(): void; onToggleArchive(): void; onDelete(): void }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = (fn: () => void) => () => { setOpen(false); fn(); };
  return <>
    <button ref={anchor} className="icon-button h-8 w-8 border-transparent" aria-label={`Ações do campo ${field.name}`} onClick={() => setOpen(true)}><MoreHorizontal size={16} /></button>
    <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} align="end" width={220}>
      {!field.archivedAt && <MenuItem icon={<Pencil size={14} />} onClick={close(onEdit)}>Editar</MenuItem>}
      <MenuItem icon={field.archivedAt ? <ArchiveRestore size={14} /> : <Archive size={14} />} onClick={close(onToggleArchive)}>{field.archivedAt ? "Restaurar" : "Arquivar"}</MenuItem>
      <MenuDivider />
      <MenuItem danger icon={<Trash2 size={14} />} onClick={close(onDelete)}>Excluir permanentemente</MenuItem>
    </Popover>
  </>;
}

export function CustomFieldsPage() {
  const { source, projects, handleError } = useWorkspace();
  const { user } = useAuth();
  const { notify } = useToast();
  const canManage = user.role === "Admin" || user.role === "Manager";
  const [fields, setFields] = useState<CustomFieldDefinition[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<string>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState<{ field?: CustomFieldDefinition } | null>(null);
  const [deleting, setDeleting] = useState<CustomFieldDefinition | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await source.listCustomFields(undefined, canManage);
      if (!res?.fields) throw new Error("Resposta inesperada do servidor (campos).");
      setFields(res.fields);
    } catch (err) { setError(errorMessage(err, "Não foi possível carregar os campos.")); }
  }, [source, canManage]);
  useEffect(() => { void load(); }, [load]);

  const toggleArchive = async (f: CustomFieldDefinition) => {
    try { await source.updateCustomField(f.id, { archived: !f.archivedAt }); notify("success", f.archivedAt ? "Campo restaurado." : "Campo arquivado. Os valores já salvos são mantidos."); await load(); }
    catch (err) { handleError(err, "Não foi possível alterar o campo."); }
  };
  const remove = async (f: CustomFieldDefinition) => {
    setBusy(true);
    try { await source.deleteCustomField(f.id); notify("success", "Campo excluído permanentemente."); setDeleting(null); await load(); }
    catch (err) { handleError(err, "Não foi possível excluir o campo."); }
    finally { setBusy(false); }
  };

  const visible = useMemo(() => (fields ?? []).filter(f => (showArchived || !f.archivedAt) && (scope === "all" || (scope === "global" ? f.projectId === null : f.projectId === scope))), [fields, showArchived, scope]);
  const archivedCount = (fields ?? []).filter(f => f.archivedAt).length;
  const groups = [
    { key: "global", title: "Campos do workspace", icon: <Globe2 size={14} />, items: visible.filter(f => !f.projectId) },
    ...projects.map(p => ({ key: p.id, title: p.name, icon: <ProjectChip id={p.id} name={p.name} />, items: visible.filter(f => f.projectId === p.id) }))
  ].filter(g => g.items.length);
  const projectsWithFields = projects.filter(p => (fields ?? []).some(f => f.projectId === p.id));

  return <>
    <PageHeader breadcrumb={<span>Gestão</span>} title="Campos personalizados" description="Informações extras nas tarefas, para todo o workspace ou por projeto."
      actions={canManage && <button className="btn-primary" onClick={() => setForm({})}><Plus size={16} /> Novo campo</button>}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <button className="chip-button" data-active={scope === "all"} onClick={() => setScope("all")}>Todos</button>
        <button className="chip-button" data-active={scope === "global"} onClick={() => setScope("global")}><Globe2 size={13} /> Workspace</button>
        {projectsWithFields.map(p => <button key={p.id} className="chip-button" data-active={scope === p.id} onClick={() => setScope(p.id)}>{p.name}</button>)}
        {canManage && archivedCount > 0 && <label className="ml-auto flex items-center gap-1.5 text-[12px] text-muted"><input type="checkbox" className="h-3.5 w-3.5 rounded border-slate-300" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} /> Mostrar arquivados ({archivedCount})</label>}
      </div>
    </PageHeader>
    <div className="mx-auto max-w-[1100px] space-y-4 px-4 py-6 md:px-8">
      {!canManage && <p className="rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-muted">Somente Admins e Managers criam e alteram campos. Você pode preenchê-los nas tarefas que edita.</p>}
      {error ? <div className="card"><ErrorState message={error} onRetry={() => void load()} /></div>
        : fields === null ? <div className="card space-y-3 p-5">{[0, 1, 2].map(i => <Skeleton key={i} className="h-12" />)}</div>
        : groups.length === 0 ? <div className="card"><EmptyState icon={<SlidersHorizontal size={22} />} title={fields.length ? "Nenhum campo neste filtro" : "Nenhum campo personalizado"}
          description={canManage ? "Crie campos como centro de custo, valor do contrato ou link do documento." : "Quando forem criados, aparecerão aqui e nas tarefas."}
          action={canManage && !fields.length && <button className="btn-primary" onClick={() => setForm({})}><Plus size={15} /> Novo campo</button>} /></div>
        : groups.map(g => <section key={g.key} className="card overflow-hidden">
          <header className="flex items-center gap-2 border-b border-line px-5 py-3 text-[13px] font-semibold">{g.icon}{g.key === "global" && g.title}<span className="font-normal tabular-nums text-muted">{g.items.length}</span></header>
          <ul className="divide-y divide-line/70">{g.items.map(f => <li key={f.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 ${f.archivedAt ? "bg-canvas/60" : ""}`}>
            <div className="min-w-0 flex-1">
              <p className={`flex flex-wrap items-center gap-2 text-[14px] font-medium ${f.archivedAt ? "text-muted" : "text-navy-950"}`}>{f.name}
                {f.isRequired && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Obrigatório</span>}
                {f.archivedAt && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">Arquivado</span>}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-muted">{FIELD_TYPE_LABEL[f.fieldType]}{f.options?.length ? ` · ${f.options.join(", ")}` : ""}{f.archivedAt ? ` · arquivado em ${formatDateTime(f.archivedAt)}` : ""}</p>
            </div>
            {canManage && <RowMenu field={f} onEdit={() => setForm({ field: f })} onToggleArchive={() => void toggleArchive(f)} onDelete={() => setDeleting(f)} />}
          </li>)}</ul>
        </section>)}
      <p className="text-[12px] text-muted">Arquivar esconde o campo das tarefas sem apagar valores; restaurar traz tudo de volta. Excluir apaga o campo e todos os valores.</p>
    </div>
    {form && <FieldFormModal field={form.field} onClose={() => setForm(null)} onSaved={() => void load()} />}
    <ConfirmDialog open={!!deleting} danger busy={busy} title="Excluir campo permanentemente?" confirmLabel="Excluir campo e valores"
      message={<>O campo <strong className="font-semibold">{deleting?.name}</strong> e <strong className="font-semibold">todos os valores preenchidos nas tarefas</strong> serão apagados. Esta ação não pode ser desfeita. Para apenas esconder o campo, use Arquivar.</>}
      onCancel={() => setDeleting(null)} onConfirm={() => deleting && void remove(deleting)} />
  </>;
}
