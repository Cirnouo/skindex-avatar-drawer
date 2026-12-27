import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, it } from "vitest";

it.each([
  ["clean", "export const value = 1;", 0, /errors=0 warnings=0 infos=0/],
  [
    "info",
    'export const greet = (name: string) => "Hello " + name;',
    1,
    /fixture\.ts:1:\d+.*useTemplate/,
  ],
  [
    "warning",
    "export const read = (node: HTMLElement) => node.innerText;",
    1,
    /fixture\.ts:1:\d+.*useDomNodeTextContent/,
  ],
  ["error", "export const value=1;", 1, /fixture\.ts.*format/],
  ["filtered", "export const value = 1;", 1, /does not accept arguments/],
] as const)(
  "runs the real lint task on %s input",
  (scenario, source, status, expected) => {
    const cwd = mkdtempSync(join(tmpdir(), "lint fixture "));
    try {
      execFileSync("git", ["init", "--quiet"], { cwd });
      for (const name of [
        "mise.toml",
        "biome.json",
        "package.json",
        ".gitignore",
      ])
        copyFileSync(name, join(cwd, name));
      symlinkSync(
        resolve("node_modules"),
        join(cwd, "node_modules"),
        process.platform === "win32" ? "junction" : "dir",
      );
      mkdirSync(join(cwd, "tooling"));
      const cli = pathToFileURL(resolve("tooling/lint-cli.ts")).href;
      writeFileSync(
        join(cwd, "tooling/lint-cli.ts"),
        `import ${JSON.stringify(cli)};\n`,
      );
      writeFileSync(join(cwd, "fixture.ts"), `${source}\n`);
      const args = ["run", "lint"];
      if (scenario === "filtered") args.push("--diagnostic-level=error");
      const result = spawnSync("mise", args, {
        cwd,
        encoding: "utf8",
        env: {
          ...process.env,
          MISE_TRUSTED_CONFIG_PATHS: cwd,
          PNPM_CONFIG_OFFLINE: "true",
        },
      });
      const output = `${result.stdout}${result.stderr}`;
      expect(output).toMatch(expected);
      if (scenario === "info")
        expect(output).toContain("errors=0 warnings=0 infos=1");
      if (scenario === "warning")
        expect(output).toContain("errors=0 warnings=1 infos=0");
      expect(result.status, output).toBe(status);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  },
  30_000,
);
