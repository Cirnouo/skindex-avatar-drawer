import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { expression } from "./fixtures/workflow.ts";

const workflow = parse(readFileSync(".github/workflows/artwork.yml", "utf8"));
it("delivers store media after stable publication with a manual recovery on main", () => {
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
  expect(steps[0].run).toContain(".published_at != null");
  expect(commands.slice(-4)).toEqual([
    "mise run setup",
    "mise run browser:install --with-deps",
    "mise run tools:store",
    "mise run tools:store:report",
  ]);
  const uploads = steps.filter((s: { uses?: string }) =>
    s.uses?.startsWith("actions/upload-artifact@"),
  );
  expect(
    uploads.map((step: { with: { path: string } }) => step.with.path),
  ).toEqual([".reports/store/", ".reports/store-report/"]);
  expect(uploads[0].id).toBe("store");
  expect(steps.at(-2).env).toMatchObject({
    STORE_ARTIFACT_ID: expression("steps.store.outputs.artifact-id"),
    STORE_ARTIFACT_SHA256: expression("steps.store.outputs.artifact-digest"),
    RELEASE_ID: expression("steps.release.outputs.id"),
    RELEASE_SHA: releaseSha,
    RELEASE_TAG: expression("steps.release.outputs.tag"),
  });
  expect(steps[0].run).toContain("RELEASE_ID");
  expect(uploads[1].with.name).toBe(
    `store-report-${expression("steps.release.outputs.tag")}-${releaseSha}-${expression("github.run_id")}-${expression("github.run_attempt")}`,
  );
  for (const step of uploads) {
    expect(step.with["retention-days"]).toBe(30);
    expect(step.uses).toMatch(/^actions\/upload-artifact@[a-f0-9]{40}$/);
    expect(step.with["if-no-files-found"]).toBe("error");
    expect(step.with.name).toContain(releaseSha);
  }
});

it("leaves no post-release README jobs after artwork or Edge", () => {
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
  expect(subscribers).toEqual([]);
});

it("prepares the release on main and separates rendering from signed PR writes", () => {
  const prepare = parse(
    readFileSync(".github/workflows/prepare-release.yml", "utf8"),
  );
  expect(Object.keys(prepare.on)).toEqual(["workflow_dispatch"]);
  expect(prepare.on.workflow_dispatch.inputs.version).toMatchObject({
    required: true,
    type: "string",
  });
  expect(prepare.on.workflow_dispatch.inputs.operation).toMatchObject({
    type: "choice",
    options: ["preview", "open-pr"],
    default: "preview",
  });
  expect(prepare.permissions).toEqual({
    contents: "read",
    actions: "read",
    "pull-requests": "read",
  });
  expect(prepare.concurrency).toEqual({
    group: "prepare-release",
    "cancel-in-progress": false,
  });
  expect(Object.keys(prepare.jobs)).toEqual(["render", "publish"]);
  const { render, publish } = prepare.jobs;
  expect(render.permissions).toBeUndefined();
  expect(render.if).toContain(
    "github.repository == 'Cirnouo/skindex-avatar-drawer'",
  );
  expect(render.if).toContain("github.ref == 'refs/heads/main'");
  expect(render.if).toContain("github.run_attempt == '1'");
  expect(publish.needs).toBe("render");
  expect(publish.if).toContain("inputs.operation == 'open-pr'");
  expect(publish.permissions).toEqual({
    contents: "write",
    actions: "read",
    "pull-requests": "write",
  });
  for (const job of [render, publish]) {
    expect(job.environment).toBeUndefined();
    expect(job.steps[0].uses).toMatch(/^actions\/checkout@[0-9a-f]{40}$/);
    expect(job.steps[0].with).toEqual({
      ref: expression("github.sha"),
      "persist-credentials": false,
    });
    expect(job.steps[1].uses).toMatch(/^jdx\/mise-action@[0-9a-f]{40}$/);
    const step = job.steps.find(
      (s: { run?: string }) => s.run === "mise run release:prepare",
    );
    expect(step.env.GH_TOKEN).toBe(expression("github.token"));
  }
  expect(prepare.env.RELEASE_VERSION).toBe(expression("inputs.version"));
  expect(prepare.env.RELEASE_OPERATION).toBe(expression("inputs.operation"));
  const commands = render.steps
    .map((s: { run?: string }) => s.run)
    .filter(Boolean);
  expect(commands).toContain("mise run setup");
  expect(commands.at(-1)).toBe("mise run tools:readme --stage");
  expect(commands.indexOf("mise run release:prepare")).toBeLessThan(
    commands.indexOf("mise run tools:readme --stage"),
  );
  const upload = render.steps.at(-1);
  expect(upload.uses).toMatch(/^actions\/upload-artifact@[a-f0-9]{40}$/);
  expect(upload.with.path).toBe(".reports/readme/");
  expect(upload.with.name).toBe(expression("steps.prepare.outputs.artifact"));
  expect(render.outputs).toEqual({
    id: expression("steps.images.outputs.artifact-id"),
    digest: expression("steps.images.outputs.artifact-digest"),
  });
  expect(publish.steps).toHaveLength(3);
  expect(publish.steps.at(-1).env).toMatchObject({
    ARTIFACT_ID: expression("needs.render.outputs.id"),
    ARTIFACT_DIGEST: expression("needs.render.outputs.digest"),
  });
  expect(JSON.stringify(prepare)).not.toMatch(
    /secrets\.|release:draft|git push|deployments/,
  );
});
