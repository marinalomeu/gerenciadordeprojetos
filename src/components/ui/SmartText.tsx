import { Check } from "lucide-react";
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";
import { parseTextBlocks, smartBackspace, smartEnter, smartIndent, smartInput, type TextEdit } from "../../utils/smartText";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
};

/**
 * Textarea com atalhos de escrita no estilo Notion (tópicos "•", setas "→", listas que continuam no Enter).
 * O valor salvo continua sendo texto puro.
 */
export const SmartTextarea = forwardRef<HTMLTextAreaElement, Props>(function SmartTextarea({ value, onValueChange, onKeyDown, ...rest }, ref) {
  const inner = useRef<HTMLTextAreaElement>(null);
  const pendingCaret = useRef<number | null>(null);
  useImperativeHandle(ref, () => inner.current!, []);

  useLayoutEffect(() => {
    if (pendingCaret.current === null || !inner.current) return;
    inner.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  }, [value]);

  const apply = (edit: TextEdit) => { pendingCaret.current = edit.caret; onValueChange(edit.value); };

  return <textarea ref={inner} {...rest} value={value}
    onChange={e => {
      const input = e.nativeEvent as InputEvent;
      const edit = input.inputType === "insertText" ? smartInput(e.target.value, e.target.selectionStart) : null;
      if (edit) apply(edit); else onValueChange(e.target.value);
    }}
    onKeyDown={e => {
      onKeyDown?.(e);
      if (e.defaultPrevented || e.nativeEvent.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
      const el = e.currentTarget;
      let edit: TextEdit | null = null;
      if (e.key === "Enter" && !e.shiftKey) edit = smartEnter(el.value, el.selectionStart, el.selectionEnd);
      else if (e.key === "Tab" && el.selectionStart === el.selectionEnd) edit = smartIndent(el.value, el.selectionStart, e.shiftKey);
      else if (e.key === "Backspace") edit = smartBackspace(el.value, el.selectionStart, el.selectionEnd);
      if (edit) { e.preventDefault(); apply(edit); }
    }} />;
});

/** Exibe o texto com tópicos e listas alinhados, como no editor. */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  return <div className={`break-words ${className}`}>
    {parseTextBlocks(text).map((block, i) => {
      if (block.kind === "text") return <p key={i} className="min-h-[1lh] whitespace-pre-wrap">{block.text}</p>;
      return <div key={i} className="flex gap-2" style={{ paddingLeft: block.level * 20 }}>
        {block.kind === "bullet"
          ? <span aria-hidden className="flex h-[1lh] w-3 flex-none items-center justify-center"><span className={`h-[5px] w-[5px] rounded-full ${block.level ? "border border-current" : "bg-current"} opacity-70`} /></span>
          : block.kind === "check"
            ? <span role="img" aria-label={block.done ? "Concluído" : "Pendente"} className="flex h-[1lh] w-3.5 flex-none items-center justify-center"><span className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${block.done ? "border-navy-700 bg-navy-700 text-white" : "border-[#c7cfd3] bg-white"}`}>{block.done && <Check size={10} strokeWidth={3} />}</span></span>
            : <span className="min-w-3 flex-none tabular-nums text-muted">{block.label}</span>}
        <span className={`min-w-0 whitespace-pre-wrap ${block.kind === "check" && block.done ? "text-muted line-through" : ""}`}>{block.text}</span>
      </div>;
    })}
  </div>;
}
