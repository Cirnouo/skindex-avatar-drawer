import { appendFileSync, readFileSync } from "node:fs";

const help = `Microsoft Edge Add-ons

  mise run store:edge screenshots             Update and verify all six existing draft galleries
  mise run store:edge screenshots --preview   Inspect only. Add --session for interactive sign-in
  mise run store:edge login                   Prepare the dedicated Chrome session
  mise run store:edge --help                  Show this help

Screenshots never submit for certification. See tooling/edge-screenshots.md for reviewed changes.
GitHub Actions only: dispatch, upload, source, confirm, submit.`;

// Actions runs without project dependencies. Load Playwright only for local commands.
async function local(command: "login" | "screenshots", args: string[]) {
  const { checkHost, localProfile, reportFailure, signIn, withProfileLock } =
    await import("./edge-session.ts");
  try {
    if (command === "screenshots") {
      const { screenshots } = await import("./edge-screenshots.ts");
      return await screenshots(args);
    }
    checkHost(process.platform, process.env);
    if (!process.stdin.isTTY) throw Error("Interactive login only");
    const dir = localProfile(process.env.LOCALAPPDATA ?? "");
    console.log(
      "In the dedicated Chrome window, sign in and open the extension dashboard.",
    );
    await withProfileLock(dir, () =>
      signIn(dir, process.env.EDGE_STORE_PUBLISHER ?? ""),
    );
    console.log("SESSION_PREPARED");
  } catch (error) {
    reportFailure(error);
  }
}

async function dispatch() {
  try {
    const { dispatchPublication } = await import("./edge-dispatch.ts");
    const path = process.env.GITHUB_EVENT_PATH,
      summary = process.env.GITHUB_STEP_SUMMARY;
    if (!path || !summary) throw Error("Missing Actions context");
    const link = await dispatchPublication(
      process.env,
      JSON.parse(readFileSync(path, "utf8")),
    );
    appendFileSync(
      summary,
      "[Track the Edge upload and review](" + link + ")\n",
    );
  } catch {
    console.error(
      "Edge dispatch could not be confirmed. Check existing runs and Partner Center before manual recovery.",
    );
    process.exitCode = 1;
  }
}

async function update(phase: "upload" | "source" | "confirm" | "submit") {
  let diagnostic = "stage=summary code=storage";
  try {
    const { updateEdge } = await import("./edge-update.ts");
    await updateEdge(phase, process.env, fetch, undefined, (value) => {
      diagnostic = value;
    });
    const result =
      phase === "source"
        ? "Verified the failed upload run and its acceptance archive."
        : phase === "upload"
          ? "Upload accepted. Archive the operation before checking its status."
          : phase === "confirm"
            ? "Package uploaded. Review the version, screenshots and pending changes in Partner Center before approving edge-submit."
            : "Submitted for certification. Check Partner Center for the review decision.";
    console.log(result);
    if (phase !== "source" && process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `### Microsoft Edge · ${process.env.EDGE_TAG}\n\nChromium SHA-256 \`${process.env.EDGE_SHA256}\`\n\n${result}\n`,
      );
  } catch {
    // Never log a signed URL, credentials or a service response.
    console.error(
      `Edge ${phase} could not be confirmed. ${diagnostic}. Do not repeat the request. Inspect the run, operation status and current Partner Center draft.`,
    );
    process.exitCode = 1;
  }
}

const args = process.argv.slice(2);
if (args[0] === "--") args.shift();
const [command, ...rest] = args;
if (
  command === undefined ||
  ((command === "--help" || command === "-h") && !rest.length)
) {
  console.log(help);
} else if (command === "screenshots" || (command === "login" && !rest.length)) {
  await local(command, rest);
} else if (command === "dispatch" && !rest.length) {
  await dispatch();
} else if (
  !rest.length &&
  (command === "upload" ||
    command === "source" ||
    command === "confirm" ||
    command === "submit")
) {
  await update(command);
} else {
  console.error(
    "Invalid Edge command or arguments. Run mise run store:edge --help.",
  );
  process.exitCode = 1;
}
