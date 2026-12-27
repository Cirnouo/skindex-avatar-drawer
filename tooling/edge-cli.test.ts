import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The Actions jobs check out main without installing project dependencies.
// No test can reach a service, even if the CI environment contains credentials.
const isolated = `
import {registerHooks} from "node:module";
registerHooks({resolve(specifier, context, next) {
  if(!/^(node:|file:|\\.\\.?(?:\\/))/.test(specifier))process.exit(97);
  return next(specifier,context);
}});
globalThis.fetch=()=>{process.exit(98)};
`;
function cli(...args: string[]) {
  return spawnSync(
    process.execPath,
    [
      "--import",
      "data:text/javascript," + encodeURIComponent(isolated),
      "tooling/edge-cli.ts",
      ...args,
    ],
    { encoding: "utf8", env: {}, timeout: 15000 },
  );
}
it("shows help without a subcommand or any optional dependencies", () => {
  for (const args of [[], ["--help"], ["-h"]]) {
    const result = cli(...args);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("mise run store:edge screenshots");
    expect(result.stdout).toContain("--preview");
    for (const part of [
      "login",
      "dispatch",
      "upload",
      "source",
      "confirm",
      "submit",
    ])
      expect(result.stdout).toContain(part);
  }
});
it.each(["dispatch", "upload", "source", "confirm", "submit"])(
  "rejects %s without a trusted Actions context before loading browser packages",
  (phase) => {
    const result = cli(phase);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "Edge " + phase + " could not be confirmed",
    );
    if (phase !== "dispatch") expect(result.stderr).toContain("stage=context");
  },
);
it("refuses unknown commands and extra arguments without echoing them", () => {
  for (const args of [
    ["private-value"],
    ["login", "private-value"],
    ["upload", "private-value"],
    ["dispatch", "private-value"],
    ["submit", "private-value"],
  ]) {
    const result = cli(...args);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("store:edge --help");
    expect(result.stderr + result.stdout).not.toContain("private-value");
  }
});
it("documents the same entry point as the workflow", () => {
  const doc = readFileSync("tooling/edge-screenshots.md", "utf8");
  for (const sub of ["--help", "screenshots", "screenshots --preview", "login"])
    expect(doc).toContain("mise run store:edge " + sub);
  expect(doc).not.toMatch(/store:edge:|edge:gallery|--update-gallery/);
});
