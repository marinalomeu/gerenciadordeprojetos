import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose(): void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Painel lateral (detalhe) em vez de diálogo centralizado. */
  variant?: "dialog" | "drawer";
  hideHeader?: boolean;
}

const SIZES = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" };

function useFocusTrap(open: boolean, container: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = container.current;
    const focusable = () => Array.from(node?.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])") ?? []);
    const auto = node?.querySelector<HTMLElement>("[autofocus], [data-autofocus]");
    (auto ?? focusable()[0] ?? node)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !node) return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    node?.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { node?.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, [open, container]);
}

export function Modal({ open, onClose, title, description, children, footer, size = "md", variant = "dialog", hideHeader }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(open, ref);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;

  const drawer = variant === "drawer";
  return createPortal(
    <div className={`fixed inset-0 z-50 flex ${drawer ? "justify-end" : "items-end justify-center p-0 sm:items-center sm:p-4"}`}>
      <div className="absolute inset-0 bg-navy-950/35 backdrop-blur-[1px] animate-fade" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} tabIndex={-1}
        className={drawer
          ? "relative flex h-full w-full max-w-[920px] flex-col bg-white shadow-2xl outline-none animate-slide-left"
          : `relative flex max-h-[92vh] w-full ${SIZES[size]} flex-col rounded-t-2xl bg-white shadow-2xl outline-none animate-in sm:rounded-2xl`}>
        {!hideHeader && <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-navy-950">{title}</h2>
            {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="icon-button -mr-1 h-8 w-8 border-transparent"><X size={18} /></button>
        </div>}
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3.5 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Confirmar", danger, busy, onConfirm, onCancel }: {
  open: boolean; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm(): void; onCancel(): void;
}) {
  return <Modal open={open} onClose={onCancel} title={title} size="sm"
    footer={<>
      <button type="button" className="btn-ghost" onClick={onCancel}>Cancelar</button>
      <button type="button" data-autofocus className={danger ? "btn-danger" : "btn-primary"} disabled={busy} onClick={onConfirm}>{busy ? "Aguarde…" : confirmLabel}</button>
    </>}>
    <div className="px-5 py-5 text-sm leading-6 text-ink sm:px-6">{message}</div>
  </Modal>;
}
