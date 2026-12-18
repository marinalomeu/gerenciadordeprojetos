import { useCallback, useEffect, useState } from "react";
import type { MemberRole, TrashListResponse, UpdateMemberInput, WorkspaceMember } from "../lib/api/contracts";
import { Bot, Building2, Compass, Globe, KeyRound, RotateCcw, Shield, Trash2, UserCheck, UserPlus, UserX, Users } from "lucide-react";
import { hrefTo } from "../app/router";
import { useAuth } from "../app/session";
import { errorMessage, useWorkspace } from "../app/workspace";
import { ConfirmDialog, Modal } from "../components/ui/Modal";
import { useToast } from "../components/ui/Toast";
import { PageHeader } from "../components/layout/AppShell";
import { Avatar, EmptyState, ErrorState, PendingApiBadge, PendingApiNotice, ProjectChip, Skeleton, StatusBadge } from "../components/ui/atoms";
import { addDays, diffDays, formatDateTime, normalizeDate, todayISO } from "../utils/dates";
import { effectiveStatus } from "../utils/tasks";

type TrashedTask = TrashListResponse["tasks"][number];

export function TrashPage() {
  const { source, refresh, handleError, memberName } = useWorkspace();
  const { user } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<TrashedTask[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<TrashedTask | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try { setItems((await source.listTrash())?.tasks ?? []); }
    catch (err) { setError(errorMessage(err, "Não foi possível carregar a lixeira.")); }
  }, [source]);
  useEffect(() => { void load(); }, [load]);

  // Restauração e exclusão definitiva: criador, Manager ou Admin (API_CONTRACTS).
  const canManage = (t: TrashedTask) => user.role === "Admin" || user.role === "Manager" || t.createdBy === user.id;

  const restore = async (t: TrashedTask) => {
    setBusy(t.id);
    try { await source.restoreTask(t.id); notify("success", `“${t.title}” restaurada.`); await Promise.all([load(), refresh()]); }
    catch (err) { handleError(err, "Não foi possível restaurar a tarefa."); }
    finally { setBusy(null); }
  };
  const destroy = async (t: TrashedTask) => {
    setBusy(t.id);
    try { await source.permanentlyDeleteTask(t.id); notify("success", "Tarefa excluída definitivamente."); setConfirm(null); await load(); }
    catch (err) { handleError(err, "Não foi possível excluir a tarefa."); }
    finally { setBusy(null); }
  };

  return <>
    <PageHeader breadcrumb={<span>Gestão</span>} title="Lixeira" description="Tarefas excluídas ficam aqui por 60 dias e podem ser restauradas pelo criador, Managers ou Admins." />
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8">
      {error ? <div className="card"><ErrorState message={error} onRetry={() => void load()} /></div>
        : items === null ? <div className="card space-y-3 p-5">{[0, 1, 2].map(i => <Skeleton key={i} className="h-12" />)}</div>
        : items.length === 0 ? <div className="card"><EmptyState icon={<Trash2 size={22} />} title="A lixeira está vazia" description="Tarefas movidas para a lixeira aparecerão aqui." /></div>
        : <div className="card divide-y divide-line">
          {items.map(t => {
            const deletedOn = normalizeDate(t.deleted_at) ?? todayISO();
            const remaining = Math.max(0, diffDays(addDays(deletedOn, 60), todayISO()));
            const manage = canManage(t);
            const creator = memberName(t.createdBy);
            return <div key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{t.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted"><StatusBadge status={effectiveStatus(t)} compact />{t.trashed_subtasks ? <span className="font-medium text-[#7b68d4]">+ {t.trashed_subtasks} subtarefa{t.trashed_subtasks === 1 ? "" : "s"}</span> : null}{t.parent_task_id && <span className="font-medium text-[#7b68d4]">Subtarefa</span>}{t.projects.map(p => <ProjectChip key={p.id} id={p.id} name={p.name} />)}<span>Excluída em {formatDateTime(t.deleted_at)}</span>{creator && <span>· Criada por {creator}</span>}</div>
              </div>
              <span className={`text-[12px] tabular-nums ${remaining <= 7 ? "font-medium text-rose-700" : "text-muted"}`}>{remaining} dia{remaining === 1 ? "" : "s"} restante{remaining === 1 ? "" : "s"}</span>
              <div className="flex items-center gap-1.5" title={manage ? undefined : "Somente o criador, Managers ou Admins podem restaurar ou excluir"}>
                <button className="btn-secondary py-1.5" disabled={!manage || busy === t.id} onClick={() => void restore(t)}><RotateCcw size={14} /> Restaurar</button>
                <button className="icon-button text-rose-700 hover:bg-rose-50" aria-label="Excluir definitivamente" disabled={!manage || busy === t.id} onClick={() => setConfirm(t)}><Trash2 size={15} /></button>
              </div>
            </div>;
          })}
        </div>}
    </div>
    <ConfirmDialog open={!!confirm} danger busy={!!confirm && busy === confirm.id} title="Excluir definitivamente?" confirmLabel="Excluir para sempre"
      message={<>“{confirm?.title}” será removida de forma permanente, com subtarefas, comentários e registros de tempo. Esta ação não pode ser desfeita.</>}
      onCancel={() => setConfirm(null)} onConfirm={() => confirm && void destroy(confirm)} />
  </>;
}

const ROLE_INFO: Record<string, string> = {
  Admin: "Gerencia usuários, permissões e todos os projetos.",
  Manager: "Cria projetos, gerencia membros e tarefas da equipe.",
  Collaborator: "Cria e edita tarefas em que participa.",
  Viewer: "Somente leitura."
};

const ROLE_OPTIONS: MemberRole[] = ["Admin", "Manager", "Collaborator", "Viewer"];

function AddMemberModal({ onClose }: { onClose(): void }) {
  const { source, reloadDirectory, handleError } = useWorkspace();
  const { notify } = useToast();
  const [form, setForm] = useState({ displayName: "", email: "", password: "", role: "Collaborator" as MemberRole });
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = {
    displayName: !form.displayName.trim() ? "Informe o nome." : null,
    email: !/^\S+@\S+\.\S+$/.test(form.email.trim()) ? "E-mail inválido." : null,
    password: form.password.length < 12 ? "Mínimo de 12 caracteres." : null
  };
  const submit = async () => {
    setSubmitted(true);
    if (errors.displayName || errors.email || errors.password) return;
    setBusy(true);
    try {
      await source.createMember({ ...form, displayName: form.displayName.trim(), email: form.email.trim().toLowerCase() });
      notify("success", "Pessoa adicionada. Envie a senha inicial a ela por um canal seguro.");
      await reloadDirectory();
      onClose();
    } catch (err) { handleError(err, "Não foi possível adicionar a pessoa."); }
    finally { setBusy(false); }
  };
  const field = (key: "displayName" | "email" | "password", label: string, type = "text") => <label className="block">
    <span className="field-label">{label}</span>
    <input className="field-input mt-1" type={type} autoComplete={type === "password" ? "new-password" : "off"} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
    {submitted && errors[key] && <span className="mt-1 block text-[12px] text-rose-700">{errors[key]}</span>}
  </label>;
  return <Modal open onClose={onClose} title="Adicionar pessoa" size="sm" description="Cria a conta com uma senha inicial. A pessoa entra com o e-mail e essa senha."
    footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? "Adicionando…" : "Adicionar"}</button></>}>
    <div className="space-y-4 px-5 py-5 sm:px-6">
      {field("displayName", "Nome")}
      {field("email", "E-mail", "email")}
      {field("password", "Senha inicial", "password")}
      <label className="block"><span className="field-label">Perfil</span>
        <select className="field-input mt-1" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value as MemberRole }))}>{ROLE_OPTIONS.map(r => <option key={r}>{r}</option>)}</select></label>
    </div>
  </Modal>;
}

