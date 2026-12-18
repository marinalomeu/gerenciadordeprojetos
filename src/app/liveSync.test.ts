import { describe, expect, it, vi } from "vitest";
import { createLiveSync, LIVE_IDLE_MS } from "./liveSync";

function setup() {
  let revision = "1", time = 0, hidden = false, typing = false;
  const onChange = vi.fn(async () => {});
  const sync = createLiveSync({ getRevision: async () => revision, onChange, now: () => time, isHidden: () => hidden, isTyping: () => typing });
  return { sync, onChange, set: { revision: (v: string) => { revision = v; }, time: (v: number) => { time = v; }, hidden: (v: boolean) => { hidden = v; }, typing: (v: boolean) => { typing = v; } } };
}

describe("atualização automática (D-161)", () => {
  it("só recarrega quando a revisão muda", async () => {
    const { sync, onChange, set } = setup();
    expect(await sync.tick()).toBe("same");
    expect(await sync.tick()).toBe("same");
    set.revision("2");
    expect(await sync.tick()).toBe("changed");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("não consulta com a aba escondida nem com a pessoa parada", async () => {
    const { sync, set } = setup();
    set.hidden(true);
    expect(await sync.tick()).toBe("skipped");
    set.hidden(false); set.time(LIVE_IDLE_MS + 1);
    expect(await sync.tick()).toBe("skipped");
    expect(sync.activity()).toBe(true);
    expect(await sync.tick()).toBe("same");
  });
  it("adia enquanto a pessoa digita", async () => {
    const { sync, onChange, set } = setup();
    await sync.tick();
    set.revision("2"); set.typing(true);
    expect(await sync.tick()).toBe("deferred");
    set.typing(false);
    expect(await sync.tick()).toBe("changed");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
