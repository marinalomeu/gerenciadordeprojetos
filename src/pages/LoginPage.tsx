import { useState } from "react";
import { AlertCircle, Eye, EyeOff, FlaskConical, Info, Loader2, LockKeyhole } from "lucide-react";
import { loginErrorMessage, useSession } from "../app/session";
import { BrandLogo } from "../components/ui/BrandLogo";
import { STATUS_META, STATUS_ORDER } from "../utils/tokens";

/** Login fechado: sem cadastro público; contas criadas por administradores. */
export function LoginPage({ apiAvailable, notice }: { apiAvailable: boolean; notice?: string }) {
  const { login, enterDemo } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const emailInvalid = (touched || submitted) && !/^\S+@\S+\.\S+$/.test(email.trim());
  const demoAllowed = import.meta.env.DEV || !apiAvailable;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) return;
    setBusy(true); setError(null);
    try { await login(email, password); }
    catch (err) { setError(loginErrorMessage(err)); }
    finally { setBusy(false); }
  }

  return <div className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
    <aside className="relative hidden overflow-hidden bg-navy-950 px-12 py-10 text-white lg:flex lg:flex-col">
      <BrandLogo className="h-10" />
      <div className="mt-auto max-w-md">
        <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-slate-400">Workspace da equipe</p>
        <h1 className="mt-3 text-[32px] font-semibold leading-tight tracking-tight">Projetos, tarefas e prazos em um só lugar.</h1>
        <p className="mt-4 text-[15px] leading-7 text-slate-300">Acompanhe responsáveis, prioridades e o andamento da operação com Board, List, Calendar e Workload.</p>
      </div>
      <div className="mt-10 flex flex-wrap gap-2" aria-hidden>
        {STATUS_ORDER.map(s => <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-white/[.07] px-3 py-1 text-[11px] text-slate-200"><span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_META[s].color }} />{s}</span>)}
      </div>
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/[.04]" />
      <div className="pointer-events-none absolute -right-10 top-40 h-52 w-52 rounded-full bg-white/[.03]" />
    </aside>

    <main className="flex flex-col">
      <div className="flex items-center bg-navy-950 px-6 py-4 lg:hidden"><BrandLogo className="h-8" /></div>
      <div className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-[380px]">
          <div className="mb-8">
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white"><LockKeyhole size={20} /></div>
            <h2 className="text-2xl font-semibold tracking-tight text-navy-950">Entrar</h2>
            <p className="mt-1.5 text-[13px] text-muted">Use a conta criada pelo administrador do workspace.</p>
          </div>

          {notice && <div className="mb-4 flex gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-[13px] text-sky-900"><Info size={16} className="mt-0.5 flex-none" />{notice}</div>}
          {!apiAvailable && <div className="mb-4 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] text-amber-900">
            <AlertCircle size={16} className="mt-0.5 flex-none" /><span>O servidor ainda não está disponível neste ambiente (banco não configurado). O login funcionará assim que a API estiver publicada.</span>
          </div>}
          {error && <div role="alert" className="mb-4 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[13px] text-rose-800"><AlertCircle size={16} className="mt-0.5 flex-none" />{error}</div>}

          <form onSubmit={submit} noValidate className="space-y-4">
            <div>
              <label htmlFor="email" className="field-label">E-mail</label>
              <input id="email" type="email" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} onBlur={() => { if (email.trim()) setTouched(true); }}
                aria-invalid={emailInvalid} className={`field-input min-h-[42px] ${emailInvalid ? "border-rose-400" : ""}`} placeholder="voce@empresa.com" />
              {emailInvalid && <p className="mt-1 text-[12px] text-rose-600">Informe um e-mail válido.</p>}
            </div>
            <div>
              <label htmlFor="password" className="field-label">Senha</label>
              <div className="relative">
                <input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
                  className="field-input min-h-[42px] pr-10" placeholder="••••••••" />
                <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </div>
              {submitted && !password && <p className="mt-1 text-[12px] text-rose-600">Informe a senha.</p>}
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full py-2.5 text-[14px]">{busy ? <><Loader2 size={16} className="animate-spin" /> Entrando…</> : "Entrar"}</button>
          </form>
          <p className="mt-5 text-center text-[12px] text-muted">Não tem acesso? Peça ao administrador do workspace para criar a sua conta.</p>

          {demoAllowed && <div className="mt-8 border-t border-line pt-6">
            <button type="button" onClick={enterDemo} className="btn-secondary w-full"><FlaskConical size={15} /> Explorar prévia com dados demonstrativos</button>
            <p className="mt-2 text-center text-[11px] leading-4 text-muted">Dados fictícios em memória, sem conexão com o servidor. Nada é salvo.</p>
          </div>}
        </div>
      </div>
    </main>
  </div>;
}
