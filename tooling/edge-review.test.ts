import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { LOCALES } from "../src/shared/constants.ts";
import { updateGallery } from "./edge-page.ts";
import { screenshots } from "./edge-screenshots.ts";
import { signIn, useSession } from "./edge-session.ts";

const report = "a".repeat(64);
const draft = "b".repeat(64);
const runs = ["--edge-run", "3", "--artwork-run", "6"];
const apply = [
  ...runs,
  "--apply",
  "--reviewed",
  report,
  "--initialize-zh-tw",
  "--reviewed-draft",
  draft,
];
const recheck = vi.fn(async () => {});
const reportFiles = {
  progressFile: "synthetic/progress.json",
  draft: vi.fn(),
  finish: vi.fn(),
};
let files: unknown[] | undefined;

// Substitute every external boundary. The coordinator must bind review to
// this exact plan and perform a separate read-only check after an edit.
vi.mock("./edge-session.ts", () => ({
  checkHost: vi.fn(),
  localProfile: () => "synthetic",
  readSettings: () => ({ publisher: "Studio" }),
  withProfileLock: (_dir: string, work: () => Promise<void>) => work(),
  signIn: vi.fn(
    async (
      _dir: string,
      name: string,
      work: (page: object, name: string, signal: AbortSignal) => Promise<void>,
    ) => work({}, name, new AbortController().signal),
  ),
  useSession: vi.fn(
    async (
      _dir: string,
      work: (page: object, name: string, signal: AbortSignal) => Promise<void>,
    ) => work({}, "Studio", new AbortController().signal),
  ),
}));
vi.mock("./edge-report.ts", () => ({ galleryReport: () => reportFiles }));
vi.mock("./edge-artifacts.ts", () => ({
  prepareScreenshots: async () => ({
    version: "1.2.3",
    tagSha: "c".repeat(40),
    operationId: "example",
    manifestDigest: report,
    files,
    recheck,
  }),
}));
vi.mock("./edge-page.ts", () => ({ updateGallery: vi.fn() }));
vi.mock("node:child_process", () => ({
  execFileSync: (bin: string, args: string[]) => {
    if (bin !== "gh" || !args.includes("GET")) throw Error("Unexpected write");
    const path = args.at(-1) ?? "";
    const sha = "c".repeat(40);
    if (path.endsWith("/releases/latest")) return '{"tag_name":"v1.2.3"}';
    if (path.endsWith("/commits/refs/tags/v1.2.3"))
      return JSON.stringify({ sha });
    if (path.includes("/artwork.yml/runs?"))
      return JSON.stringify({
        workflow_runs: [
          {
            id: 6,
            head_sha: sha,
            event: "release",
            status: "completed",
            conclusion: "success",
          },
        ],
      });
    if (path.includes("/edge-update.yml/runs?"))
      return JSON.stringify({
        workflow_runs: [
          {
            id: 3,
            display_title: "Edge store update for v1.2.3",
            event: "workflow_dispatch",
            head_branch: "main",
            status: "waiting",
          },
        ],
      });
    throw Error("unexpected subprocess");
  },
}));

afterEach(() => {
  files = undefined;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.mocked(updateGallery).mockReset();
});

function terminal(isTTY = true) {
  vi.stubEnv("EDGE_STORE_PUBLISHER", undefined);
  vi.spyOn(console, "log").mockImplementation(() => {});
  for (const stream of [process.stdin, process.stdout]) {
    const previous = Object.getOwnPropertyDescriptor(stream, "isTTY");
    Object.defineProperty(stream, "isTTY", {
      configurable: true,
      value: isTTY,
    });
    onTestFinished(() => {
      if (previous) Object.defineProperty(stream, "isTTY", previous);
      else Reflect.deleteProperty(stream, "isTTY");
    });
  }
}

const preview: typeof updateGallery = async (_, opts) => {
  opts.listing?.preview("EXISTING", draft);
  for (const locale of LOCALES)
    opts.onProgress(
      locale,
      locale === "en" ? "CHANGE_REQUIRED" : "REVIEW_REQUIRED",
    );
};

