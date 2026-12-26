import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { APP_VERSION, BROWSER_TARGETS } from "../src/shared/constants.ts";
import { packageAssets } from "./release-bundle.ts";

const bytes = Buffer.from("fixture bytes");
const sha256 = createHash("sha256").update(bytes).digest("hex");
const files = BROWSER_TARGETS.map((browser) => ({ browser, bytes, sha256 }));
it("lists exact immutable ZIP bytes by final name, with LF and a final newline", () => {
  const assets = packageAssets(files);
  const names = ["chromium", "firefox"].map(
    (browser) => `skindex-avatar-drawer-v${APP_VERSION}-${browser}.zip`,
  );
  expect(assets.map((a) => a.name)).toEqual([...names, "SHA256SUMS.txt"]);
  expect(assets[0]?.bytes).toBe(bytes);
  expect(assets[2]?.bytes.toString()).toBe(
    names.map((name) => `${sha256}  ${name}\n`).join(""),
  );
});
it("blocks two individually valid but different Chromium packages", () => {
  const changed = Buffer.from("changed bytes");
  const altered = {
    bytes: changed,
    sha256: createHash("sha256").update(changed).digest("hex"),
  };
  expect(() =>
    packageAssets(
      files.map((p) => (p.browser === "edge" ? { ...p, ...altered } : p)),
    ),
  ).toThrow(/Chrome and Edge/);
  const shuffled = files
    .map((p) => (p.browser === "firefox" ? { ...p, ...altered } : p))
    .reverse();
  const [chromium, firefox, sums] = packageAssets(shuffled);
  expect(chromium?.bytes).toBe(bytes);
  expect(firefox?.bytes).toBe(changed);
  expect(sums?.bytes.toString()).toBe(
    `${sha256}  ${chromium?.name}\n${altered.sha256}  ${firefox?.name}\n`,
  );
});
it("rejects missing, repeated, corrupt or empty packages", () => {
  for (const invalid of [
    files.slice(1),
    files.concat(files),
    files.map((p) => ({ ...p, browser: "chrome" as const })),
    files.map((p) => ({ ...p, bytes: Buffer.alloc(0) })),
    files.map((p) => ({ ...p, sha256: "0".repeat(64) })),
  ])
    expect(() => packageAssets(invalid)).toThrow();
});
