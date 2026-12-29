import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { expression } from "./fixtures/workflow.ts";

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
  const releaseSha = expression("steps.release.outputs.sha");
  expect(steps[1].with).toEqual({
    ref: releaseSha,
    "persist-credentials": false,
  });
  const commands = steps.map((s: { run?: string }) => s.run).filter(Boolean);
  expect(steps[0].run).toContain("$RUNNER_TEMP/skindex-release.json");
  expect(commands.slice(-5)).toEqual([
    "mise run setup",
    "mise run browser:install --with-deps",
    "mise run tools:store",
    'mise run tools:readme:downloads "$RUNNER_TEMP/skindex-release.json"',
    "mise run tools:store:report",
  ]);
  const uploads = steps.filter((s: { uses?: string }) =>
    s.uses?.startsWith("actions/upload-artifact@"),
  );
  expect(
    uploads.map((step: { with: { path: string } }) => step.with.path),
  ).toEqual([
    ".reports/readme/",
    ".reports/store/",
    ".reports/downloads/",
    ".reports/store-report/",
  ]);
  expect(uploads[2].with["include-hidden-files"]).toBe(true);
  expect(uploads[1].id).toBe("store");
  expect(steps.at(-2).env).toMatchObject({
    STORE_ARTIFACT_ID: expression("steps.store.outputs.artifact-id"),
    STORE_ARTIFACT_SHA256: expression("steps.store.outputs.artifact-digest"),
    RELEASE_ID: expression("steps.release.outputs.id"),
    RELEASE_SHA: releaseSha,
    RELEASE_TAG: expression("steps.release.outputs.tag"),
  });
  expect(steps[0].run).toContain("RELEASE_ID");
  expect(uploads[3].with.name).toBe(
    `store-report-${expression("steps.release.outputs.tag")}-${releaseSha}-${expression("github.run_id")}-${expression("github.run_attempt")}`,
  );
  for (const step of uploads) {
    expect(step.with["retention-days"]).toBe(30);
    expect(step.uses).toMatch(/^actions\/upload-artifact@[a-f0-9]{40}$/);
    expect(step.with["if-no-files-found"]).toBe("error");
    expect(step.with.name).toContain(releaseSha);
  }
});

it("only schedules the signed README PR after artwork and nothing after Edge", () => {
  const directory = ".github/workflows";
  const subscribers = readdirSync(directory)
    .filter((file) => /\.ya?ml$/.test(file))
    .flatMap((file) => {
      const config = parse(readFileSync(`${directory}/${file}`, "utf8"));
      const sources: string[] = config.on?.workflow_run?.workflows ?? [];
      return sources
        .filter((source) =>
          ["Release artwork", "Edge store update"].includes(source),
        )
        .map((source) => [source, config.name]);
    });
  expect(subscribers).toEqual([["Release artwork", "Publish release README"]]);
});