it("updates in one user-opened session, binding the preview before verifying every locale", async () => {
  terminal();
  files = [{}];
  vi.mocked(updateGallery)
    .mockImplementationOnce(preview)
    .mockImplementationOnce(async (_, opts) => {
      expect(reportFiles.draft).toHaveBeenCalledWith(draft);
      for (const locale of LOCALES) opts.onProgress(locale, "SAVED");
    })
    .mockImplementationOnce(async (_, opts) => {
      for (const locale of LOCALES) opts.onProgress(locale, "VERIFIED");
    });
  await screenshots([]);
  expect(signIn).toHaveBeenCalledExactlyOnceWith(
    "synthetic",
    "Studio",
    expect.any(Function),
  );
  expect(useSession).not.toHaveBeenCalled();
  const calls = vi.mocked(updateGallery).mock.calls;
  expect(calls.map(([, options]) => options.apply)).toEqual([
    false,
    true,
    false,
  ]);
  for (const [page, options] of calls) {
    expect(page).toBe(calls[0]?.[0]);
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(options.signal).toBe(calls[0]?.[1].signal);
    expect(options).toMatchObject({
      progressFile: reportFiles.progressFile,
      listing: { initialize: false },
    });
  }
  expect(calls[1]?.[1]).toMatchObject({
    reviewed: true,
    listing: { reviewedDraft: draft, source: { edge: 3, artwork: 6, report } },
  });
  expect(reportFiles.finish).toHaveBeenLastCalledWith(
    "VERIFIED",
    expect.any(Map),
  );
});

it("does not start an edit when the session stops during the preview recheck", async () => {
  terminal();
  files = [{}];
  const cancelled = new AbortController();
  vi.mocked(signIn).mockImplementationOnce(async (_, name, work) => {
    if (work)
      await work({} as Parameters<typeof work>[0], name, cancelled.signal);
  });
  vi.mocked(updateGallery).mockImplementationOnce(preview);
  recheck.mockImplementationOnce(async () =>
    cancelled.abort(Error("AUTH_REQUIRED")),
  );
  await expect(screenshots([])).rejects.toThrow("AUTH_REQUIRED");
  expect(updateGallery).toHaveBeenCalledOnce();
  expect(reportFiles.finish).toHaveBeenCalledWith(
    "AUTH_REQUIRED",
    expect.any(Map),
  );
});

it.each(["MISSING", "EMPTY", "PARTIAL", "invalid", "incomplete"])(
  "does not authorize writes for an unsafe preview (%s)",
  async (state) => {
    terminal();
    vi.mocked(updateGallery).mockImplementationOnce(async (_, opts) => {
      opts.listing?.preview(state === "incomplete" ? "EXISTING" : state, draft);
      for (const locale of LOCALES.slice(0, state === "incomplete" ? 5 : 6))
        opts.onProgress(locale, "REVIEW_REQUIRED");
    });
    await expect(screenshots([])).rejects.toThrow();
    expect(updateGallery).toHaveBeenCalledOnce();
  },
);

it("stops without a second edit when the final verification omits a language", async () => {
  terminal();
  files = [{}];
  vi.mocked(updateGallery)
    .mockImplementationOnce(preview)
    .mockImplementationOnce(async () => {})
    .mockImplementationOnce(async (_, opts) =>
      opts.onProgress("en", "VERIFIED"),
    );
  await expect(screenshots([])).rejects.toThrow();
  expect(updateGallery).toHaveBeenCalledTimes(3);
  expect(reportFiles.finish).toHaveBeenLastCalledWith(
    "CHECK_REQUIRED",
    expect.any(Map),
  );
});

it("skips an edit when the journal and all saved galleries already match", async () => {
  terminal();
  files = [{}];
  vi.mocked(updateGallery).mockImplementationOnce(async (_, opts) => {
    opts.listing?.preview("EXISTING", draft);
    for (const locale of LOCALES) opts.onProgress(locale, "VERIFIED");
  });
  await screenshots([]);
  expect(updateGallery).toHaveBeenCalledOnce();
  expect(reportFiles.finish).toHaveBeenLastCalledWith(
    "VERIFIED",
    expect.any(Map),
  );
});