type DirectoryMember = WorkspaceMember;

function ResetPasswordModal({ person, onClose }: { person: DirectoryMember; onClose(): void }) {
  const { source, handleError } = useWorkspace();
  const { notify } = useToast();
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const invalid = password.length < 12;
  const submit = async () => {
    setSubmitted(true);
    if (invalid) return;
    setBusy(true);
    try {
      await source.updateMember(person.id, { password });
      notify("success", `Senha provisória definida para ${person.displayName}. As sessões abertas dela foram encerradas.`);
      onClose();
    } catch (err) { handleError(err, "Não foi possível redefinir a senha."); }
    finally { setBusy(false); }
  };
  return <Modal open onClose={onClose} title="Redefinir senha" size="sm" description={`Define uma senha provisória para ${person.displayName}. Envie-a por um canal seguro e peça que ela troque em Configurações.`}
    footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? "Salvando…" : "Definir senha"}</button></>}>
    <div className="px-5 py-5 sm:px-6">
      <label className="block"><span className="field-label">Nova senha provisória</span>
        <input className="field-input mt-1" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
        {submitted && invalid && <span className="mt-1 block text-[12px] text-rose-700">Mínimo de 12 caracteres.</span>}</label>
    </div>
  </Modal>;
}

export function TeamPage() {
  const { members, directory, source, reloadDirectory, handleError } = useWorkspace();
  const { user } = useAuth();
  const { notify } = useToast();
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<DirectoryMember | null>(null);
  const [deactivating, setDeactivating] = useState<DirectoryMember | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const isAdmin = user.role === "Admin";
  const all: (Pick<DirectoryMember, "id" | "displayName" | "email"> & { role: MemberRole | null; isActive: boolean })[] =
    directory?.members ?? members.map(m => ({ id: m.id, displayName: m.displayName, role: m.id === user.id ? user.role : null, email: m.id === user.id ? user.email : null, isActive: true }));
  const people = all.filter(m => m.isActive);
  const inactive = directory ? directory.members.filter(m => !m.isActive) : [];
  const atLimit = !!directory && people.length >= directory.maxMembers;

  const update = async (person: DirectoryMember, input: UpdateMemberInput, message: string) => {
    setBusy(person.id);
    try { await source.updateMember(person.id, input); notify("success", message); await reloadDirectory(); return true; }
    catch (err) { handleError(err, "Não foi possível alterar a pessoa."); return false; }
    finally { setBusy(null); }
  };

  return <>
    <PageHeader breadcrumb={<span>Gestão</span>} title="Team" description="Pessoas do workspace e seus perfis."
      actions={isAdmin && <button className="btn-primary" disabled={!directory || atLimit} title={atLimit ? `Limite de ${directory?.maxMembers} pessoas atingido` : undefined} onClick={() => setAdding(true)}><UserPlus size={16} /> Adicionar pessoa</button>} />
    <div className="mx-auto grid max-w-[1300px] gap-4 px-4 py-6 md:px-8 xl:grid-cols-3">
      <section className="card xl:col-span-2">
        <header className="flex items-center justify-between border-b border-line px-5 py-3.5"><h2 className="flex items-center gap-2 text-[13px] font-semibold"><Users size={15} /> Pessoas</h2>
          <span className="text-[12px] tabular-nums text-muted">{people.length}{directory ? ` de ${directory.maxMembers}` : ""}</span></header>
        <ul className="divide-y divide-line">
          {people.map(m => {
            const manageable = isAdmin && directory && m.id !== user.id;
            const full = manageable ? directory.members.find(d => d.id === m.id) ?? null : null;
            return <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <Avatar id={m.id} name={m.displayName} size={34} />
              <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{m.displayName}{m.id === user.id && <span className="ml-1.5 text-[11px] font-normal text-muted">(você)</span>}</p>
                <p className="truncate text-[12px] text-muted">{m.email ?? "—"}</p></div>
              {full
                ? <select aria-label={`Perfil de ${m.displayName}`} className="field-input w-auto py-1 text-[12px]" value={full.role} disabled={busy === m.id}
                    onChange={e => void update(full, { role: e.target.value as MemberRole }, `Perfil de ${m.displayName} alterado para ${e.target.value}.`)}>
                    {ROLE_OPTIONS.map(r => <option key={r}>{r}</option>)}</select>
                : <span className="rounded-full bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink/80">{m.role ?? "Perfil —"}</span>}
              {full && <>
                <button className="icon-button" aria-label={`Redefinir senha de ${m.displayName}`} title="Redefinir senha" disabled={busy === m.id} onClick={() => setResetting(full)}><KeyRound size={15} /></button>
                <button className="icon-button text-rose-700 hover:bg-rose-50" aria-label={`Desativar ${m.displayName}`} title="Desativar conta" disabled={busy === m.id} onClick={() => setDeactivating(full)}><UserX size={15} /></button>
              </>}
              <a href={hrefTo("/tasks", { view: "list", assignees: m.id })} className="hidden text-[12px] text-navy-800 hover:underline sm:inline">Tarefas</a>
            </li>;
          })}
        </ul>
        {isAdmin && atLimit && <p className="border-t border-line px-5 py-3 text-[11px] text-muted">O workspace tem o limite de {directory?.maxMembers} contas ativas (D-149). Desative uma conta para liberar espaço.</p>}
        {!directory && <p className="border-t border-line px-5 py-3 text-[11px] text-muted">Carregando a lista completa de pessoas…</p>}
        {inactive.length > 0 && <div className="border-t border-line">
          <h3 className="px-5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted">Contas desativadas</h3>
          <ul className="divide-y divide-line">{inactive.map(m => <li key={m.id} className="flex items-center gap-3 px-5 py-2.5 opacity-70">
            <Avatar id={m.id} name={m.displayName} size={28} />
            <div className="min-w-0 flex-1"><p className="truncate text-[13px]">{m.displayName}</p><p className="truncate text-[12px] text-muted">{m.email ?? "—"}</p></div>
            <button className="btn-secondary py-1.5" disabled={busy === m.id || atLimit} title={atLimit ? "Limite de contas ativas atingido" : undefined}
              onClick={() => void update(m, { isActive: true }, `${m.displayName} foi reativada.`)}><UserCheck size={14} /> Reativar</button>
          </li>)}</ul>
        </div>}
      </section>
      <div className="space-y-4">
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold"><Shield size={15} /> Perfis-base</h2>
          <dl className="space-y-2.5">{Object.entries(ROLE_INFO).map(([role, info]) => <div key={role}><dt className="text-[13px] font-medium">{role}</dt><dd className="text-[12px] text-muted">{info}</dd></div>)}</dl>
          <p className="mt-3 text-[11px] text-muted">Permissões personalizáveis por perfil. <PendingApiBadge /></p>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold"><Building2 size={15} /> Departamentos</h2>
          <PendingApiNotice feature="Departamentos e subequipes" />
        </section>
      </div>
    </div>
    {adding && <AddMemberModal onClose={() => setAdding(false)} />}
    {resetting && <ResetPasswordModal person={resetting} onClose={() => setResetting(null)} />}
    <ConfirmDialog open={!!deactivating} danger busy={!!deactivating && busy === deactivating.id} title="Desativar conta?" confirmLabel="Desativar"
      message={<>{deactivating?.displayName} não conseguirá mais entrar e as sessões abertas serão encerradas. Tarefas e histórico continuam. Você pode reativar depois.</>}
      onCancel={() => setDeactivating(null)}
      onConfirm={() => { const p = deactivating; if (p) void update(p, { isActive: false }, `${p.displayName} foi desativada.`).then(ok => { if (ok) setDeactivating(null); }); }} />
  </>;
}

