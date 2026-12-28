import { isOperationId } from "./edge-receipt.ts";
import { object } from "./release-source.ts";

export type Request = (url: string, init: RequestInit) => Promise<Response>;

// Only these local categories and numeric response metadata may reach Actions.
export class Progress {
  stage = "context";
  code = "invalid";
  http?: number;
  attempts = 0;
  enter(stage: string, code = "verification") {
    this.stage = stage;
    this.code = code;
    this.http = undefined;
  }
  diagnostic() {
    return `stage=${this.stage} code=${this.code} http=${this.http ?? "none"} attempts=${this.attempts}`;
  }
}

// A Location header is an identifier, never a request destination.
export function acceptedId(
  response: Response,
  endpoint: string,
  secrets: string[],
) {
  const location = response.headers.get("location");
  if (!location) throw new Error("Missing Edge operation");
  const prefix = [endpoint, new URL(endpoint).pathname]
    .map((base) => `${base}/operations/`)
    .find((base) => location.startsWith(base));
  const id = prefix ? location.slice(prefix.length) : location;
  if (!isOperationId(id) || secrets.some((secret) => id.includes(secret)))
    throw new Error("Unconfirmed Edge operation");
  return id;
}

function transient(error: unknown) {
  if (!(error instanceof Error)) return false;
  if (error.name === "TimeoutError") return true;
  const cause = error.cause;
  return (
    cause &&
    typeof cause === "object" &&
    "code" in cause &&
    [
      "ECONNRESET",
      "ETIMEDOUT",
      "EAI_AGAIN",
      "UND_ERR_SOCKET",
      "UND_ERR_CONNECT_TIMEOUT",
    ].includes(String(cause.code))
  );
}

function retryAfter(value: string | null) {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
}

// Keep the read budget below the job timeout even for slow responses.
export async function confirmOperation(
  progress: Progress,
  request: Request,
  headers: HeadersInit,
  endpoint: string,
  id: string,
  wait: (ms: number) => Promise<void>,
  recheck = false,
) {
  const deadline = performance.now() + (recheck ? 60000 : 270000);
  let delay = recheck ? 0 : 6000;
  let failures = 0;
  progress.enter("status");
  progress.attempts = 0;
  while (progress.attempts < 40 && performance.now() + delay < deadline) {
    if (delay) await wait(delay);
    const remaining = Math.floor(deadline - performance.now());
    if (remaining <= 0) break;

    progress.enter("status", "transport");
    progress.attempts++;
    let retry = 0;
    try {
      const poll = await request(`${endpoint}/operations/${id}`, {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(Math.min(15000, remaining)),
      });
      progress.http = poll.status;
      if (poll.status === 200 || poll.status === 202) {
        progress.code = "invalid-json";
        const state = object(await poll.json());
        progress.code = "id-mismatch";
        if (state.id !== id) throw new Error("Mismatched operation ID");
        if (performance.now() >= deadline) break;
        if (state.status === "Succeeded") return;
        if (state.status === "InProgress" && !recheck) {
          failures = 0;
          delay = Math.max(6000, retryAfter(poll.headers.get("retry-after")));
          continue;
        }
        progress.code =
          state.status === "Failed" ? "failed" : "unexpected-status";
        throw new Error("Edge operation did not succeed");
      }
      progress.code = "http";
      if (![408, 429, 500, 502, 503, 504].includes(poll.status))
        throw new Error("Cannot verify Edge operation");
      retry = retryAfter(poll.headers.get("retry-after"));
    } catch (error) {
      if (!transient(error)) throw error;
    }
    if (++failures > 4) {
      progress.code = "retry-limit";
      throw new Error("Status read retry limit reached");
    }
    delay = Math.max(1000 * 2 ** (failures - 1), retry);
  }
  progress.code = "timeout";
  throw new Error("Timed out waiting for Edge");
}
