import { describe, expect, it } from "vitest";
import {
  auditDocumentation,
  auditLocales,
  auditManifest,
  auditSymlink,
  auditVersions,
} from "./audit.ts";

describe("tracked directory documentation", () => {
  it("accepts documented parent and leaf directories and excludes generated paths", () => {
    expect(
      auditDocumentation([
        "README.md",
        "src/README.md",
        "src/shared/README.md",
        "src/shared/types.ts",
        ".github/README.md",
        ".github/workflows/README.md",
        ".github/workflows/ci.yml",
        "node_modules/pkg/index.js",
        ".wxt/generated.ts",
        ".superpowers/sdd/task.md",
      ]),
    ).toEqual([]);
  });
  it("reports both undocumented hidden parents and ordinary leaf directories", () => {
    expect(
      auditDocumentation([
        ".github/workflows/ci.yml",
        "src/README.md",
        "src/shared/types.ts",
      ]),
    ).toEqual([
      "Missing README.md: .github",
      "Missing README.md: .github/workflows",
      "Missing README.md: src/shared",
    ]);
  });
});

describe("real relative CLAUDE symlink", () => {
  it("accepts Git symlink mode and exact target", () =>
    expect(auditSymlink("120000", "AGENTS.md")).toEqual([]));
  it.each([
    ["100644", "AGENTS.md"],
    ["120000", "../AGENTS.md"],
    ["120000", "D:/AGENTS.md"],
  ])("rejects mode %s and target %s", (mode, target) =>
    expect(auditSymlink(mode, target).length).toBeGreaterThan(0),
  );
});

const metadata = {
  extensionName: { message: "Name" },
  extensionDescription: { message: "Description" },
  actionTitle: { message: "Action" },
};
describe("Chrome metadata locales", () => {
  it("accepts complete metadata in both locales", () =>
    expect(auditLocales({ en: metadata, zh_CN: metadata })).toEqual([]));
  it("rejects missing locale", () =>
    expect(auditLocales({ en: metadata }).length).toBeGreaterThan(0));
  it("rejects missing keys", () =>
    expect(
      auditLocales({
        en: metadata,
        zh_CN: { extensionName: { message: "名称" } },
      }).length,
    ).toBeGreaterThan(0));
  it("rejects runtime keys and empty translations", () =>
    expect(
      auditLocales({
        en: { ...metadata, draw: { message: "Draw" } },
        zh_CN: { ...metadata, actionTitle: { message: " " } },
      }).length,
    ).toBeGreaterThan(0));
});

const versions = {
  packageVersion: "0.1.0",
  manifestVersion: "0.1.0",
  node: "24.21.0",
  pnpm: "pnpm@12.4.2",
  mise: '[tools]\nnode = "24.21.0"\npnpm = "12.4.2"\n',
};
describe("version consistency", () => {
  it("accepts matching exact pins", () =>
    expect(auditVersions(versions)).toEqual([]));
  it.each([
    { manifestVersion: "0.2.0" },
    { node: "24" },
    { pnpm: "pnpm@12" },
    { mise: '[tools]\nnode = "24"\npnpm = "12.4.2"' },
  ])("rejects inconsistent pins %j", (change) =>
    expect(auditVersions({ ...versions, ...change }).length).toBeGreaterThan(0),
  );
});

const productionManifest = {
  manifest_version: 3,
  version: "0.1.0",
  minimum_chrome_version: "148",
  name: "__MSG_extensionName__",
  description: "__MSG_extensionDescription__",
  default_locale: "en",
  permissions: ["activeTab", "scripting", "storage"],
  action: { default_title: "__MSG_actionTitle__", default_popup: "popup.html" },
  icons: {
    16: "icons/icon-16.png",
    32: "icons/icon-32.png",
    48: "icons/icon-48.png",
    128: "icons/icon-128.png",
  },
};
describe("production manifest policy", () => {
  it("accepts the minimal localized MV3 popup manifest", () =>
    expect(auditManifest(productionManifest)).toEqual([]));
  it.each([
    { permissions: ["activeTab", "scripting", "storage", "tabs"] },
    { permissions: ["activeTab", "storage"] },
    { permissions: ["activeTab", "scripting", "storage", "storage"] },
    { host_permissions: [] },
    { content_scripts: [] },
    { background: {} },
    { web_accessible_resources: [] },
    { optional_host_permissions: [] },
    { optional_permissions: [] },
    { key: "test-only-key" },
    { manifest_version: 2 },
    { minimum_chrome_version: "147" },
    { version: "0.2.0" },
    { name: "Unlocalized" },
    { default_locale: "zh_CN" },
    { action: { default_popup: "popup.html" } },
    { icons: {} },
  ])("rejects production policy drift %j", (change) =>
    expect(
      auditManifest({ ...productionManifest, ...change }).length,
    ).toBeGreaterThan(0),
  );
});
