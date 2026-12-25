import { describe, expect, it } from "vitest";
import { APP_VERSION } from "../src/shared/constants.ts";
import {
  auditChangelog,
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
  packageVersion: APP_VERSION,
  manifestVersion: APP_VERSION,
  node: "26.15.1",
  pnpm: "pnpm@12.30.1",
  mise: '[tools]\nnode = "26.15.1"\n\n[settings]\nidiomatic_version_file_enable_tools = ["pnpm"]\n',
};
describe("version consistency", () => {
  it("accepts matching exact pins", () =>
    expect(auditVersions(versions)).toEqual([]));
  it.each([
    { manifestVersion: "invalid" },
    { node: "26" },
    { pnpm: "pnpm@12" },
    { pnpm: "yarn@12.30.1" },
    { pnpm: "pnpm@12.30.2" },
    { pnpmOverride: { name: "pnpm", version: "12.30.2" } },
    { mise: versions.mise.replace("26.15.1", "26") },
    { mise: versions.mise.replace('"pnpm"', '"yarn"') },
    { mise: versions.mise.replace("[settings]", "[tasks.dev]") },
    {
      mise: versions.mise.replace("[settings]", 'pnpm = "12.30.1"\n[settings]'),
    },
    {
      mise: versions.mise.replace(
        "[settings]",
        '"pnpm" = "12.30.1"\n[settings]',
      ),
    },
    { mise: versions.mise + '[tools.pnpm]\nversion = "12.30.1"\n' },
    { mise: 'tools.pnpm = "12.30.1"\n' + versions.mise },
    { mise: versions.mise + '[tasks.dev]\ntools = { pnpm = "12.30.1" }\n' },
    { mise: '[tools]\nnode = "26.15.1"\npnpm = "12.30.1"\n' },
  ])("rejects inconsistent pins %j", (change) =>
    expect(auditVersions({ ...versions, ...change }).length).toBeGreaterThan(0),
  );
});

const productionManifest = {
  manifest_version: 3,
  version: APP_VERSION,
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
    { permissions: ["activeTab,scripting,storage"] },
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
    { version: "invalid" },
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

describe("release history", () => {
  const heading = "## [1.2.3] - 2027-03-02";
  it("accepts a new dated release above preserved history", () =>
    expect(
      auditChangelog(
        [
          "## [Unreleased]",
          heading,
          "- Current",
          "## [0.1.0] - 2026-09-15",
          "- Historical",
        ].join("\n"),
        "1.2.3",
      ),
    ).toEqual([]));
  it.each([
    "",
    heading + "\n- Valid\n" + heading + "\n- Duplicate",
    "note " + heading,
    heading.replace("03-02", "02-30") + "\n- Invalid day",
    "## [1.2.4] - 2027-03-04\n" + heading,
  ])("rejects stale or invalid %s", (value) =>
    expect(
      auditChangelog("## [Unreleased]\n" + value, "1.2.3").length,
    ).toBeGreaterThan(0),
  );
});

describe("release notes evidence", () => {
  const title = "## [1.2.3] - 2027-03-02";
  it.each([
    title,
    "~~~md\n" + title + "\n~~~",
    "\x60\x60\x60\n" + title + "\n- fake\n\x60\x60\x60",
  ])("rejects an empty or quoted release %s", (value) => {
    expect(
      auditChangelog("## [Unreleased]\n" + value, "1.2.3").length,
    ).toBeGreaterThan(0);
  });
});
