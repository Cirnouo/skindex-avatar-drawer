import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parse } from "yaml";

const workflow = parse(readFileSync(".github/workflows/artwork.yml", "utf8"));
it("rebuilds media after stable publication with a manual recovery on main", () => {
  expect(Object.keys(workflow.on).sort()).toEqual([
    "release",
    "workflow_dispatch",
  ]);
  expect(workflow.on.release).toEqual({ types: ["published"] });
  expect(workflow.on.workflow_dispatch.inputs.tag).toEqual(
    expect.objectContaining({ type: "string", required: true }),
  );
  expect(workflow.permissions).toEqual({ contents: "read" });
  const job = workflow.jobs.artwork;
  expect(job.if).toContain("!github.event.release.prerelease");
  expect(job.if).toContain("refs/heads/main");
  expect(job).not.toHaveProperty("permissions");
  const { steps } = job;
  expect(steps[0].run).toContain("releases/tags/");
  expect(steps[0].run).toContain(".immutable == true");
  expect(steps[0].run).toContain("commits/");
  const releaseSha = `\${{ steps.release.outputs.sha }}`;
  expect(steps[1].with).toEqual({
    ref: releaseSha,
    "persist-credentials": false,
  });
  const commands = steps.map((s: { run?: string }) => s.run).filter(Boolean);
  expect(steps[0].run).toContain("$RUNNER_TEMP/skindex-release.json");
  expect(commands.slice(-4)).toEqual([
    "mise run setup",
    "mise run browser:install --with-deps",
    "mise run tools:store",
    'mise run tools:readme:downloads "$RUNNER_TEMP/skindex-release.json"',
  ]);
  expect(
    steps.slice(-3).map((step: { with: { path: string } }) => step.with.path),
  ).toEqual([".reports/readme/", ".reports/store/", ".reports/downloads/"]);
  expect(steps.at(-1).with["include-hidden-files"]).toBe(true);
  for (const step of steps.slice(-3)) {
    expect(step.uses).toMatch(/^actions\/upload-artifact@[a-f0-9]{40}$/);
    expect(step.with["if-no-files-found"]).toBe("error");
    expect(step.with.name).toContain(releaseSha);
  }
});