function ChangePasswordCard() {
  const { source, handleError, mode } = useWorkspace();
  const { notify } = useToast();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = {
    current: !form.current ? "Informe a senha atual." : null,
    next: form.next.length < 12 ? "Mínimo de 12 caracteres." : form.next === form.current ? "Use uma senha diferente da atual." : null,
    confirm: form.confirm !== form.next ? "As senhas não conferem." : null
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errors.current || errors.next || errors.confirm) return;
    setBusy(true);
    try {
      await source.changePassword({ currentPassword: form.current, newPassword: form.next });
      notify("success", "Senha alterada. As outras sessões abertas foram encerradas.");
      setForm({ current: "", next: "", confirm: "" }); setSubmitted(false);
    } catch (err) { handleError(err, "Não foi possível alterar a senha."); }
    finally { setBusy(false); }
  };
  const field = (key: keyof typeof form, label: string, autoComplete: string) => <label className="block">
    <span className="field-label">{label}</span>
    <input className="field-input mt-1" type="password" autoComplete={autoComplete} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
    {submitted && errors[key] && <span className="mt-1 block text-[12px] text-rose-700">{errors[key]}</span>}
  </label>;
  return <section className="card p-5 lg:col-span-2">
    <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold"><KeyRound size={15} /> Senha e sessão</h2>
    {mode === "demo" ? <p className="text-[12px] text-muted">Na prévia demonstrativa não há senha para alterar.</p>
      : <form onSubmit={e => void submit(e)} noValidate className="grid gap-3 sm:grid-cols-3">
        {field("current", "Senha atual", "current-password")}
        {field("next", "Nova senha", "new-password")}
        {field("confirm", "Confirme a nova senha", "new-password")}
        <div className="sm:col-span-3"><button type="submit" className="btn-primary" disabled={busy}>{busy ? "Salvando…" : "Alterar senha"}</button></div>
      </form>}
    <p className="mt-3 text-[12px] text-muted">A sessão usa um cookie seguro emitido pelo servidor. Para encerrar, use “Sair” no menu do seu perfil.</p>
  </section>;
}