it("does not promote a stale preview or expose a GitHub failure", async () => {
  terminal();
  files = [{}];
  vi.mocked(updateGallery).mockImplementationOnce(preview);
  recheck.mockRejectedValueOnce(Error("private details"));
  await expect(screenshots([])).rejects.toThrow();
  expect(updateGallery).toHaveBeenCalledOnce();
  expect(reportFiles.finish).toHaveBeenCalledExactlyOnceWith(
    "CHECK_REQUIRED",
    expect.any(Map),
  );
  expect(JSON.stringify(vi.mocked(console.log).mock.calls)).not.toContain(
    "private details",
  );
});

it("uses the configured publisher in a visible read-only session", async () => {
  terminal();
  vi.stubEnv("EDGE_STORE_PUBLISHER", "Local studio");
  vi.mocked(updateGallery).mockImplementationOnce(preview);
  await screenshots(["--preview", "--session", ...runs]);
  expect(signIn).toHaveBeenCalledExactlyOnceWith(
    "synthetic",
    "Local studio",
    expect.any(Function),
  );
  expect(updateGallery).toHaveBeenCalledExactlyOnceWith(
    expect.anything(),
    expect.objectContaining({ apply: false, reviewed: false }),
  );
});

it.each([{ args: ["--preview", "--session"] }, { args: [] }])(
  "requires a terminal for interactive screenshots ($args)",
  async ({ args }) => {
    terminal(false);
    await expect(screenshots(args)).rejects.toThrow();
    expect(signIn).not.toHaveBeenCalled();
    expect(updateGallery).not.toHaveBeenCalled();
  },
);

it("does not open a browser when the reviewed artwork has changed", async () => {
  await expect(
    screenshots([...runs, "--apply", "--reviewed", "0".repeat(64)]),
  ).rejects.toThrow("Report changed");
  expect(useSession).not.toHaveBeenCalled();
  expect(updateGallery).not.toHaveBeenCalled();
});

it("previews the draft once without enabling initialization or edits", async () => {
  const output = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.mocked(updateGallery).mockImplementationOnce(async (_, opts) =>
    opts.listing?.preview("MISSING", draft),
  );
  await screenshots(["--preview", ...runs]);
  expect(updateGallery).toHaveBeenCalledExactlyOnceWith(
    expect.anything(),
    expect.objectContaining({
      publisher: "Studio",
      apply: false,
      reviewed: false,
      listing: expect.objectContaining({
        initialize: false,
        reviewedDraft: undefined,
      }),
    }),
  );
  expect(JSON.parse(output.mock.calls[1]?.[0])).toMatchObject({
    language: "zh-TW",
    state: "MISSING",
    digest: draft,
  });
  expect(recheck).toHaveBeenCalledOnce();
});

it.each(["VERIFIED", "CHANGE_REQUIRED"])(
  "checks the saved gallery read-only and treats %s correctly",
  async (state) => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.mocked(updateGallery)
      .mockImplementationOnce(async (_, opts) =>
        opts.onProgress("zh-TW", "SAVED"),
      )
      .mockImplementationOnce(async (_, opts) =>
        opts.onProgress("zh-TW", state),
      );
    const operation = screenshots(apply);
    if (state === "VERIFIED") await expect(operation).resolves.toBeUndefined();
    else await expect(operation).rejects.toThrow("Recheck failed");
    expect(updateGallery).toHaveBeenCalledTimes(2);
    expect(updateGallery).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      expect.objectContaining({
        apply: true,
        reviewed: true,
        listing: expect.objectContaining({
          initialize: true,
          reviewedDraft: draft,
          source: {
            edge: 3,
            artwork: 6,
            tagSha: "c".repeat(40),
            operationId: "example",
            report,
          },
        }),
      }),
    );
    expect(updateGallery).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.objectContaining({ apply: false }),
    );
    expect(recheck).toHaveBeenCalledTimes(state === "VERIFIED" ? 1 : 0);
  },
);
