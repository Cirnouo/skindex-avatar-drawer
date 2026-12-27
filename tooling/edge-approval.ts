import {
  object,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

export async function activeRun(
  get: ReadApi,
  runId: number,
  workflowSha: string,
  repositoryId: number,
) {
  const run = object(await get(`actions/runs/${runId}`));
  const repo = object(run.repository);
  const head = object(run.head_repository);
  if (
    run.id !== runId ||
    run.run_attempt !== 1 ||
    run.event !== "workflow_dispatch" ||
    run.path !== ".github/workflows/edge-update.yml" ||
    run.head_branch !== "main" ||
    run.head_sha !== workflowSha ||
    run.status !== "in_progress" ||
    run.conclusion !== null ||
    repo.id !== repositoryId ||
    repo.full_name !== repository ||
    head.id !== repositoryId ||
    head.full_name !== repository
  )
    throw new Error("Expected the current active Edge workflow run");
  return positive(object(run.actor).id);
}

export async function requireApproval(
  get: ReadApi,
  runId: number,
  actorId: number,
) {
  const environment = object(await get("environments/edge-submit"));
  const rules = environment.protection_rules;
  if (environment.name !== "edge-submit" || !Array.isArray(rules))
    throw new Error("Missing protected edge-submit environment");
  const required = rules
    .map(object)
    .filter((r) => r.type === "required_reviewers");
  const rule = required[0];
  if (
    required.length !== 1 ||
    !rule ||
    !Array.isArray(rule.reviewers) ||
    typeof rule.prevent_self_review !== "boolean"
  )
    throw new Error("Expected a required reviewer for edge-submit");

  // Only edge-submit awaits review. Never accept a second, conflicting decision.
  const history = await get(`actions/runs/${runId}/approvals`);
  if (!Array.isArray(history) || history.length !== 1)
    throw new Error("Missing or conflicting edge-submit approval");
  const review = object(history[0]);
  const user = object(review.user);
  const list = review.environments;
  const target =
    Array.isArray(list) && list.length === 1 ? object(list[0]) : undefined;
  const userId = positive(user.id);
  const designated = rule.reviewers
    .map(object)
    .some(
      (entry) => entry.type === "User" && object(entry.reviewer).id === userId,
    );
  if (
    review.state !== "approved" ||
    target?.name !== environment.name ||
    target?.id !== positive(environment.id) ||
    user.type !== "User" ||
    !designated ||
    (rule.prevent_self_review && userId === actorId)
  )
    throw new Error("Missing eligible edge-submit approval in this run");
}
