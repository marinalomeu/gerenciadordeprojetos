import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";
interface ToastItem { id: number; kind: ToastKind; message: string; action?: { label: string; run: () => void } }
interface ToastContextValue { notify(kind: ToastKind, message: string, action?: ToastItem["action"]): void }

const ToastContext = createContext<ToastContextValue | null>(null);
let nextId = 1;

const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info };
const TONES = { success: "text-emerald-600", error: "text-rose-600", info: "text-navy-700" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: number) => setToasts(list => list.filter(t => t.id !== id)), []);
  const notify = useCallback((kind: ToastKind, message: string, action?: ToastItem["action"]) => {
    const id = nextId++;
    setToasts(list => [...list.slice(-3), { id, kind, message, action }]);
    setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4500);
  }, [dismiss]);
  const value = useMemo(() => ({ notify }), [notify]);

  return <ToastContext.Provider value={value}>
    {children}
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 left-1/2 z-[80] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2 sm:left-auto sm:right-5 sm:translate-x-0">
      {toasts.map(toast => {
        const Icon = ICONS[toast.kind];
        return <div key={toast.id} role={toast.kind === "error" ? "alert" : "status"} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-lift animate-in">
          <Icon size={18} className={`mt-0.5 flex-none ${TONES[toast.kind]}`} />
          <p className="flex-1 text-ink">{toast.message}</p>
          {toast.action && <button className="font-medium text-navy-800 hover:underline" onClick={() => { toast.action!.run(); dismiss(toast.id); }}>{toast.action.label}</button>}
          <button aria-label="Fechar aviso" className="text-muted hover:text-ink" onClick={() => dismiss(toast.id)}><X size={16} /></button>
        </div>;
      })}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast fora do ToastProvider");
  return ctx;
}
