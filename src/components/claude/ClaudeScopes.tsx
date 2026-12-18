import type { ReactNode } from "react";
import { Check, Eye, PencilLine, ShieldCheck, Trash2 } from "lucide-react";
import type { ClaudeScope } from "../../lib/api/contracts";

/** D-160: cor de destaque da conexão com Claude (cartões, ícones). */
export const CLAUDE_ACCENT = "#7c5cd6";

export interface ClaudeScopeValue { scopes: ClaudeScope[]; confirmDestructive: boolean }

function Option({ icon, color, title, description, checked, disabled, locked, compact, onChange }: {
  icon: ReactNode; color: string; title: string; description: string; checked: boolean; disabled?: boolean; locked?: boolean; compact?: boolean; onChange?(value: boolean): void;
}) {
  return <label title={compact ? description : undefined} className={`flex items-start gap-3 rounded-xl border ${compact ? "items-center px-3 py-2" : "px-3.5 py-3"} transition ${checked ? "border-transparent" : "border-slate-200 bg-white"} ${disabled ? "opacity-55" : locked ? "" : "cursor-pointer hover:border-slate-300"}`}
    style={checked ? { background: `${color}12`, boxShadow: `inset 0 0 0 1px ${color}38` } : undefined}>
    <span className="inline-flex h-7 w-7 flex-none items-center justify-center rounded-lg" style={{ color, background: `${color}1c` }}>{icon}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-[13px] font-semibold text-navy-950">{title}</span>
      {!compact && <span className="mt-0.5 block text-[12px] leading-5 text-muted">{description}</span>}
    </span>
    <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled || locked} onChange={e => onChange?.(e.target.checked)} />
    <span aria-hidden className={`inline-flex h-5 w-5 flex-none items-center justify-center rounded-md border transition peer-focus-visible:ring-2 peer-focus-visible:ring-navy-600 ${checked ? "border-transparent text-white" : "border-slate-300 bg-white"}`}
      style={checked ? { background: color } : undefined}>{checked && <Check size={13} strokeWidth={3} />}</span>
  </label>;
}

/** Escopos da conexão: leitura sempre; criar/editar, lixeira e confirmação são opcionais. */
export function ClaudeScopeOptions({ value, allowed, onChange, disabled, compact }: {
  value: ClaudeScopeValue; allowed: ClaudeScope[]; onChange(value: ClaudeScopeValue): void; disabled?: boolean;
  /** Versão enxuta (Configurações): só títulos, em duas colunas; a descrição vira dica ao passar o mouse. */
  compact?: boolean;
}) {
  const has = (scope: ClaudeScope) => value.scopes.includes(scope);
  const toggle = (scope: ClaudeScope, on: boolean) => onChange({
    ...value,
    scopes: (["read", "write", "delete"] as ClaudeScope[]).filter(s => s === "read" || (s === scope ? on : value.scopes.includes(s)))
  });
  return <div className={`grid gap-2 ${compact ? "sm:grid-cols-2" : ""}`}>
    <Option compact={compact} icon={<Eye size={15} />} color="#3a6fd1" title={compact ? "Ver tudo (sempre)" : "Ver projetos, pessoas e tarefas"} description="Sempre incluído. Respeita projetos restritos e as suas permissões." checked locked />
    <Option compact={compact} icon={<PencilLine size={15} />} color="#2f9e7a" title={compact ? "Criar, editar e comentar" : "Criar e editar tarefas e comentar"} description={allowed.includes("write") ? "Status, datas, responsáveis, subtarefas e comentários." : "Seu perfil (Viewer) só permite leitura."}
      checked={has("write")} disabled={disabled || !allowed.includes("write")} onChange={on => toggle("write", on)} />
    <Option compact={compact} icon={<Trash2 size={15} />} color="#d6487f" title={compact ? "Mover para a lixeira" : "Mover tarefas para a lixeira"} description={allowed.includes("delete") ? "Nada é apagado de vez: a lixeira guarda por 60 dias." : "Seu perfil (Viewer) só permite leitura."}
      checked={has("delete")} disabled={disabled || !allowed.includes("delete")} onChange={on => toggle("delete", on)} />
    {has("delete") && <Option compact={compact} icon={<ShieldCheck size={15} />} color="#b7791f" title={compact ? "Confirmar antes da lixeira" : "Pedir minha confirmação antes"} description="O Claude precisa perguntar na conversa e receber o seu “sim” antes de mover algo para a lixeira."
      checked={value.confirmDestructive} disabled={disabled} onChange={on => onChange({ ...value, confirmDestructive: on })} />}
  </div>;
}
