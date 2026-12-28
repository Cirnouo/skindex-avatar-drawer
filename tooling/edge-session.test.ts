import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import {
  backgroundOptions,
  checkHost,
  localProfile,
  loginOptions,
  readSettings,
  validateEntry,
  withProfileLock,
} from "./edge-session.ts";

const product = "bf4b3b91-e17b-4a09-9c37-39d6ea54b108";
const url =
  "https://partner.microsoft.com/dashboard/microsoftedge/" +
  product +
  "/overview";
it("recognizes only the verified localized product dashboard, never submission pages", () => {
  const dashboard = url
    .replace("/dashboard/", "/zh-cn/dashboard/")
    .replace("/overview", "/packages/dashboard");
  expect(validateEntry(dashboard, product)).toBe(dashboard);
  for (const bad of [
    dashboard.replace("zh-cn", "en-us/x"),
    dashboard.replace(product, `${product}a`),
    url.replace("overview", "submission"),
    `${dashboard}?token=test`,
    url.replace("overview", "login"),
  ])
    expect(() => validateEntry(bad, product)).toThrow();
});
it("only allows a real product dashboard and omits query and fragment tokens", () => {
  expect(validateEntry(url, product)).toBe(url);
  for (const bad of [
    url.replace("https:", "http:"),
    `${url}?auth=secret`,
    `${url}#secret`,
    url.replace(product, "other"),
    url.replace(".com/", ".com.evil/"),
    url.replace("partner.", "user@partner."),
    url.replace("dashboard", "signin"),
  ])
    expect(() => validateEntry(bad, product)).toThrow();
});
it("keeps Windows login separate from noninteractive automation", () => {
  expect(() => checkHost("win32", {})).not.toThrow();
  for (const env of [{ CI: "1" }, { GITHUB_ACTIONS: "true" }])
    expect(() => checkHost("win32", env)).toThrow();
  expect(() => checkHost("linux", {})).toThrow();
  expect(loginOptions()).toMatchObject({
    channel: "chrome",
    headless: false,
    chromiumSandbox: true,
    ignoreDefaultArgs: expect.arrayContaining(["--disable-extensions"]),
  });
  expect(backgroundOptions()).toMatchObject({
    channel: "chrome",
    headless: true,
    chromiumSandbox: true,
    acceptDownloads: false,
  });
  expect(JSON.stringify(backgroundOptions())).not.toContain(
    "remote-debugging-port",
  );
});
it("rejects missing settings, linked profiles, concurrent use and releases on error", async () => {
  const base = mkdtempSync(join(tmpdir(), "edge-session-"));
  try {
    const dir = localProfile(base);
    expect(dir).toContain(base);
    expect(() => readSettings(dir)).toThrow("AUTH_REQUIRED");
    await expect(
      withProfileLock(dir, async () => {
        await expect(withProfileLock(dir, async () => 0)).rejects.toThrow();
        throw Error("interrupted");
      }),
    ).rejects.toThrow("interrupted");
    expect(await withProfileLock(dir, async () => 1)).toBe(1);
    rmSync(dir, { recursive: true, force: true });
    const other = join(base, "other");
    mkdirSync(other);
    symlinkSync(other, dir, "junction");
    expect(() => localProfile(base)).toThrow();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

it("will not start a profile in the checkout or reuse files in place of profile directories", () => {
  expect(() => localProfile("relative")).toThrow("AUTH_REQUIRED");
  const base = mkdtempSync(join(tmpdir(), "edge-profile-"));
  try {
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(base);
    try {
      expect(() => localProfile(base)).toThrow("AUTH_REQUIRED");
    } finally {
      cwd.mockRestore();
    }
    const dir = join(base, "SkindexAvatarDrawer-Edge");
    writeFileSync(dir, "not a directory");
    expect(() => localProfile(base)).toThrow("AUTH_REQUIRED");
    rmSync(dir);
    const created = localProfile(base);
    writeFileSync(join(created, "Chrome"), "not a directory");
    expect(() => localProfile(base)).toThrow("AUTH_REQUIRED");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
