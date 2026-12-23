import { useCallback, useEffect, useState } from "react";
import { Bot, Check, Copy, Unplug } from "lucide-react";
import { PORTFOLIO } from "../../app/portfolio";
import { hrefTo } from "../../app/router";
import { useAuth } from "../../app/session";
import { api } from "../../lib/api/client";
import type { ClaudeConnection, ClaudeScope } from "../../lib/api/contracts";
import { formatDateTime } from "../../utils/dates";
import { ConfirmDialog } from "../ui/Modal";
import { useToast } from "../ui/Toast";
import { Spinner } from "../ui/atoms";
import { CLAUDE_ACCENT, ClaudeScopeOptions, type ClaudeScopeValue } from "./ClaudeScopes";

/** D-160: Configurações → Conexão com Claude (endereço do conector, conexões ativas, escopos e revogação). */
export function ClaudeConnectionCard() {
  const { user, source } = useAuth();
  const { notify } = useToast();
  const [connections, setConnections] = useState<ClaudeConnection[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<ClaudeConnection | null>(null);
  const [busyRevoke, setBusyRevoke] = useState(false);
  const connectorUrl = source.mode === "api" ? `${window.location.origin}/mcp` : "https://seu-dominio.exemplo/mcp";
  const allowed: ClaudeScope[] = user.role === "Viewer" ? ["read"] : ["read", "write", "delete"];

  const demo = source.mode !== "api";
  const load = useCallback(() => {
    // Demonstração: uma conexão de exemplo, alterada só na memória.
    if (source.mode !== "api") {
      setConnections([{ id: "demo-conn", clientName: "Claude", scopes: ["read", "write"], confirmDestructive: true, createdAt: new Date(Date.now() - 3 * 864e5).toISOString(), lastUsedAt: new Date(Date.now() - 2 * 36e5).toISOString() }]);
      return;
    }
    api.listClaudeConnections().then(d => { setConnections(d.connections); setError(null); })
      .catch(err => setError(err instanceof Error ? err.message : "Não foi possível carregar as conexões."));
  }, [source.mode]);
  useEffect(load, [load]);

  async function copy() {
    try { await navigator.clipboard.writeText(connectorUrl); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { notify("error", "Não foi possível copiar. Selecione o endereço e copie manualmente."); }
  }

  async function save(connection: ClaudeConnection, value: ClaudeScopeValue) {
    const previous = connections;
    setConnections(list => list?.map(c => c.id === connection.id ? { ...c, ...value } : c) ?? null);
    if (demo) { notify("success", "Permissões atualizadas (demonstração: nada é salvo)."); return; }
    setSaving(connection.id);
    try { await api.updateClaudeConnection(connection.id, value); notify("success", "Permissões do Claude atualizadas."); }
    catch (err) { setConnections(previous); notify("error", err instanceof Error ? err.message : "Não foi possível salvar."); }
    finally { setSaving(null); }
  }

  async function revoke() {
    if (!revoking) return;
    setBusyRevoke(true);
    try {
      if (!demo) await api.revokeClaudeConnection(revoking.id);
      setConnections(list => list?.filter(c => c.id !== revoking.id) ?? null);
      notify("success", "Claude desconectado. O acesso foi encerrado na hora.");
      setRevoking(null);
    } catch (err) { notify("error", err instanceof Error ? err.message : "Não foi possível desconectar."); }
    finally { setBusyRevoke(false); }
  }

  return <section className="card p-5 lg:col-span-2">
    <div className="flex flex-wrap items-start gap-3">
      <span className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-xl" style={{ color: CLAUDE_ACCENT, background: `${CLAUDE_ACCENT}1c`, boxShadow: `inset 0 0 0 1px ${CLAUDE_ACCENT}2e` }}><Bot size={18} /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[14px] font-semibold text-navy-950">Conexão com Claude</h2>
        <p className="mt-0.5 text-[12px] leading-5 text-muted">Converse com o Claude sobre as suas tarefas, peça para criar, atualizar ou comentar. Cada pessoa conecta a própria conta, e o Claude nunca passa das suas permissões.</p>
      </div>
    </div>

    {<>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="self-start rounded-xl bg-canvas px-4 py-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[.12em] text-muted">Como conectar</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12px] leading-5 text-ink">
            <li>No Claude, abra <strong>Configurações → Conectores</strong> e escolha <strong>Adicionar conector personalizado</strong>.</li>
            <li>Dê um nome (por exemplo, “{PORTFOLIO ? "Meu gerenciador" : "Valor Internacional"}”) e cole o endereço abaixo.</li>
            <li>Clique em <strong>Conectar</strong>: esta tela pede o seu login e as permissões.</li>
          </ol>
          {demo && <a href={hrefTo("/conectar-claude", { client: "demo" })} className="mt-2 inline-block text-[12px] font-medium text-navy-800 underline underline-offset-2">Ver a tela de autorização (exemplo)</a>}
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1 pl-3 pr-1">
            <code className="min-w-0 flex-1 truncate text-[12px] text-navy-950" title={connectorUrl}>{connectorUrl}</code>
            <button type="button" className="btn-secondary !px-2.5 !py-1.5 text-[12px]" onClick={() => void copy()} aria-label="Copiar endereço do conector">
              {copied ? <><Check size={14} /> Copiado</> : <><Copy size={14} /> Copiar</>}
            </button>
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.12em] text-muted">Suas conexões</p>
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-3 text-[12px] text-rose-800">{error}</p>}
          {!error && connections === null && <Spinner label="Carregando…" />}
          {connections?.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-[12px] text-muted">Nenhuma conexão ativa. Siga os passos ao lado para conectar.</p>}
          <div className="grid gap-3">
            {connections?.map(c => <div key={c.id} className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2.5 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-navy-950">{c.clientName}</p>
                  <p className="text-[11px] text-muted">Conectado em {formatDateTime(c.createdAt)} · {c.lastUsedAt ? `último uso ${formatDateTime(c.lastUsedAt)}` : "ainda não usado"}</p>
                </div>
                <button type="button" className="btn-ghost !px-2.5 !py-1.5 text-[12px] text-rose-700" onClick={() => setRevoking(c)}><Unplug size={14} /> Desconectar</button>
              </div>
              <ClaudeScopeOptions value={{ scopes: c.scopes, confirmDestructive: c.confirmDestructive }} allowed={allowed} compact disabled={saving === c.id} onChange={v => void save(c, v)} />
            </div>)}
          </div>
        </div>
      </div>
    </>}

    <ConfirmDialog open={revoking !== null} title="Desconectar o Claude?" danger busy={busyRevoke} confirmLabel="Desconectar"
      message={<>O Claude perde o acesso na hora. Para usar de novo, conecte pelo próprio Claude. O histórico de ações continua registrado.</>}
      onConfirm={() => void revoke()} onCancel={() => setRevoking(null)} />
  </section>;
}
