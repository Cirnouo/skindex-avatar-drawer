import { afterEach, expect, it, vi } from "vitest";
import { updateGallery } from "./edge-page.ts";
import { screenshots } from "./edge-screenshots.ts";
import { useSession } from "./edge-session.ts";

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

// Substitute every external boundary. The coordinator must bind review to
// this exact plan and perform a separate read-only check after an edit.
vi.mock("./edge-session.ts", () => ({
  checkHost: vi.fn(),
  localProfile: () => "synthetic",
  readSettings: vi.fn(),
  withProfileLock: (_dir: string, work: () => Promise<void>) => work(),
  useSession: vi.fn(
    async (_dir: string, work: (page: object, name: string) => Promise<void>) =>
      work({}, "Studio"),
  ),
}));
vi.mock("./edge-artifacts.ts", () => ({
  prepareScreenshots: async () => ({
    version: "1.2.3",
    tagSha: "c".repeat(40),
    operationId: "example",
    manifestDigest: report,
    recheck,
  }),
}));
vi.mock("./edge-page.ts", () => ({ updateGallery: vi.fn() }));
vi.mock("node:child_process", () => ({
  execFileSync: () => {
    throw Error("unexpected subprocess");
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.mocked(updateGallery).mockReset();
});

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
  await screenshots(runs);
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
