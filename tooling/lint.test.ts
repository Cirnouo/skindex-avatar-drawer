import { expect, it } from "vitest";
import { assessLint } from "./lint.ts";

const summary = {
  changed: 0,
  unchanged: 3,
  skipped: 0,
  errors: 0,
  warnings: 0,
  infos: 0,
  diagnosticsNotPrinted: 0,
};
const clean = JSON.stringify({ summary, diagnostics: [] });

it("accepts a complete, nonempty, clean scan", () => {
  expect(assessLint(0, clean)).toEqual({
    code: 0,
    text: "Checked files=3 errors=0 warnings=0 infos=0",
  });
});

it.each([
  ["missing", null],
  ["empty", ""],
  ["truncated", clean.slice(0, -1)],
  ["null", "null"],
  ["no summary", "{}"],
  ["no diagnostics", JSON.stringify({ summary })],
  ["invalid diagnostics", JSON.stringify({ summary, diagnostics: {} })],
  ["no files", report({ unchanged: 0 })],
  ["invalid count", report({ unchanged: 0.5 })],
  ["missing field", report({ warnings: undefined })],
  ["invalid field", report({ infos: "0" })],
  ["edited files", report({ changed: 1 })],
  ["skipped files", report({ skipped: 1 })],
  ["hidden diagnostics", report({ diagnosticsNotPrinted: 1 })],
  ["missing diagnostics", report({ errors: 1 })],
  ["negative count", report({ errors: -1, warnings: 1 })],
  ["inconsistent diagnostics", report({}, [null])],
] as const)("rejects a report with %s", (_, output) => {
  expect(assessLint(0, output).code).toBe(1);
});

function report(counts: object, diagnostics: unknown[] = []) {
  return JSON.stringify({ summary: { ...summary, ...counts }, diagnostics });
}

it.each(["error", "warning", "info"])("rejects a single %s", (severity) => {
  const output = report({ [`${severity}s`]: 1 }, [
    { severity, message: "Diagnostic" },
  ]);
  const result = assessLint(0, output);
  expect(result.code).toBe(1);
  expect(result.text).toContain(`${severity}s=1`);
});

it("keeps nonzero exits with a clean or missing report and rejects a signal", () => {
  expect(assessLint(7, clean).code).toBe(7);
  expect(assessLint(2, null).code).toBe(2);
  expect(assessLint(null, clean).code).toBe(1);
});

it("retains diagnostics and locations even when Biome fails", () => {
  const output = report({ errors: 1, infos: 1 }, [
    {
      severity: "info",
      category: "lint/style/useTemplate",
      message: "Prefer templates.",
      location: { path: "a.ts", start: { line: 2, column: 8 } },
    },
    { severity: "error", message: "Configuration failed." },
  ]);
  const result = assessLint(3, output);
  expect(result.code).toBe(3);
  expect(result.text).toContain(
    "a.ts:2:8 info lint/style/useTemplate Prefer templates.",
  );
  expect(result.text).toContain("Configuration failed.");
});
