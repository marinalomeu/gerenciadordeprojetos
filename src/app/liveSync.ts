/*
 * D-161: atualização automática. Consulta GET /api/changes (um número de revisão) e, quando ele
 * muda, avisa a interface para recarregar. Para poupar o banco (Neon Free), só consulta com a aba
 * visível e enquanto a pessoa está ativa; também adia a recarga enquanto ela digita.
 */
export const LIVE_POLL_MS = 15_000;
export const LIVE_IDLE_MS = 5 * 60_000;
/** Evento global disparado depois que os dados foram recarregados por mudança remota. */
export const DATA_CHANGED_EVENT = "valor:data-changed";

export interface LiveSyncOptions {
  getRevision(): Promise<string>;
  onChange(): Promise<void>;
  now?: () => number;
  isHidden?: () => boolean;
  isTyping?: () => boolean;
}

export function isTypingInField(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || el instanceof HTMLTextAreaElement
    || (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range", "color", "file"].includes(el.type));
}

/** Lógica pura (sem timers) para poder ser testada: cada chamada de tick() faz no máximo uma consulta. */
export function createLiveSync({ getRevision, onChange, now = Date.now, isHidden = () => document.hidden, isTyping = isTypingInField }: LiveSyncOptions) {
  let last: string | null = null;
  let busy = false;
  let lastActivity = now();
  const idle = () => now() - lastActivity > LIVE_IDLE_MS;
  return {
    async tick(): Promise<"skipped" | "same" | "changed" | "deferred"> {
      if (busy || isHidden() || idle()) return "skipped";
      busy = true;
      try {
        const revision = await getRevision();
        if (last === null || revision === last) { last = revision; return "same"; }
        if (isTyping()) return "deferred"; // tenta de novo na próxima rodada
        last = revision;
        await onChange();
        return "changed";
      } catch {
        return "skipped";
      } finally {
        busy = false;
      }
    },
    /** Marca atividade; devolve true se a pessoa estava parada (vale conferir na hora). */
    activity(): boolean {
      const wasIdle = idle();
      lastActivity = now();
      return wasIdle;
    }
  };
}
