import { describe, expect, it } from "vitest";
import { parseChecklist } from "./checklist";
import { firstLine, parseTextBlocks, smartBackspace, smartEnter, smartIndent, smartInput } from "./smartText";

const typed = (value: string) => smartInput(value, value.length);

describe("smartInput", () => {
  it("transforma hífen ou asterisco no início da linha em tópico", () => {
    expect(typed("- ")).toEqual({ value: "• ", caret: 2 });
    expect(typed("abc\n  * ")).toEqual({ value: "abc\n  • ", caret: 8 });
    expect(typed("• - ")?.value).toBe("• ");
  });
  it("não mexe em hífen no meio da frase", () => {
    expect(typed("a - ")).toBeNull();
  });
  it("cria item de checklist que o parser reconhece", () => {
    expect(typed("[] ")?.value).toBe("- [ ] ");
    expect(typed("• [ ] ")?.value).toBe("- [ ] ");
    expect(typed("• [x] ")?.value).toBe("- [x] ");
    expect(parseChecklist(`${typed("[] ")!.value}revisar`)).toHaveLength(1);
  });
  it("troca setas", () => {
    expect(typed("Dúvidas ->")).toEqual({ value: "Dúvidas →", caret: 9 });
    expect(typed("<-")?.value).toBe("←");
    expect(typed("=>")?.value).toBe("⇒");
    expect(typed(typed("a <-")!.value + ">")?.value).toBe("a ↔");
    expect(smartInput("x->y", 3)).toEqual({ value: "x→y", caret: 2 });
  });
});

describe("smartEnter", () => {
  it("continua tópicos, numeração e checklist", () => {
    expect(smartEnter("• um", 4, 4)).toEqual({ value: "• um\n• ", caret: 7 });
    expect(smartEnter("2. dois", 7, 7)?.value).toBe("2. dois\n3. ");
    expect(smartEnter("- [x] feito", 11, 11)?.value).toBe("- [x] feito\n- [ ] ");
    expect(smartEnter("  • sub", 7, 7)?.value).toBe("  • sub\n  • ");
  });
  it("Enter em item vazio encerra a lista ou sobe um nível", () => {
    expect(smartEnter("• um\n• ", 7, 7)).toEqual({ value: "• um\n", caret: 5 });
    expect(smartEnter("• um\n  • ", 9, 9)?.value).toBe("• um\n• ");
  });
  it("fora de lista, Enter é normal", () => {
    expect(smartEnter("texto", 5, 5)).toBeNull();
  });
});

describe("smartIndent e smartBackspace", () => {
  it("recua e desfaz o recuo", () => {
    expect(smartIndent("• um", 4, false)).toEqual({ value: "  • um", caret: 6 });
    expect(smartIndent("  • um", 6, true)).toEqual({ value: "• um", caret: 4 });
    expect(smartIndent("texto", 2, false)).toBeNull();
  });
  it("Backspace depois do marcador remove só o marcador", () => {
    expect(smartBackspace("a\n• ", 4, 4)).toEqual({ value: "a\n", caret: 2 });
    expect(smartBackspace("• abc", 5, 5)).toBeNull();
  });
});

describe("parseTextBlocks", () => {
  it("reconhece tópicos (inclusive o hífen antigo) sem confundir com checklist", () => {
    expect(parseTextBlocks("Intro\n• a\n- b\n  • c\n1. d\n- [ ] e")).toEqual([
      { kind: "text", text: "Intro" },
      { kind: "bullet", level: 0, text: "a" },
      { kind: "bullet", level: 0, text: "b" },
      { kind: "bullet", level: 1, text: "c" },
      { kind: "number", level: 0, label: "1.", text: "d" },
      { kind: "check", level: 0, done: false, text: "e" }
    ]);
  });
});

describe("firstLine", () => {
  it("pega a primeira linha útil sem marcador", () => {
    expect(firstLine("\n• Automação\n• outra")).toBe("Automação");
    expect(firstLine(null)).toBe("");
  });
});
