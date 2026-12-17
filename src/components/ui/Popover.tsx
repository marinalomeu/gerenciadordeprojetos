import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

interface PopoverProps {
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  onClose(): void;
  children: ReactNode;
  align?: "start" | "end";
  width?: number;
  className?: string;
}

/**
 * Painel flutuante posicionado em relação a um elemento âncora. Renderizado em
 * portal para não ser cortado por áreas com rolagem (colunas do Board, tabelas).
 */
export function Popover({ anchor, open, onClose, children, align = "start", width = 240, className = "" }: PopoverProps) {
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const place = () => {
      const rect = anchor.current!.getBoundingClientRect();
      const height = panel.current?.offsetHeight ?? 280;
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const openUp = spaceBelow < Math.min(height, 260) && rect.top > spaceBelow;
      const w = Math.min(width, window.innerWidth - 16);
      let left = align === "end" ? rect.right - w : rect.left;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      const top = openUp ? Math.max(8, rect.top - height - 6) : rect.bottom + 6;
      setPos({ top, left, maxHeight: openUp ? rect.top - 14 : spaceBelow - 6 });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, anchor, align, width]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (panel.current?.contains(target) || anchor.current?.contains(target)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); anchor.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey, true); };
  }, [open, onClose, anchor]);

  if (!open) return null;
  return createPortal(
    // Eventos de portal sobem pela árvore React: impedir que cliques no menu acionem o elemento pai (ex.: abrir o cartão).
    <div ref={panel} role="dialog" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()} style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: Math.min(width, window.innerWidth - 16), maxHeight: pos ? Math.max(160, pos.maxHeight) : undefined }}
      className={`fixed z-[70] overflow-auto rounded-xl border border-line bg-white p-1.5 shadow-lift animate-in ${className}`}>
      {children}
    </div>,
    document.body
  );
}

export function MenuItem({ children, onClick, active, danger, disabled, icon }: { children: ReactNode; onClick?(): void; active?: boolean; danger?: boolean; disabled?: boolean; icon?: ReactNode }) {
  return <button type="button" disabled={disabled} onClick={onClick}
    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition disabled:cursor-not-allowed disabled:opacity-45 ${danger ? "text-rose-700 hover:bg-rose-50" : "text-ink hover:bg-canvas"} ${active ? "bg-accent/60 font-medium" : ""}`}>
    {icon}{children}
  </button>;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[.14em] text-muted">{children}</p>;
}

export function MenuDivider() {
  return <div className="my-1 h-px bg-line" />;
}
