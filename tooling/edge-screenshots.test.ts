import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseOptions, selectRuns } from "./edge-screenshots.ts";

it("exposes exactly one Edge task and defaults to help outside a subcommand", () => {
  const mise = readFileSync("mise.toml", "utf8");
  expect(mise.match(/^\[tasks\."(?:store:edge|edge:)[^"]*"\]$/gm)).toEqual([
    '[tasks."store:edge"]',
  ]);
  const task = mise.split('[tasks."store:edge"]')[1]?.split("[tasks.")[0];
  expect(task).toContain('run = "node tooling/edge-cli.ts"');
  expect(task).toContain("raw = true");
  expect(task).toContain("raw_args = true");
});
it("keeps preview read-only and binds first adoption to a report", () => {
  expect(parseOptions(["--preview"])).toMatchObject({
    apply: false,
    session: false,
    update: false,
  });
  expect(parseOptions(["--preview", "--session"])).toMatchObject({
    apply: false,
    session: true,
    update: false,
  });
  expect(() => parseOptions(["--session", "--apply"])).toThrow();
  expect(
    parseOptions([
      "--session",
      "--apply",
      "--initialize-zh-tw",
      "--edge-run",
      "4",
      "--artwork-run",
      "5",
      "--reviewed",
      "b".repeat(64),
      "--reviewed-draft",
      "a".repeat(64),
    ]),
  ).toMatchObject({ session: true, initialize: true, apply: true });
  expect(() => parseOptions(["--preview", "--session", "--session"])).toThrow();
  const digest = "a".repeat(64);
  expect(
    parseOptions([
      "--",
      "--apply",
      "--reviewed",
      digest,
      "--edge-run",
      "5",
      "--artwork-run",
      "8",
    ]),
  ).toMatchObject({
    apply: true,
    reviewed: digest,
    runs: { edge: 5, artwork: 8 },
  });
  for (const args of [
    ["--login"],
    ["--apply", "--apply"],
    ["--approve"],
    ["--edge-run", "25"],
    ["--reviewed", "yes"],
  ])
    expect(() => parseOptions(args)).toThrow();
});
it("finds one exact publication and one pending upload and fails closed on ambiguity", async () => {
  const sha = "4".repeat(40);
  const edge = {
    id: 8,
    display_title: "Edge store update for v1.2.3",
    status: "waiting",
    head_branch: "main",
    event: "workflow_dispatch",
  };
  const art = {
    id: 7,
    head_sha: sha,
    event: "release",
    conclusion: "success",
    status: "completed",
  };
  const runs = [edge];
  const get = async (path: string) => {
    if (path === "releases/latest") return { tag_name: "v1.2.3" };
    if (path === "commits/refs/tags/v1.2.3") return { sha };
    if (path.includes("artwork.yml/runs?")) return { workflow_runs: [art] };
    if (path.includes("edge-update.yml/runs?")) return { workflow_runs: runs };
    throw Error("Unexpected GitHub endpoint");
  };
  await expect(selectRuns(get)).resolves.toEqual({ edge: 8, artwork: 7 });
  runs.push({ ...edge, id: 9 });
  await expect(selectRuns(get)).rejects.toThrow();
});

it("only updates automatically when screenshots has no arguments", () => {
  expect(parseOptions([])).toMatchObject({
    update: true,
    session: false,
    initialize: false,
    apply: false,
  });
  for (const args of [
    ["--"],
    ["--session"],
    ["--update-gallery"],
    ["--preview", "--preview"],
    ["--preview", "--apply"],
    ["--preview", "--reviewed", "a".repeat(64)],
    ["--edge-run", "2", "--artwork-run", "3"],
    ["--initialize-zh-tw"],
    ["--submit"],
    ["--preview", "--submit"],
    ["--preview", "--", "--apply"],
  ])
    expect(() => parseOptions(args)).toThrow();
});

it("binds both replacement and zh-TW initialization to reviewed drafts", () => {
  const flags = [
    "--apply",
    "--initialize-zh-tw",
    "--reviewed",
    "a".repeat(64),
    "--reviewed-draft",
    "b".repeat(64),
    "--edge-run",
    "1",
    "--artwork-run",
    "2",
  ];
  expect(parseOptions(flags)).toMatchObject({
    initialize: true,
    reviewedDraft: "b".repeat(64),
  });
  expect(parseOptions(flags.toSpliced(1, 1))).toMatchObject({
    initialize: false,
    reviewedDraft: "b".repeat(64),
  });
  for (const prefix of [[], ["--session"], ["--apply"]])
    expect(() =>
      parseOptions([...prefix, "--reviewed-draft", "b".repeat(64)]),
    ).toThrow();
  for (const [from, count] of [
    [0, 1],
    [2, 2],
    [4, 2],
    [6, 2],
    [8, 2],
  ] as const)
    expect(() => parseOptions(flags.toSpliced(from, count))).toThrow();
  expect(() => parseOptions([...flags, "--initialize-zh-tw"])).toThrow();
  expect(() =>
    parseOptions([...flags, "--reviewed-draft", "a".repeat(64)]),
  ).toThrow();
});