export function SettingsPage() {
  const { user } = useAuth();
  const [tz] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  return <>
    <PageHeader breadcrumb={<span>Conta</span>} title="Configurações" description="Perfil, preferências e conexões pessoais." />
    <div className="mx-auto grid max-w-[1100px] gap-4 px-4 py-6 md:px-8 lg:grid-cols-2">
      <section className="card p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar id={user.id} name={user.displayName} size={56} />
          <div className="min-w-0 flex-1"><p className="text-[17px] font-semibold text-navy-950">{user.displayName}</p><p className="text-[13px] text-muted">{user.email}</p></div>
          <span className="rounded-full bg-navy-900 px-3 py-1 text-[12px] font-medium text-white">{user.role}</span>
        </div>
        <dl className="mt-5 grid gap-3 text-[13px] sm:grid-cols-3">
          <div className="rounded-xl bg-canvas px-3 py-2.5"><dt className="text-[11px] text-muted">Fuso do perfil</dt><dd className="mt-0.5 font-medium">{user.timezone}</dd></div>
          <div className="rounded-xl bg-canvas px-3 py-2.5"><dt className="text-[11px] text-muted">Fuso deste dispositivo</dt><dd className="mt-0.5 font-medium">{tz}</dd></div>
          <div className="rounded-xl bg-canvas px-3 py-2.5"><dt className="text-[11px] text-muted">Idioma</dt><dd className="mt-0.5 font-medium">Português (Brasil)</dd></div>
        </dl>
        <p className="mt-3 text-[11px] text-muted">Edição de nome e fuso horário: <PendingApiBadge /></p>
      </section>
      <section className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold"><Globe size={15} /> Calendário pessoal</h2>
        <p className="mb-3 text-[12px] text-muted">Dias úteis, fins de semana e feriados são configurados individualmente.</p>
        <PendingApiNotice feature="Preferências de calendário" />
      </section>
      <section className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold"><Bot size={15} /> Conexão com Claude</h2>
        <p className="mb-3 text-[12px] leading-5 text-muted">Cada pessoa conecta a própria conta, com escopos configuráveis, auditoria e revogação. A IA nunca excede as suas permissões.</p>
        <PendingApiNotice feature="A conexão MCP com Claude">A conexão está em validação (prova de conceito) e será habilitada após aprovação.</PendingApiNotice>
      </section>
      <ChangePasswordCard />
    </div>
  </>;
}

export function NotFoundPage() {
  return <EmptyState icon={<Compass size={22} />} title="Página não encontrada" description="O endereço pode estar incorreto ou a página foi movida." action={<a href={hrefTo("/dashboard")} className="btn-primary">Ir para o Dashboard</a>} />;
}
