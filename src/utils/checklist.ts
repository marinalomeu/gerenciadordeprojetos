/**
 * Checklist na descrição (D-017/D-019): linhas no formato Markdown "- [ ] item"
 * e "- [x] item". O progresso é derivado do texto e não altera o status da tarefa.
 */
const ITEM = /^(\s*)[-*] \[( |x|X)\] (.*)$/;

export interface ChecklistItem { line: number; text: string; done: boolean }

export function parseChecklist(description: string | null | undefined): ChecklistItem[] {
  if (!description) return [];
  return description.split("\n").flatMap((raw, line) => {
    const match = ITEM.exec(raw);
    return match ? [{ line, text: match[3], done: match[2].toLowerCase() === "x" }] : [];
  });
}

export function checklistProgress(description: string | null | undefined): { done: number; total: number; percent: number } {
  const items = parseChecklist(description);
  const done = items.filter(i => i.done).length;
  return { done, total: items.length, percent: items.length ? Math.round((done / items.length) * 100) : 0 };
}

export function toggleChecklistLine(description: string, line: number): string {
  const lines = description.split("\n");
  const match = ITEM.exec(lines[line] ?? "");
  if (!match) return description;
  lines[line] = `${match[1]}- [${match[2] === " " ? "x" : " "}] ${match[3]}`;
  return lines.join("\n");
}

export function appendChecklistItem(description: string | null, text: string): string {
  const base = (description ?? "").replace(/\s+$/, "");
  return `${base}${base ? "\n" : ""}- [ ] ${text.trim()}`;
}

export function removeChecklistLine(description: string, line: number): string {
  return description.split("\n").filter((_, i) => i !== line).join("\n");
}
