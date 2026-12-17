import { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Plus, X } from "lucide-react";
import { api, ApiError, type BootstrapInput } from "../lib/api/client";
import { navigate } from "../app/router";
import { BrandLogo } from "../components/ui/BrandLogo";

type Role = BootstrapInput["users"][number]["role"];
interface Account { displayName: string; email: string; password: string; role: Role }
const ROLES: Role[] = ["Admin", "Manager", "Collaborator", "Viewer"];
const EMPTY: Account = { displayName: "", email: "", password: "", role: "Collaborator" };

function accountErrors(a: Account) {
  return {
    displayName: !a.displayName.trim() ? "Informe o nome." : null,
    email: !/^\S+@\S+\.\S+$/.test(a.email.trim()) ? "E-mail inválido." : null,
    password: a.password.length < 12 ? "Mínimo de 12 caracteres." : null
  };
}

/**
 * Configuração inicial (uso único): cria o workspace e de uma a três contas (D-149)
 * pelo endpoint de bootstrap. O segredo de bootstrap é definido nas variáveis do
 * Cloudflare Pages e nunca fica no código. Depois do primeiro uso, a API recusa (409).
 */
export function SetupPage() {
  const [secret, setSecret] = useState("");
  const [workspaceName, setWorkspaceName] = useState("Valor Internacional");
  const [accounts, setAccounts] = useState<Account[]>([{ ...EMPTY, role: "Admin" }, { ...EMPTY, role: "Manager" }, { ...EMPTY }]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const errors = accounts.map(accountErrors);
  const emails = accounts.map(a => a.email.trim().toLowerCase());
  const duplicate = new Set(emails.filter(Boolean)).size !== emails.filter(Boolean).length;
  const noAdmin = !accounts.some(a => a.role === "Admin");
  const invalid = !secret.trim() || !workspaceName.trim() || duplicate || noAdmin || errors.some(e => e.displayName || e.email || e.password);
  const update = (i: number, patch: Partial<Account>) => setAccounts(list => list.map((a, j) => j === i ? { ...a, ...patch } : a));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (invalid) return;
    setBusy(true); setError(null);
    try {
      await api.bootstrapWorkspace(secret.trim(), {
        workspaceName: workspaceName.trim(),
        users: accounts.map(a => ({ ...a, displayName: a.displayName.trim(), email: a.email.trim().toLowerCase() }))
      });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError("A configuração inicial já foi feita. Entre com uma das contas criadas.");
      else if (err instanceof ApiError && err.status === 401) setError("Segredo de configuração incorreto.");
      else if (err instanceof ApiError && err.status === 404) setError("O servidor não encontrou DATABASE_URL ou BOOTSTRAP_SECRET. Cadastre os dois em Cloudflare → Workers → gerenciadordeprojetos → Settings → Variables and Secrets (tipo Secret) e tente de novo. Para conferir, abra /api/health.");
      else setError(err instanceof Error ? err.message : "Não foi possível concluir a configuração.");
    } finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-canvas">
    <header className="bg-navy-950 px-6 py-4"><BrandLogo className="h-8" /></header>
    <main className="mx-auto max-w-[760px] px-5 py-10">
      {done ? <div className="card p-8 text-center">
        <CheckCircle2 size={36} className="mx-auto text-emerald-600" />
        <h1 className="mt-3 text-xl font-semibold text-navy-950">Workspace criado</h1>
        <p className="mt-1.5 text-[14px] text-muted">As contas criadas já podem entrar. Esta tela não poderá ser usada novamente.</p>
        <button className="btn-primary mx-auto mt-6" onClick={() => navigate("/dashboard")}>Ir para o login</button>
      </div> : <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-950">Configuração inicial</h1>
          <p className="mt-1.5 text-[13px] text-muted">Uso único: cria o workspace e de uma a três contas de acesso (ao menos uma Admin). Depois disso, a configuração fica bloqueada.</p>
        </div>
        {error && <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[13px] text-rose-800"><AlertCircle size={16} className="mt-0.5 flex-none" />{error}</div>}
        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <label className="block"><span className="field-label">Nome do workspace</span>
            <input className="field-input mt-1" value={workspaceName} maxLength={120} onChange={e => setWorkspaceName(e.target.value)} />
            {submitted && !workspaceName.trim() && <span className="mt-1 block text-[12px] text-rose-700">Informe o nome.</span>}</label>
          <label className="block"><span className="field-label flex items-center gap-1.5"><KeyRound size={13} /> Segredo de configuração</span>
            <input className="field-input mt-1" type="password" autoComplete="off" value={secret} onChange={e => setSecret(e.target.value)} />
            <span className="mt-1 block text-[12px] text-muted">O valor de <code>BOOTSTRAP_SECRET</code> definido no Cloudflare.</span>
            {submitted && !secret.trim() && <span className="mt-1 block text-[12px] text-rose-700">Informe o segredo.</span>}</label>
        </section>
        {accounts.map((a, i) => <section key={i} className="card grid gap-4 p-5 sm:grid-cols-2">
          <div className="flex items-center justify-between sm:col-span-2">
            <h2 className="text-[13px] font-semibold">Conta {i + 1}</h2>
            {accounts.length > 1 && <button type="button" className="btn-ghost py-1 text-[12px]" onClick={() => setAccounts(list => list.filter((_, j) => j !== i))}><X size={13} /> Cadastrar depois</button>}
          </div>
          <label className="block"><span className="field-label">Nome</span>
            <input className="field-input mt-1" value={a.displayName} maxLength={120} onChange={e => update(i, { displayName: e.target.value })} />
            {submitted && errors[i].displayName && <span className="mt-1 block text-[12px] text-rose-700">{errors[i].displayName}</span>}</label>
          <label className="block"><span className="field-label">E-mail</span>
            <input className="field-input mt-1" type="email" value={a.email} maxLength={254} onChange={e => update(i, { email: e.target.value })} />
            {submitted && errors[i].email && <span className="mt-1 block text-[12px] text-rose-700">{errors[i].email}</span>}</label>
          <label className="block"><span className="field-label">Senha</span>
            <input className="field-input mt-1" type="password" autoComplete="new-password" value={a.password} maxLength={128} onChange={e => update(i, { password: e.target.value })} />
            {submitted && errors[i].password && <span className="mt-1 block text-[12px] text-rose-700">{errors[i].password}</span>}</label>
          <label className="block"><span className="field-label">Papel</span>
            <select className="field-input mt-1" value={a.role} onChange={e => update(i, { role: e.target.value as Role })}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></label>
        </section>)}
        {accounts.length < 3 && <button type="button" className="btn-secondary w-full justify-center" onClick={() => setAccounts(list => [...list, { ...EMPTY }])}><Plus size={14} /> Adicionar conta ({accounts.length} de 3)</button>}
        {accounts.length < 3 && <p className="text-[12px] text-muted">As contas restantes podem ser criadas depois por uma pessoa Admin, na tela Team.</p>}
        {submitted && duplicate && <p className="text-[13px] text-rose-700">Os e-mails devem ser diferentes.</p>}
        {submitted && noAdmin && <p className="text-[13px] text-rose-700">Defina ao menos uma conta como Admin.</p>}
        <div className="flex justify-end"><button className="btn-primary" disabled={busy}>{busy ? <><Loader2 size={15} className="animate-spin" /> Criando…</> : "Criar workspace e contas"}</button></div>
      </form>}
    </main>
  </div>;
}
