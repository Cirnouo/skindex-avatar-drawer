import { describe, expect, expectTypeOf, it } from "vitest";
import type { browser } from "wxt/browser";
import { createPreferenceStore, type SyncStorage } from "./store.ts";

// The fake models key filtering, persisted values, rejection, and asynchronous writes.
function memoryStorage(initial: Record<string, unknown> = {}) {
  const data = { ...initial };
  const reads: string[][] = [];
  const writes: Record<string, unknown>[] = [];
  const storage: SyncStorage = {
    async get(keys) {
      reads.push(keys);
      return Object.fromEntries(keys.map((key) => [key, data[key]]));
    },
    async set(values) {
      writes.push({ ...values });
      Object.assign(data, values);
    },
  };
  return { data, reads, writes, storage };
}

describe("preference sync storage", () => {
  it.each([undefined, "auto", "unexpected"])(
    "remembers the initial system theme for stored value %j without rewriting language",
    async (theme) => {
      const fake = memoryStorage({ language: "ja", theme });
      const first = createPreferenceStore(fake.storage);
      await first.load(() => ({ matches: true }));
      expect(first.getSnapshot()).toEqual({ language: "ja", theme: "dark" });
      expect(fake.writes).toEqual([{ theme: "dark" }]);
      const reopened = createPreferenceStore(fake.storage);
      await reopened.load(() => ({ matches: false }));
      expect(reopened.getSnapshot().theme).toBe("dark");
      expect(fake.writes).toHaveLength(1);
    },
  );
  it("keeps the system value for the session if the first write fails", async () => {
    const fake = memoryStorage({ language: "ko" });
    fake.storage.set = async () => {
      throw new Error("quota");
    };
    const store = createPreferenceStore(fake.storage);
    expect(await store.load(() => ({ matches: true }))).toEqual({
      warning: "storage-write-failed",
    });
    expect(store.getSnapshot()).toEqual({ language: "ko", theme: "dark" });
  });
  it("accepts the actual browser sync-storage interface", () => {
    expectTypeOf<typeof browser.storage.sync>().toExtend<SyncStorage>();
  });
  it.each(["auto", "en", "zh-CN", "zh-TW", "ja", "ko", "ru"] as const)(
    "loads language %s",
    async (language) => {
      const fake = memoryStorage({ language, theme: "dark", secret: "ignore" });
      const store = createPreferenceStore(fake.storage);
      expect(await store.load()).toEqual({ warning: null });
      expect(store.getSnapshot()).toEqual({ language, theme: "dark" });
      expect(fake.reads).toEqual([["language", "theme"]]);
      expect(fake.writes).toEqual([]);
    },
  );
  it.each(["light", "dark"] as const)("loads theme %s", async (theme) => {
    const store = createPreferenceStore(
      memoryStorage({ language: "zh-CN", theme }).storage,
    );
    await store.load();
    expect(store.getSnapshot()).toEqual({ language: "zh-CN", theme });
  });
  it.each(
    [undefined, null, "", "EN", "zh", "system", 1, false, {}, []].map(
      (value) => [value],
    ),
  )("sanitizes invalid or missing choices: %j", async (invalid) => {
    const store = createPreferenceStore(
      memoryStorage({ language: invalid, theme: invalid }).storage,
    );
    await store.load();
    expect(store.getSnapshot()).toEqual({ language: "auto", theme: "light" });
  });
  it("preserves unread preferences after a storage read failure", async () => {
    const fake = memoryStorage({ language: "ja", theme: "dark" });
    fake.storage.get = async () => {
      throw new Error("unavailable");
    };
    const first = createPreferenceStore(fake.storage);
    await first.load();
    await first.setLanguage("ko");
    expect(fake.data).toEqual({ language: "ko", theme: "dark" });
    const reopened = createPreferenceStore(fake.storage);
    await reopened.load();
    await reopened.setTheme("light");
    expect(fake.data).toEqual({ language: "ko", theme: "light" });
  });
  it("uses safe defaults and a structured warning when reads fail", async () => {
    const fake = memoryStorage();
    fake.storage.get = async () => {
      throw new Error("private storage detail");
    };
    const store = createPreferenceStore(fake.storage);
    expect(await store.load()).toEqual({ warning: "storage-read-failed" });
    expect(store.getSnapshot()).toEqual({ language: "auto", theme: "light" });
  });
  it.each(["auto", "en", "zh-CN", "zh-TW", "ja", "ko", "ru"] as const)(
    "persists exact language %s",
    async (language) => {
      const fake = memoryStorage();
      const store = createPreferenceStore(fake.storage);
      expect(await store.setLanguage(language)).toEqual({ warning: null });
      expect(fake.data).toEqual({ language, theme: "light" });
    },
  );
  it.each(["light", "dark"] as const)(
    "persists exact theme %s",
    async (theme) => {
      const fake = memoryStorage();
      const store = createPreferenceStore(fake.storage);
      expect(await store.setTheme(theme)).toEqual({ warning: null });
      expect(fake.data).toEqual({ language: "auto", theme });
    },
  );
  it("notifies immediately, preserves failed choices, and unsubscribes", async () => {
    const fake = memoryStorage();
    fake.storage.set = async () => {
      throw new Error("private quota detail");
    };
    const store = createPreferenceStore(fake.storage);
    const seen: unknown[] = [];
    const unsubscribe = store.subscribe((value) => seen.push(value));
    const result = store.setLanguage("zh-CN");
    expect(store.getSnapshot()).toEqual({ language: "zh-CN", theme: "light" });
    expect(seen).toEqual([{ language: "zh-CN", theme: "light" }]);
    expect(await result).toEqual({ warning: "storage-write-failed" });
    unsubscribe();
    expect(await store.setTheme("dark")).toEqual({
      warning: "storage-write-failed",
    });
    expect(store.getSnapshot()).toEqual({ language: "zh-CN", theme: "dark" });
    expect(seen).toHaveLength(1);
  });
  it("orders pending saves and recovers after a rejected write", async () => {
    const fake = memoryStorage();
    let release: () => void = () => {};
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    let attempts = 0;
    fake.storage.set = async (values) => {
      attempts++;
      if (attempts === 1) {
        await blocked;
        throw new Error("quota");
      }
      Object.assign(fake.data, values);
    };
    const store = createPreferenceStore(fake.storage);
    const first = store.setLanguage("zh-CN");
    const second = store.setTheme("dark");
    const third = store.setLanguage("en");
    await Promise.resolve();
    expect(attempts).toBe(1);
    expect(store.getSnapshot()).toEqual({ language: "en", theme: "dark" });
    release();
    expect(await first).toEqual({ warning: "storage-write-failed" });
    expect(await second).toEqual({ warning: null });
    expect(await third).toEqual({ warning: null });
    expect(fake.data).toEqual({ language: "en", theme: "dark" });
  });
  it("does not let an in-flight initial read overwrite a session choice", async () => {
    const fake = memoryStorage();
    let resolveRead: (value: Record<string, unknown>) => void = () => {};
    fake.storage.get = () =>
      new Promise((resolve) => {
        resolveRead = resolve;
      });
    const store = createPreferenceStore(fake.storage);
    const loading = store.load();
    await store.setLanguage("zh-CN");
    resolveRead({ language: "en", theme: "dark" });
    await loading;
    expect(store.getSnapshot().language).toBe("zh-CN");
  });
  it.each(["older first", "newer first"])(
    "ignores superseded loads when reads resolve %s",
    async (order) => {
      const fake = memoryStorage();
      const olderRead = Promise.withResolvers<Record<string, unknown>>();
      const newerRead = Promise.withResolvers<Record<string, unknown>>();
      let reads = 0;
      fake.storage.get = () =>
        ++reads === 1 ? olderRead.promise : newerRead.promise;
      const store = createPreferenceStore(fake.storage);
      const seen: unknown[] = [];
      store.subscribe((value) => seen.push(value));
      const older = store.load();
      const newer = store.load();
      if (order === "older first") {
        olderRead.resolve({ language: "en", theme: "light" });
        expect(await older).toEqual({ warning: null });
        expect(store.getSnapshot()).toEqual({
          language: "auto",
          theme: "light",
        });
        expect(seen).toEqual([]);
      }
      newerRead.resolve({ language: "zh-CN", theme: "dark" });
      expect(await newer).toEqual({ warning: null });
      olderRead.resolve({ language: "en", theme: "light" });
      expect(await older).toEqual({ warning: null });
      expect(store.getSnapshot()).toEqual({ language: "zh-CN", theme: "dark" });
      expect(seen).toEqual([{ language: "zh-CN", theme: "dark" }]);
      expect(fake.writes).toEqual([]);
    },
  );
  it("does not revive a superseded load when the newer read fails", async () => {
    const fake = memoryStorage();
    const olderRead = Promise.withResolvers<Record<string, unknown>>();
    const newerRead = Promise.withResolvers<Record<string, unknown>>();
    let reads = 0;
    fake.storage.get = () =>
      ++reads === 1 ? olderRead.promise : newerRead.promise;
    const store = createPreferenceStore(fake.storage);
    const seen: unknown[] = [];
    store.subscribe((value) => seen.push(value));
    const older = store.load();
    const newer = store.load();
    newerRead.reject(new Error("private storage details"));
    expect(await newer).toEqual({ warning: "storage-read-failed" });
    olderRead.resolve({ language: "en", theme: "light" });
    expect(await older).toEqual({ warning: null });
    expect(store.getSnapshot()).toEqual({ language: "auto", theme: "light" });
    expect(seen).toEqual([]);
  });
  it("reports a stale read's own failure without changing newer settings or notifying", async () => {
    const fake = memoryStorage();
    const olderRead = Promise.withResolvers<Record<string, unknown>>();
    const newerRead = Promise.withResolvers<Record<string, unknown>>();
    let reads = 0;
    fake.storage.get = () =>
      ++reads === 1 ? olderRead.promise : newerRead.promise;
    const store = createPreferenceStore(fake.storage);
    const seen: unknown[] = [];
    store.subscribe((value) => seen.push(value));
    const older = store.load();
    const newer = store.load();
    newerRead.resolve({ language: "zh-CN", theme: "dark" });
    expect(await newer).toEqual({ warning: null });
    olderRead.reject(new Error("private storage details"));
    expect(await older).toEqual({ warning: "storage-read-failed" });
    expect(store.getSnapshot()).toEqual({ language: "zh-CN", theme: "dark" });
    expect(seen).toEqual([{ language: "zh-CN", theme: "dark" }]);
  });
  it("notifies subscribers after loading valid settings and protects snapshots", async () => {
    const store = createPreferenceStore(
      memoryStorage({ language: "en", theme: "dark" }).storage,
    );
    const seen: unknown[] = [];
    store.subscribe((value) => seen.push(value));
    await store.load();
    expect(seen).toEqual([{ language: "en", theme: "dark" }]);
    expect(Object.isFrozen(store.getSnapshot())).toBe(true);
  });
});
