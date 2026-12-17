import { describe, expect, it } from "vitest";
import { toApiValue, toDraft, validateDraft } from "./customFields";
import { describeRule, nextOccurrence, previewOccurrences } from "./recurrence";

describe("campos personalizados", () => {
  const f = (fieldType: any, extra: any = {}) => ({ fieldType, isRequired: false, options: null, name: "Campo", ...extra });
  it("valida conforme o tipo e a obrigatoriedade", () => {
    expect(validateDraft(f("short_text", { isRequired: true }), " ")).toBe("Campo obrigatório.");
    expect(validateDraft(f("number"), "12,5")).toBeNull();
    expect(validateDraft(f("number"), "abc")).not.toBeNull();
    expect(validateDraft(f("url"), "ftp://x.com")).not.toBeNull();
    expect(validateDraft(f("url"), "https://x.com")).toBeNull();
    expect(validateDraft(f("select", { options: ["A", "B"] }), "C")).not.toBeNull();
    expect(validateDraft(f("checkbox", { isRequired: true }), false)).toBeNull();
  });
  it("converte entre rascunho e valor da API", () => {
    expect(toApiValue(f("currency"), "1.200,50")).toBe(1200.5);
    expect(toApiValue(f("short_text"), "  ")).toBeNull();
    expect(toApiValue(f("checkbox"), true)).toBe(true);
    expect(toDraft(f("currency"), 1200.5)).toBe("1.200,50");
    expect(toDraft(f("checkbox"), null)).toBe(false);
  });
});

describe("recorrência", () => {
  it("calcula as próximas datas como o servidor", () => {
    expect(nextOccurrence("2026-12-17", "daily", 2)).toBe("2026-12-19");
    expect(nextOccurrence("2026-01-31", "monthly", 1)).toBe("2026-02-28");
    // quinta 17/12 -> próximas segunda e quinta
    expect(previewOccurrences("2026-12-17", "weekly", 1, [1, 4], null, 3)).toEqual(["2026-12-17", "2026-12-21", "2026-12-24"]);
    expect(previewOccurrences("2026-12-17", "weekly", 2, null, "2027-01-10", 5)).toEqual(["2026-12-17", "2026-12-31"]);
  });
  it("descreve a regra em português", () => {
    expect(describeRule("weekly", 1, [4, 1], null)).toBe("Toda semana (segunda, quinta)");
    expect(describeRule("monthly", 2, null, "2027-06-30")).toMatch(/^A cada 2 meses, até/);
  });
});
