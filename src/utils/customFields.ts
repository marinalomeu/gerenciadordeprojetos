import type { CustomFieldType, TaskCustomFieldValue } from "../lib/api/contracts";
import { parseDecimal } from "./planning";

export const FIELD_TYPE_LABEL: Record<CustomFieldType, string> = {
  short_text: "Texto curto", long_text: "Texto longo", number: "Número", date: "Data",
  select: "Seleção", checkbox: "Checkbox", url: "URL", currency: "Moeda"
};
export const FIELD_TYPES = Object.keys(FIELD_TYPE_LABEL) as CustomFieldType[];

export type ApiValue = string | number | boolean | null;
/** Valor em edição: texto para inputs, boolean para checkbox. */
export type DraftValue = string | boolean;

type FieldLike = Pick<TaskCustomFieldValue, "fieldType" | "isRequired" | "options" | "name">;

export function toDraft(field: Pick<TaskCustomFieldValue, "fieldType">, value: ApiValue): DraftValue {
  if (field.fieldType === "checkbox") return value === true;
  if (value === null || value === undefined) return "";
  if (field.fieldType === "currency" && typeof value === "number") return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (field.fieldType === "number" && typeof value === "number") return value.toLocaleString("pt-BR", { maximumFractionDigits: 10, useGrouping: false });
  return String(value);
}

/** Converte o rascunho para o formato aceito pelo PUT /api/tasks/:id/custom-fields. */
export function toApiValue(field: Pick<TaskCustomFieldValue, "fieldType">, draft: DraftValue): ApiValue {
  if (field.fieldType === "checkbox") return draft === true;
  const text = typeof draft === "string" ? draft.trim() : "";
  if (text === "") return null;
  if (field.fieldType === "number" || field.fieldType === "currency") return parseDecimal(text);
  return text;
}

/** Mesmas regras do servidor (tipo, tamanho, opções, HTTP/HTTPS, obrigatoriedade). */
export function validateDraft(field: FieldLike, draft: DraftValue): string | null {
  if (field.fieldType === "checkbox") return null; // checkbox sempre tem valor (marcado ou não)
  const text = typeof draft === "string" ? draft.trim() : "";
  if (text === "") return field.isRequired ? "Campo obrigatório." : null;
  switch (field.fieldType) {
    case "short_text": return text.length > 500 ? "Máximo de 500 caracteres." : null;
    case "long_text": return text.length > 20_000 ? "Texto muito longo." : null;
    case "number": case "currency": return Number.isFinite(parseDecimal(text)) ? null : "Informe um número válido.";
    case "date": return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? null : "Data inválida.";
    case "select": return field.options?.includes(text) ? null : "Escolha uma das opções.";
    case "url": try { const u = new URL(text); return u.protocol === "http:" || u.protocol === "https:" ? null : "Use um endereço http:// ou https://."; } catch { return "URL inválida."; }
  }
}

export function formatFieldValue(field: Pick<TaskCustomFieldValue, "fieldType">, value: ApiValue): string {
  if (value === null || value === "") return "—";
  if (field.fieldType === "checkbox") return value ? "Sim" : "Não";
  if (field.fieldType === "currency" && typeof value === "number") return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  if (field.fieldType === "number" && typeof value === "number") return value.toLocaleString("pt-BR");
  if (field.fieldType === "date" && typeof value === "string") return new Date(`${value}T00:00:00`).toLocaleDateString("pt-BR");
  return String(value);
}
