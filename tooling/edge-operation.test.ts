import { expect, it, onTestFinished, vi } from "vitest";
import { confirmOperation, Progress, type Request } from "./edge-operation.ts";

const endpoint = "https://edge.invalid/submissions";
const id = "ab12-3456";
const start = Date.UTC(2026, 2, 1);

function poll() {
  vi.useFakeTimers({ now: start, toFake: ["Date", "performance"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const progress = new Progress();
  const request = vi.fn<Request>().mockImplementation(async () => {
    throw Error("Unexpected extra read");
  });
  const delays: number[] = [];
  const run = (recheck = false) =>
    confirmOperation(
      progress,
      request,
      {},
      endpoint,
      id,
      async (ms) => {
        delays.push(ms);
        vi.advanceTimersByTime(ms);
      },
      recheck,
    );
  return { request, progress, delays, run };
}

function state(
  status: "InProgress" | "Succeeded",
  http: number,
  retry?: string,
) {
  return Response.json(
    { id, status },
    {
      status: http,
      headers: retry ? { "Retry-After": retry } : {},
    },
  );
}

it.each([
  [202, 200],
  [200, 202],
])(
  "follows the operation state across HTTP %i then %i",
  async (pending, success) => {
    const s = poll();
    const retry = new Date(start + 18000).toUTCString();
    s.request
      .mockResolvedValueOnce(state("InProgress", pending, retry))
      .mockResolvedValueOnce(state("Succeeded", success));
    await s.run();
    expect(s.delays).toEqual([6000, 12000]);
    expect(s.request).toHaveBeenCalledTimes(2);
    for (const [url, init] of s.request.mock.calls) {
      expect(url).toBe(`${endpoint}/operations/${id}`);
      expect(init.method ?? "GET").toBe("GET");
      expect(init.redirect).toBe("error");
    }
  },
);

it.each(["invalid", new Date(start).toUTCString()])(
  "keeps the minimum polling interval for Retry-After %s",
  async (retry) => {
    const s = poll();
    s.request
      .mockResolvedValueOnce(state("InProgress", 202, retry))
      .mockResolvedValueOnce(state("Succeeded", 202));
    await s.run();
    expect(s.delays).toEqual([6000, 6000]);
  },
);

it("resets the transport failure budget only after confirmed progress", async () => {
  const s = poll();
  const reset = new TypeError("offline", { cause: { code: "ECONNRESET" } });
  const dns = new TypeError("offline", { cause: { code: "EAI_AGAIN" } });
  s.request
    .mockRejectedValueOnce(reset)
    .mockRejectedValueOnce(dns)
    .mockRejectedValueOnce(reset)
    .mockRejectedValueOnce(dns)
    .mockResolvedValueOnce(state("InProgress", 202))
    .mockRejectedValueOnce(reset)
    .mockResolvedValueOnce(state("Succeeded", 200));
  await s.run();
  expect(s.delays).toEqual([6000, 1000, 2000, 4000, 8000, 6000, 1000]);
  expect(s.request).toHaveBeenCalledTimes(7);
});

it.each([
  "connection refused",
  new Error("refused", { cause: { code: "ECONNREFUSED" } }),
])("does not retry an unrecognized transport failure (%s)", async (failure) => {
  const s = poll();
  s.request.mockRejectedValueOnce(failure);
  await expect(s.run(true)).rejects.toBe(failure);
  expect(s.request).toHaveBeenCalledTimes(1);
  expect(s.progress.diagnostic()).toBe(
    "stage=status code=transport http=none attempts=1",
  );
});

it("stops before making a request if the initial wait overruns the budget", async () => {
  const s = poll();
  const pending = s.run();
  vi.advanceTimersByTime(264000);
  await expect(pending).rejects.toThrow(/Timed out/);
  expect(s.request).not.toHaveBeenCalled();
  expect(s.progress.diagnostic()).toBe(
    "stage=status code=timeout http=none attempts=0",
  );
});

it("rejects success arriving at the submission recheck deadline", async () => {
  const s = poll();
  s.request.mockImplementationOnce(async () => {
    vi.advanceTimersByTime(60000);
    return state("Succeeded", 202);
  });
  await expect(s.run(true)).rejects.toThrow(/Timed out/);
  expect(s.delays).toEqual([]);
  expect(s.progress.diagnostic()).toBe(
    "stage=status code=timeout http=202 attempts=1",
  );
});
