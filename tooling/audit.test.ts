import { describe, expect, it } from "vitest";
import { APP_VERSION } from "../src/shared/constants.ts";
import {
  auditChangelog,
  auditLocales,
  auditManifest,
  auditVersions,
} from "./audit.ts";

const metadata = {
  extensionName: { message: "Name" },
  extensionDescription: { message: "Description" },
  actionTitle: { message: "Action" },
};
describe("Chrome metadata locales", () => {
  const all = {
    en: metadata,
    zh_CN: metadata,
    zh_TW: metadata,
    ja: metadata,
    ko: metadata,
    ru: metadata,
  };
  it("accepts only the six supported locales", () => {
    expect(auditLocales(all)).toEqual([]);
    expect(auditLocales({ ...all, fr: metadata })).not.toEqual([]);
    expect(auditLocales({ en: metadata, zh_CN: metadata })).not.toEqual([]);
  });
  it("rejects missing locale", () =>
    expect(auditLocales({ en: metadata }).length).toBeGreaterThan(0));
  it("rejects missing keys", () =>
    expect(
      auditLocales({
        ...all,
        zh_CN: { extensionName: { message: "名称" } },
      }).length,
    ).toBeGreaterThan(0));
  it("rejects runtime keys and empty translations", () =>
    expect(
      auditLocales({
        ...all,
        en: { ...metadata, draw: { message: "Draw" } },
        zh_CN: { ...metadata, actionTitle: { message: " " } },
      }).length,
    ).toBeGreaterThan(0));
});

const versions = {
  packageVersion: APP_VERSION,
  manifestVersion: APP_VERSION,
  node: "22.14.0",
  runtimeNode: "22.14.0",
  pnpm: "pnpm@12.30.1",
  mise: `[tools]
node = "{{ read_json(path='package.json')['engines']['node'] }}"

[settings]
idiomatic_version_file_enable_tools = ["pnpm"]
`,
};
describe("version consistency", () => {
  it("accepts matching exact pins", () =>
    expect(auditVersions(versions)).toEqual([]));
  it("accepts a different exact runtime without another mise pin", () => {
    expect(
      auditVersions({ ...versions, node: "24.2.1", runtimeNode: "24.2.1" }),
    ).toEqual([]);
  });
  it.each([
    "26",
    "26.1",
    "v26.1.2",
    "^26.1.2",
    "26.1.2-beta",
    "26.1.2 ",
    "26.01.2",
  ])("rejects a noncanonical Node version %s even when equal", (node) =>
    expect(auditVersions({ ...versions, node, runtimeNode: node })).not.toEqual(
      [],
    ),
  );
  it.each([
    { manifestVersion: "invalid" },
    { node: "26" },
    { pnpm: "pnpm@12" },
    { pnpm: "yarn@12.30.1" },
    { pnpm: "pnpm@12.30.2" },
    { pnpmOverride: { name: "pnpm", version: "12.30.2" } },
    { runtimeNode: "22.14.1" },
    {
      mise: versions.mise.replace(
        "{{ read_json(path='package.json')['engines']['node'] }}",
        versions.node,
      ),
    },
    { mise: versions.mise.replace("['engines']", "['volta']") },
    { mise: versions.mise.replace("[tools]", "[tools]\nnode = '22.14.0'") },
    { mise: versions.mise.replace("[tools]", "[tasks.dev]") },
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
    { mise: `${versions.mise}[tools.pnpm]\nversion = "12.30.1"\n` },
    { mise: `tools.pnpm = "12.30.1"\n${versions.mise}` },
    { mise: `${versions.mise}[tasks.dev]\ntools = { pnpm = "12.30.1" }\n` },
    { mise: '[tools]\nnode = "22.14.0"\npnpm = "12.30.1"\n' },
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
  permissions: ["activeTab", "scripting", "storage", "declarativeContent"],
  background: { service_worker: "background.js" },
  action: {
    default_title: "__MSG_actionTitle__",
    default_popup: "popup.html",
    default_icon: { 16: "icons/inactive-16.png", 32: "icons/inactive-32.png" },
  },
  icons: {
    16: "icons/icon-16.png",
    32: "icons/icon-32.png",
    48: "icons/icon-48.png",
    128: "icons/icon-128.png",
  },
};
describe("production manifest policy", () => {
  it("keeps the Firefox storage identity and data declaration stable", () => {
    const { minimum_chrome_version, ...base } = productionManifest;
    const gecko = {
      id: "skindex-avatar-drawer@cirnouo",
      strict_min_version: "140.0",
      data_collection_permissions: { required: ["none"] },
    };
    const manifest = {
      ...base,
      permissions: ["activeTab", "scripting", "storage"],
      host_permissions: ["https://www.minecraftskins.com/*"],
      background: { scripts: ["background.js"] },
      action: {
        default_title: "__MSG_actionTitle__",
        default_popup: "popup.html",
      },
      browser_specific_settings: { gecko },
    };
    expect(auditManifest(manifest, "firefox")).toEqual([]);
    for (const change of [
      { host_permissions: [] },
      { host_permissions: ["https://*.minecraftskins.com/*"] },
      { host_permissions: ["https://www.minecraftskins.com/*", "<all_urls>"] },
      { optional_host_permissions: ["https://www.minecraftskins.com/*"] },
      { permissions: productionManifest.permissions },
      { background: { scripts: ["background.js", "extra.js"] } },
      { action: productionManifest.action },
    ])
      expect(auditManifest({ ...manifest, ...change }, "firefox")).not.toEqual(
        [],
      );
    expect(
      auditManifest({ ...manifest, minimum_chrome_version }, "firefox"),
    ).not.toEqual([]);
    expect(auditManifest(manifest, "edge")).not.toEqual([]);
    for (const change of [
      { id: "another@example.org" },
      { strict_min_version: "128.0" },
      { data_collection_permissions: undefined },
      { data_collection_permissions: { required: ["searchTerms"] } },
      { update_url: "https://example.test/" },
    ]) {
      expect(
        auditManifest(
          {
            ...manifest,
            browser_specific_settings: { gecko: { ...gecko, ...change } },
          },
          "firefox",
        ),
      ).not.toEqual([]);
    }
  });
  it("accepts the minimal localized MV3 popup manifest", () =>
    expect(auditManifest(productionManifest, "chrome")).toEqual([]));
  it.each([
    { permissions: ["activeTab", "scripting", "storage"] },
    { permissions: [...productionManifest.permissions, "tabs"] },
    { background: { service_worker: "other.js" } },
    { background: { service_worker: "background.js", scripts: ["other.js"] } },
    { action: { ...productionManifest.action, default_state: "disabled" } },
    { action: { ...productionManifest.action, default_icon: {} } },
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
      auditManifest({ ...productionManifest, ...change }, "chrome").length,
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
    `${heading}\n- Valid\n${heading}\n- Duplicate`,
    `note ${heading}`,
    `${heading.replace("03-02", "02-30")}\n- Invalid day`,
    `## [1.2.4] - 2027-03-04\n${heading}`,
  ])("rejects stale or invalid %s", (value) =>
    expect(
      auditChangelog(`## [Unreleased]\n${value}`, "1.2.3").length,
    ).toBeGreaterThan(0),
  );
});

describe("release notes evidence", () => {
  const title = "## [1.2.3] - 2027-03-02";
  it.each([
    title,
    `~~~md\n${title}\n~~~`,
    ["```", title, "- fake", "```"].join("\n"),
  ])("rejects an empty or quoted release %s", (value) => {
    expect(
      auditChangelog(`## [Unreleased]\n${value}`, "1.2.3").length,
    ).toBeGreaterThan(0);
  });
});
