import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeftRight, Bot, LockKeyhole } from "lucide-react";
import { hrefTo, navigate, useRoute } from "../app/router";
import { useToast } from "../components/ui/Toast";
import { PORTFOLIO } from "../app/portfolio";
import { useAuth } from "../app/session";
import { BrandLogo } from "../components/ui/BrandLogo";
import { Avatar, Spinner } from "../components/ui/atoms";
import { CLAUDE_ACCENT, ClaudeScopeOptions, type ClaudeScopeValue } from "../components/claude/ClaudeScopes";
import { api } from "../lib/api/client";
import type { ClaudeAuthorizationRequest } from "../lib/api/contracts";

/**
 * D-160: tela de consentimento da conexão com Claude (#/conectar-claude?<parâmetros OAuth>).
 * Chega aqui pelo /oauth/authorize; quem não está logado vê o login antes e volta para cá.
 */
export function ClaudeConnectPage() {
  const { params } = useRoute();
  const { user, source } = useAuth();
  const { notify } = useToast();
  const query = params.toString();
  const [request, setRequest] = useState<ClaudeAuthorizationRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState<ClaudeScopeValue>({ scopes: ["read"], confirmDestructive: true });
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = PORTFOLIO ? "Conectar o Claude (demo)" : "Conectar o Claude | Valor Internacional";
    if (source.mode !== "api") {
      // Demonstração: um pedido de exemplo, para mostrar a tela.
      const allowed = (user.role === "Viewer" ? ["read"] : ["read", "write", "delete"]) as ClaudeAuthorizationRequest["allowedScopes"];
      setRequest({ clientName: "Claude", redirectHost: "claude.ai", requestedScopes: ["read", "write", "delete"], allowedScopes: allowed, existing: null });
      setValue({ scopes: ["read", "write"], confirmDestructive: true });
      return;
    }
    let alive = true;
    api.getClaudeAuthorization(query).then(data => {
      if (!alive) return;
      setRequest(data);
      // Padrão: leitura + criar/editar; lixeira desligada. Reautorizar mantém o que já estava valendo.
      setValue(data.existing ?? { scopes: data.allowedScopes.includes("write") ? ["read", "write"] : ["read"], confirmDestructive: true });
    }).catch(err => alive && setError(err instanceof Error ? err.message : "Pedido de conexão inválido."));
    return () => { alive = false; };
  }, [query, source.mode, user.role]);

  async function decide(decision: "approve" | "deny") {
    setBusy(decision); setError(null);
    if (source.mode !== "api") {
      notify("success", decision === "approve" ? "Na demonstração a conexão não é criada; no app real você volta ao Claude já conectado." : "Conexão recusada (demonstração).");
      navigate("/settings");
      return;
    }
    try {
      const { redirectUrl } = await api.decideClaudeAuthorization({ query, decision, scopes: value.scopes, confirmDestructive: value.confirmDestructive });
      setDone(true);
      window.location.assign(redirectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível concluir.");
      setBusy(null);
    }
  }

  return <div className="min-h-screen bg-canvas">
    <header className="bg-navy-950 px-5 py-4 sm:px-8"><BrandLogo className="h-8" /></header>
    <main className="mx-auto max-w-[520px] px-4 py-10 sm:py-14">
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 pb-5 pt-6 text-center">
          <div className="mx-auto flex w-fit items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-950 text-[13px] font-bold tracking-wide text-white">{PORTFOLIO ? "G" : "VI"}</span>
            <ArrowLeftRight size={16} className="text-muted" />
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl" style={{ color: CLAUDE_ACCENT, background: `${CLAUDE_ACCENT}1c`, boxShadow: `inset 0 0 0 1px ${CLAUDE_ACCENT}33` }}><Bot size={20} /></span>
          </div>
          <h1 className="mt-4 text-[19px] font-semibold tracking-tight text-navy-950">Conectar o Claude</h1>
          {request && <p className="mt-1.5 text-[13px] leading-5 text-muted"><strong className="font-semibold text-ink">{request.clientName}</strong> quer acessar o gerenciador de projetos em seu nome.</p>}
        </div>

        <div className="px-6 py-5">
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
            <Avatar id={user.id} name={user.displayName} size={30} />
            <div className="min-w-0 flex-1 text-[12px] leading-4"><p className="font-semibold text-navy-950">{user.displayName}</p><p className="text-muted">O Claude terá as mesmas permissões que você ({user.role}), nunca mais.</p></div>
          </div>

          {error && <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-[13px] text-rose-800"><AlertCircle size={16} className="mt-0.5 flex-none" />{error}</div>}

          {!request && !error && <div className="flex justify-center py-8"><Spinner label="Conferindo o pedido…" /></div>}

          {request && <>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.12em] text-muted">O que o Claude poderá fazer</p>
            <ClaudeScopeOptions value={value} allowed={request.allowedScopes} onChange={setValue} disabled={busy !== null || done} />
            <p className="mt-4 flex items-start gap-2 text-[12px] leading-5 text-muted"><LockKeyhole size={13} className="mt-0.5 flex-none" />
              Cada ação feita pelo Claude fica registrada. Você muda as permissões ou desconecta quando quiser em Configurações → Conexão com Claude.</p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-ghost" disabled={busy !== null || done} onClick={() => void decide("deny")}>{busy === "deny" ? "Recusando…" : "Recusar"}</button>
              <button type="button" className="btn-primary" disabled={busy !== null || done} onClick={() => void decide("approve")}>{busy === "approve" || done ? "Conectando…" : "Permitir acesso"}</button>
            </div>
            <p className="mt-3 text-center text-[11px] text-muted">Depois você volta para {request.redirectHost}.</p>
          </>}

          {error && !request && <div className="mt-2 text-center"><a href={hrefTo("/settings")} className="btn-secondary">Ir para Configurações</a></div>}
        </div>
      </div>
    </main>
  </div>;
}
