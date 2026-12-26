import { describe, expect, expectTypeOf, it, vi } from "vitest";
import type { browser } from "wxt/browser";
import { PAGE_CONTRACT } from "../shared/constants.ts";
import { createEditorAdapter, type EditorBrowser } from "./adapter.ts";
import { drawInPage } from "./transaction.ts";

function setup() {
  const query = vi.fn<EditorBrowser["tabs"]["query"]>().mockResolvedValue([
    {
      id: 42,
      url: "https://www.minecraftskins.com/avatar-maker/",
    },
  ]);
  const executeScript = vi
    .fn<EditorBrowser["scripting"]["executeScript"]>()
    .mockResolvedValue([{ frameId: 0, result: { status: "applied" } }]);
  const adapter = createEditorAdapter({
    tabs: { query },
    scripting: { executeScript },
  });
  const matrix = Array.from({ length: 8 }, () => Array(8).fill("#12345680"));
  return { query, executeScript, adapter, matrix };
}

describe("WXT editor adapter", () => {
  it("accepts the actual WXT browser interface", () => {
    expectTypeOf<typeof browser>().toExtend<EditorBrowser>();
  });
  it("requeries the active current-window tab immediately before MAIN-world injection", async () => {
    const f = setup();
    expect(await f.adapter.checkTarget()).toEqual({ ok: true, value: true });
    f.query.mockResolvedValue([
      {
        id: 43,
        url: "https://www.minecraftskins.com/avatar-maker/?new=1",
      },
    ]);
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: true,
      value: { status: "applied" },
    });
    expect(f.query).toHaveBeenCalledTimes(2);
    expect(f.query).toHaveBeenLastCalledWith({
      active: true,
      currentWindow: true,
    });
    const injection = f.executeScript.mock.calls[0]?.[0];
    expect(injection).toEqual({
      target: { tabId: 43 },
      world: "MAIN",
      func: drawInPage,
      args: [
        {
          pixels: Array.from({ length: 64 }, () => [18, 52, 86, 128]),
          contract: PAGE_CONTRACT,
        },
      ],
    });
    expect(JSON.parse(JSON.stringify(injection?.args))).toEqual(
      injection?.args,
    );
  });
  it("snapshots just the localized reminder for the same Draw injection", async () => {
    const f = setup();
    const reminder = {
      language: "zh-CN" as const,
      save: "点击 Save 保存头像",
      canvas: "已绘制，请在网页上手动保存",
    };
    const pending = f.adapter.draw(f.matrix, reminder);
    reminder.save = "changed";
    await pending;
    expect(f.executeScript).toHaveBeenCalledOnce();
    expect(f.executeScript.mock.calls[0]?.[0].args[0].reminder).toEqual({
      language: "zh-CN",
      save: "点击 Save 保存头像",
      canvas: reminder.canvas,
    });
  });
  it("reflects unsupported initial tabs without scripting", async () => {
    const f = setup();
    f.query.mockResolvedValue([{ id: 42, url: "https://example.com/" }]);
    expect(await f.adapter.checkTarget()).toEqual({ ok: true, value: false });
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: true,
      value: { status: "unsupported-page" },
    });
    expect(f.executeScript).not.toHaveBeenCalled();
  });
  it.each(
    [
      [],
      [{ url: "https://www.minecraftskins.com/avatar-maker/" }],
      [{ id: -1 }],
      [{ id: 1 }, { id: 2 }],
    ].map((tabs) => ({ tabs })),
  )("maps missing or ambiguous tabs without injection", async ({ tabs }) => {
    const f = setup();
    f.query.mockResolvedValue(tabs);
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: false,
      error: "tab-unavailable",
    });
    expect(f.executeScript).not.toHaveBeenCalled();
  });
  it("maps a rejected active tab lookup", async () => {
    const f = setup();
    f.query.mockRejectedValue(Error("sensitive tab details"));
    expect(await f.adapter.checkTarget()).toEqual({
      ok: false,
      error: "tab-unavailable",
    });
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: false,
      error: "tab-unavailable",
    });
  });
  it("handles a disappeared or navigated tab since availability was checked", async () => {
    const f = setup();
    await f.adapter.checkTarget();
    f.query.mockResolvedValue([]);
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: false,
      error: "tab-unavailable",
    });
    f.query.mockResolvedValue([{ id: 42, url: "https://example.com/" }]);
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: true,
      value: { status: "unsupported-page" },
    });
    expect(f.executeScript).not.toHaveBeenCalled();
  });
  it.each([
    "applied",
    "unsupported-page",
    "contract-mismatch",
    "draw-failed-rolled-back",
    "rollback-failed",
  ])("preserves the transaction result %s", async (status) => {
    const f = setup();
    f.executeScript.mockResolvedValue([{ frameId: 0, result: { status } }]);
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: true,
      value: { status },
    });
  });
  it.each(
    [
      [],
      [{ frameId: 0 }],
      [{ frameId: 0, result: null }],
      [{ frameId: 0, result: { status: "unknown" } }],
      [{ frameId: 2, result: { status: "applied" } }],
      [
        { frameId: 0, result: { status: "applied" } },
        { frameId: 1, result: { status: "applied" } },
      ],
    ].map((results) => ({ results })),
  )(
    "maps absent, ambiguous, or invalid scripting results safely",
    async ({ results }) => {
      const f = setup();
      f.executeScript.mockResolvedValue(results);
      expect(await f.adapter.draw(f.matrix)).toEqual({
        ok: false,
        error: "script-failed",
      });
    },
  );
  it("maps script rejection without exposing exception details", async () => {
    const f = setup();
    f.executeScript.mockRejectedValue(Error("sensitive page details"));
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: false,
      error: "script-failed",
    });
  });
  it("validates matrix input before querying or scripting", async () => {
    const f = setup();
    expect(await f.adapter.draw([])).toEqual({
      ok: false,
      error: "invalid-matrix",
    });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.executeScript).not.toHaveBeenCalled();
  });
  it("rejects overlapping Draw calls with distinct matrices and snapshots the first input", async () => {
    const f = setup();
    const deferred =
      Promise.withResolvers<
        Awaited<ReturnType<EditorBrowser["scripting"]["executeScript"]>>
      >();
    f.executeScript.mockImplementationOnce(() => deferred.promise);
    const first = f.adapter.draw(f.matrix);
    (f.matrix[0] as string[])[0] = "#FFFFFFFF";
    const second = f.adapter.draw(f.matrix);
    expect(
      await Promise.race([second, Promise.resolve("still-running")]),
    ).toEqual({ ok: false, error: "script-failed" });
    await vi.waitFor(() => expect(f.executeScript).toHaveBeenCalledTimes(1));
    expect(f.query).toHaveBeenCalledTimes(1);
    deferred.resolve([{ frameId: 0, result: { status: "applied" } }]);
    expect(await first).toEqual({ ok: true, value: { status: "applied" } });
    expect(await second).toEqual({ ok: false, error: "script-failed" });
    expect(f.query).toHaveBeenCalledTimes(1);
    expect(f.executeScript).toHaveBeenCalledTimes(1);
    expect(f.executeScript.mock.calls[0]?.[0].args).toEqual([
      {
        pixels: Array.from({ length: 64 }, () => [18, 52, 86, 128]),
        contract: PAGE_CONTRACT,
      },
    ]);
    await f.adapter.draw(f.matrix);
    expect(f.query).toHaveBeenCalledTimes(2);
    expect(f.executeScript.mock.calls[1]?.[0].args[0].pixels[0]).toEqual([
      255, 255, 255, 255,
    ]);
  });
  it("permits a new Draw after a previous scripting failure", async () => {
    const f = setup();
    f.executeScript.mockRejectedValueOnce(Error("tab disappeared"));
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: false,
      error: "script-failed",
    });
    expect(await f.adapter.draw(f.matrix)).toEqual({
      ok: true,
      value: { status: "applied" },
    });
    expect(f.query).toHaveBeenCalledTimes(2);
  });
});
