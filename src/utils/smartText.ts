/**
 * Escrita no estilo Notion para campos de texto longo (descrições, comentários).
 * O texto continua sendo texto puro: os atalhos só trocam caracteres enquanto a pessoa digita.
 *  - "- " ou "* " no início da linha vira "• " (tópico);
 *  - "1. " inicia lista numerada; Enter continua a lista; Enter num item vazio encerra a lista;
 *  - "[] " ou "• [ ] " no início da linha vira item de checklist "- [ ] ";
 *  - "->" vira "→", "<-" vira "←", "=>" vira "⇒", "<->" vira "↔";
 *  - Tab / Shift+Tab num item de lista aumenta ou diminui o recuo;
 *  - Backspace logo depois do marcador remove o marcador.
 */
export interface TextEdit { value: string; caret: number }

const INDENT = "  ";
// Marcador de lista no início da linha: recuo, marcador, espaço.
const LIST = /^(\s*)(• |- \[(?: |x|X)\] |\* \[(?: |x|X)\] |\d+\. )/;

function lineBounds(value: string, caret: number) {
  const start = value.lastIndexOf("\n", caret - 1) + 1;
  const endIndex = value.indexOf("\n", caret);
  return { start, end: endIndex === -1 ? value.length : endIndex };
}

function replace(value: string, from: number, to: number, text: string): string {
  return value.slice(0, from) + text + value.slice(to);
}

/** Depois de digitar um caractere (caret já depois dele). Retorna null se nada muda. */
export function smartInput(value: string, caret: number): TextEdit | null {
  const { start } = lineBounds(value, caret);
  const before = value.slice(start, caret);

  let m = /^(\s*)(?:• )?[-*] $/.exec(before);
  if (m) {
    const text = `${m[1]}• `;
    return { value: replace(value, start, caret, text), caret: start + text.length };
  }
  m = /^(\s*)(?:• )?\[( |x|X)?\] $/.exec(before);
  if (m) {
    const text = `${m[1]}- [${m[2] && m[2] !== " " ? "x" : " "}] `;
    return { value: replace(value, start, caret, text), caret: start + text.length };
  }

  const arrows: Array<[string, string]> = [["←>", "↔"], ["->", "→"], ["<-", "←"], ["=>", "⇒"]];
  for (const [typed, symbol] of arrows) {
    if (before.endsWith(typed)) {
      const from = caret - typed.length;
      return { value: replace(value, from, caret, symbol), caret: from + symbol.length };
    }
  }
  return null;
}

/** Enter. Continua ou encerra a lista; null mantém o comportamento normal. */
export function smartEnter(value: string, selStart: number, selEnd: number): TextEdit | null {
  if (selStart !== selEnd) return null;
  const { start, end } = lineBounds(value, selStart);
  const line = value.slice(start, end);
  const m = LIST.exec(line);
  if (!m || selStart < start + m[0].length) return null;

  const indent = m[1];
  const marker = m[2];
  if (line.slice(m[0].length).trim() === "") {
    // Item vazio: sai da lista (ou sobe um nível, se estiver recuado).
    const text = indent ? indent.slice(INDENT.length) + marker : "";
    return { value: replace(value, start, end, text), caret: start + text.length };
  }
  let next = marker;
  if (/^\d+\. $/.test(marker)) next = `${Number.parseInt(marker, 10) + 1}. `;
  else if (marker.includes("[")) next = "- [ ] ";
  const text = `\n${indent}${next}`;
  return { value: replace(value, selStart, selStart, text), caret: selStart + text.length };
}

/** Tab / Shift+Tab num item de lista. */
export function smartIndent(value: string, caret: number, outdent: boolean): TextEdit | null {
  const { start } = lineBounds(value, caret);
  const line = value.slice(start);
  if (!LIST.test(line)) return null;
  if (!outdent) return { value: replace(value, start, start, INDENT), caret: caret + INDENT.length };
  const remove = line.startsWith(INDENT) ? INDENT.length : line.startsWith(" ") ? 1 : 0;
  if (!remove) return { value, caret };
  return { value: replace(value, start, start + remove, ""), caret: Math.max(start, caret - remove) };
}

/** Backspace logo depois do marcador: remove só o marcador. */
export function smartBackspace(value: string, selStart: number, selEnd: number): TextEdit | null {
  if (selStart !== selEnd) return null;
  const { start } = lineBounds(value, selStart);
  const m = LIST.exec(value.slice(start));
  if (!m || selStart !== start + m[0].length) return null;
  const keep = m[1];
  return { value: replace(value, start, selStart, keep), caret: start + keep.length };
}

export type TextBlock =
  | { kind: "text"; text: string }
  | { kind: "bullet"; level: number; text: string }
  | { kind: "number"; level: number; label: string; text: string }
  | { kind: "check"; level: number; done: boolean; text: string };

/** Separa o texto em linhas para exibição; "- item" antigo também aparece como tópico. */
export function parseTextBlocks(value: string): TextBlock[] {
  return value.split("\n").map(line => {
    const bullet = /^(\s*)(?:•|[-*])\s+(?!\[(?: |x|X)\] )(.*)$/.exec(line);
    if (bullet) return { kind: "bullet", level: Math.floor(bullet[1].length / 2), text: bullet[2] };
    const check = /^(\s*)[-*•]\s+\[( |x|X)\]\s+(.*)$/.exec(line);
    if (check) return { kind: "check", level: Math.floor(check[1].length / 2), done: check[2] !== " ", text: check[3] };
    const numbered = /^(\s*)(\d+\.)\s+(.*)$/.exec(line);
    if (numbered) return { kind: "number", level: Math.floor(numbered[1].length / 2), label: numbered[2], text: numbered[3] };
    return { kind: "text", text: line };
  });
}

/** Primeira linha com conteúdo, sem marcador de lista (para cabeçalhos e cards). */
export function firstLine(value: string | null | undefined): string {
  const line = (value ?? "").split("\n").find(l => l.trim()) ?? "";
  return line.replace(/^\s*(?:•|[-*](?: \[(?: |x|X)\])?|\d+\.)\s+/, "").trim();
}
