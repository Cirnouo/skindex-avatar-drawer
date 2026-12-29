import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  readSettings,
  signIn,
  useSession,
  withProfileLock,
} from "./edge-session.ts";
import { product } from "./edge-update.ts";

const launch = vi.hoisted(() => vi.fn());
vi.mock("@playwright/test", () => ({
  chromium: { launchPersistentContext: launch },
}));

const entry =
  "https://partner.microsoft.com/dashboard/microsoftedge/" +
  product +
  "/overview";
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "listing-test-"));
  mkdirSync(join(dir, "Chrome"));
});
afterEach(() => {
  launch.mockReset();
  rmSync(dir, { force: true, recursive: true });
});

function profile() {
  const page = {
    setDefaultTimeout: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    goto: vi.fn(),
    getByRole: vi.fn(),
    locator: vi.fn(),
    close: vi.fn(async () => {}),
    waitForURL: vi.fn(),
    url: vi.fn(() => entry),
  };
  const browser = {
    pages: vi.fn(() => [page]),
    newPage: vi.fn(async () => page),
    isClosed: vi.fn(() => false),
    waitForEvent: vi.fn(async () => {}),
    on: vi.fn(),
    off: vi.fn(),
    close: vi.fn(),
    route: vi.fn(),
    unroute: vi.fn(),
  };
  launch.mockResolvedValue(browser);
  const main = {
    page: () => page,
    isDetached: () => false,
    parentFrame: () => null,
  };
  function navigate(
    url: string,
    navigation = true,
    frame: () => unknown = () => main,
  ) {
    const route = {
      request: () => ({
        url: () => url,
        isNavigationRequest: () => navigation,
        frame,
      }),
      abort: vi.fn(),
      continue: vi.fn(),
    };
    browser.route.mock.calls[0]?.[1](route);
    return route;
  }
  return { browser, page, navigate, main };
}

function saved(publisher = "Test studio") {
  writeFileSync(
    join(dir, "listing.json"),
    JSON.stringify({ url: entry, publisher }),
  );
}

it.each(["interactive", "headless"])(
  "blocks a child frame navigation without interrupting the %s dashboard",
  async (mode) => {
    const { browser, page, navigate, main } = profile();
    saved();
    const task = vi.fn(async () => {
      const child = { ...main, parentFrame: () => main };
      const blocked = navigate(
        "https://frame.example.test/",
        true,
        () => child,
      );
      expect(blocked.abort).toHaveBeenCalledOnce();
      expect(blocked.continue).not.toHaveBeenCalled();
      expect(page.close).not.toHaveBeenCalled();
      expect(browser.close).not.toHaveBeenCalled();
      expect(navigate(entry).continue).toHaveBeenCalledOnce();
    });
    if (mode === "interactive") await signIn(dir, "Test studio", task);
    else await useSession(dir, task);
    expect(task).toHaveBeenCalledOnce();
    expect(browser.close).toHaveBeenCalledOnce();
  },
);

it.each(["detached", "foreign", "unavailable"])(
  "stops on untrusted navigation when the frame is %s",
  async (mode) => {
    const { page, navigate, main } = profile();
    saved();
    const task = vi.fn();
    let blocked: ReturnType<typeof navigate> | undefined;
    page.goto.mockImplementation(() => {
      blocked = navigate("https://frame.example.test/", true, () => {
        if (mode === "unavailable") throw Error("Frame not available");
        return {
          page: () => (mode === "foreign" ? {} : page),
          isDetached: () => mode === "detached",
          parentFrame: () => main,
        };
      });
    });
    await expect(useSession(dir, task)).rejects.toThrow("AUTH_REQUIRED");
    expect(blocked?.abort).toHaveBeenCalledOnce();
    expect(blocked?.continue).not.toHaveBeenCalled();
    expect(page.close).toHaveBeenCalledOnce();
    expect(task).not.toHaveBeenCalled();
  },
);

it("stops on a new login challenge and keeps the interactive dashboard open", async () => {
  const { browser, page, navigate } = profile();
  saved();
  let later: ReturnType<typeof navigate> | undefined;
  await expect(
    signIn(dir, "Test studio", async () => {
      navigate("https://login.live.com/");
      later = navigate(entry, false);
    }),
  ).rejects.toThrow("AUTH_REQUIRED");
  expect(page.goto).toHaveBeenCalledWith(entry, {
    waitUntil: "domcontentloaded",
  });
  expect(later?.abort).toHaveBeenCalledOnce();
  expect(later?.continue).not.toHaveBeenCalled();
  expect(page.close).not.toHaveBeenCalled();
  expect(browser.close).not.toHaveBeenCalled();
  expect(browser.waitForEvent).toHaveBeenCalledWith("close", { timeout: 0 });
});

it("holds the profile lock until the maintainer closes the interrupted browser", async () => {
  const { browser, page, navigate, main } = profile();
  const closed = Promise.withResolvers<void>();
  browser.waitForEvent.mockReturnValue(closed.promise);
  const interrupted = withProfileLock(dir, () =>
    signIn(dir, "Test studio", async () => {
      navigate("https://frame.example.test/", true, () => ({
        ...main,
        page: () => ({}),
        parentFrame: () => main,
      }));
    }),
  );
  const result = expect(interrupted).rejects.toThrow("AUTH_REQUIRED");
  await vi.waitFor(() => expect(browser.waitForEvent).toHaveBeenCalledOnce());
  expect(page.close).not.toHaveBeenCalled();
  expect(browser.close).not.toHaveBeenCalled();
  expect(browser.unroute).toHaveBeenCalledWith(
    "**/*",
    browser.route.mock.calls[0]?.[1],
  );
  await expect(withProfileLock(dir, async () => 0)).rejects.toThrow();
  closed.resolve();
  await result;
  expect(existsSync(join(dir, "busy"))).toBe(false);
});

it.each(["dialog", "popup", "page", "close"])(
  "cancels the interactive task on %s without closing any tabs",
  async (event) => {
    const { browser, page, navigate } = profile();
    const other = {
      close: vi.fn(async () => {}),
      dismiss: vi.fn(async () => {}),
    };
    let later: ReturnType<typeof navigate> | undefined;
    const task = vi.fn(async () => {
      const target = event === "page" ? browser : page;
      const listener = target.on.mock.calls.find(([key]) => key === event)?.[1];
      await listener(other);
      later = navigate(entry);
    });
    await expect(signIn(dir, "Test studio", task)).rejects.toThrow(
      "AUTH_REQUIRED",
    );
    expect(later?.abort).toHaveBeenCalledOnce();
    expect(later?.continue).not.toHaveBeenCalled();
    expect(task.mock.calls[0]).toEqual([
      page,
      "Test studio",
      expect.objectContaining({ aborted: true }),
    ]);
    expect(page.close).not.toHaveBeenCalled();
    expect(other.close).not.toHaveBeenCalled();
    expect(other.dismiss).toHaveBeenCalledTimes(event === "dialog" ? 1 : 0);
    expect(browser.close).not.toHaveBeenCalled();
    expect(browser.waitForEvent).toHaveBeenCalledOnce();
    expect(browser.off).toHaveBeenCalledWith("page", expect.any(Function));
    expect(page.off).toHaveBeenCalledWith("dialog", expect.any(Function));
    expect(page.off).toHaveBeenCalledWith("popup", expect.any(Function));
    expect(page.off).toHaveBeenCalledWith("close", expect.any(Function));
  },
);

it("refuses to start a review with another tab already open", async () => {
  const { browser, page } = profile();
  browser.pages.mockReturnValue([page, { ...page }]);
  const task = vi.fn();
  await expect(signIn(dir, "Test studio", task)).rejects.toThrow(
    "AUTH_REQUIRED",
  );
  expect(page.goto).not.toHaveBeenCalled();
  expect(existsSync(join(dir, "listing.json"))).toBe(false);
  expect(task).not.toHaveBeenCalled();
  expect(browser.close).not.toHaveBeenCalled();
  expect(browser.waitForEvent).toHaveBeenCalledOnce();
});

it("preserves an extra tab opened while the guard is being removed", async () => {
  const { browser, page } = profile();
  browser.unroute.mockImplementationOnce(() => {
    browser.pages.mockReturnValue([page, { ...page }]);
  });
  await expect(signIn(dir, "Test studio", vi.fn())).rejects.toThrow(
    "AUTH_REQUIRED",
  );
  expect(browser.close).not.toHaveBeenCalled();
  expect(browser.waitForEvent).toHaveBeenCalledOnce();
});

it("does not wait again after the maintainer has closed Chrome", async () => {
  const { browser } = profile();
  browser.isClosed.mockReturnValue(true);
  await expect(
    signIn(dir, "Test studio", async () => {
      throw Error("CHECK_REQUIRED");
    }),
  ).rejects.toThrow("CHECK_REQUIRED");
  expect(browser.waitForEvent).not.toHaveBeenCalled();
  expect(browser.close).not.toHaveBeenCalled();
});
it("never changes the saved publisher implicitly or enters a denied product", async () => {
  const { page } = profile();
  saved("Original");
  const task = vi.fn();
  await expect(signIn(dir, "Different", task)).rejects.toThrow("AUTH_REQUIRED");
  page.goto.mockResolvedValue({ status: () => 403 });
  await expect(signIn(dir, "Original", task)).rejects.toThrow("ACCESS_DENIED");
  expect(task).not.toHaveBeenCalled();
  expect(readSettings(dir).publisher).toBe("Original");
});
it.each([
  "correct",
  "foreign",
  "duplicate",
  "missing",
  "redirected",
  "denied",
  "unavailable",
])(
  "resolves only the unique reviewed product on return from Microsoft (%s)",
  async (mode) => {
    const { page, browser } = profile();
    const list =
      "https://partner.microsoft.com/zh-cn/dashboard/microsoftedge/overview";
    const detail = list.replace("/overview", `/${product}/packages/dashboard`);
    page.url.mockReturnValue(list);
    page.goto.mockImplementation(async (url) => {
      if (url === detail) {
        page.url.mockReturnValue(detail);
        if (mode === "denied") return { status: () => 403 };
        if (mode === "unavailable") return { status: () => 503 };
      }
      return null;
    });
    const matches = {
      waitFor: vi.fn(),
      count: async () => (mode === "duplicate" ? 2 : 1),
      getAttribute: async () => {
        if (mode === "redirected")
          page.url.mockReturnValue("https://login.live.com/");
        if (mode === "missing") return null;
        return mode === "foreign"
          ? detail.replace("partner.microsoft.com", "example.test")
          : detail;
      },
    };
    const named = {
      or: vi.fn().mockReturnValue({ filter: vi.fn().mockReturnValue(matches) }),
    };
    const visibleText = { filter: vi.fn().mockReturnValue(matches) };
    page.getByRole.mockReturnValue(named);
    page.locator.mockReturnValue(visibleText);
    const inspect = vi.fn();
    const task = signIn(dir, "Test studio", inspect);
    if (mode === "correct") {
      await task;
      expect(page.goto).toHaveBeenCalledTimes(2);
      expect(page.getByRole).toHaveBeenCalledWith("link", {
        name: "Skindex Avatar Drawer",
        exact: true,
      });
      expect(page.locator).toHaveBeenCalledWith("a[href]");
      expect(named.or).toHaveBeenCalledWith(matches);
      const pattern = visibleText.filter.mock.calls[0]?.[0].hasText;
      expect("  Skindex Avatar Drawer\n").toMatch(pattern);
      expect("Skindex Avatar Drawer Preview").not.toMatch(pattern);
      expect(inspect).toHaveBeenCalledOnce();
    } else {
      await expect(task).rejects.toThrow(
        mode === "denied" ? "ACCESS_DENIED" : "AUTH_REQUIRED",
      );
      expect(page.goto).toHaveBeenCalledTimes(
        mode === "denied" || mode === "unavailable" ? 2 : 1,
      );
      expect(existsSync(join(dir, "listing.json"))).toBe(false);
      expect(browser.close).not.toHaveBeenCalled();
      expect(browser.waitForEvent).toHaveBeenCalledOnce();
      expect(inspect).not.toHaveBeenCalled();
    }
    const match = page.waitForURL.mock.calls[0]?.[0];
    expect(match(new URL(list))).toBe(true);
    expect(match(new URL(`${list}?other=1`))).toBe(false);
  },
);
it("keeps one explicitly opened interactive context through the review", async () => {
  const { browser, page } = profile();
  const inspect = vi.fn(async () => {
    expect(browser.close).not.toHaveBeenCalled();
  });
  await signIn(dir, "Test studio", inspect);
  expect(inspect).toHaveBeenCalledWith(
    page,
    "Test studio",
    expect.any(AbortSignal),
  );
  expect(browser.close).toHaveBeenCalledOnce();
});
it("stops on HTTP 403 without launching a visible fallback", async () => {
  const { page, browser } = profile();
  saved();
  page.goto.mockResolvedValue({ status: () => 403 });
  const task = vi.fn();
  await expect(useSession(dir, task)).rejects.toThrow("ACCESS_DENIED");
  expect(task).not.toHaveBeenCalled();
  expect(launch).toHaveBeenCalledOnce();
  expect(browser.close).toHaveBeenCalledOnce();
});

it("records only the chosen dashboard and publisher after interactive login", async () => {
  const { browser, page } = profile();
  browser.pages.mockReturnValueOnce([]);
  await signIn(dir, " Test studio ");
  expect(launch).toHaveBeenCalledWith(
    join(dir, "Chrome"),
    expect.objectContaining({ headless: false }),
  );
  expect(browser.newPage).toHaveBeenCalledOnce();
  const matches = page.waitForURL.mock.calls[0]?.[0];
  expect(matches(new URL("https://login.live.com/"))).toBe(false);
  expect(matches(new URL(entry))).toBe(true);
  expect(readSettings(dir)).toEqual({ url: entry, publisher: "Test studio" });
  expect(browser.close).toHaveBeenCalledOnce();
});

it("revalidates the final URL before writing a session file", async () => {
  const { browser, page } = profile();
  page.url.mockReturnValue(`${entry}?token=synthetic`);
  await expect(signIn(dir, "Test studio")).rejects.toThrow("AUTH_REQUIRED");
  expect(existsSync(join(dir, "listing.json"))).toBe(false);
  expect(browser.close).not.toHaveBeenCalled();
  expect(browser.waitForEvent).toHaveBeenCalledOnce();
});

it.each([" ", "other\npublisher", "a".repeat(201)])(
  "rejects malformed publisher data before launch (%#)",
  async (publisher) => {
    saved(publisher);
    await expect(useSession(dir, vi.fn())).rejects.toThrow("AUTH_REQUIRED");
    expect(launch).not.toHaveBeenCalled();
  },
);

it("opens the stored listing headlessly and closes the context even when the task fails", async () => {
  const { browser, page, navigate } = profile();
  saved();
  const task = vi.fn(async () => {
    throw Error("CHECK_REQUIRED");
  });
  await expect(useSession(dir, task)).rejects.toThrow("CHECK_REQUIRED");
  expect(launch).toHaveBeenCalledWith(
    join(dir, "Chrome"),
    expect.objectContaining({ headless: true, serviceWorkers: "block" }),
  );
  expect(page.goto).toHaveBeenCalledWith(entry, {
    waitUntil: "domcontentloaded",
  });
  expect(navigate(entry).continue).toHaveBeenCalledOnce();
  expect(
    navigate("https://assets.example.test/icon.png", false).continue,
  ).toHaveBeenCalledOnce();
  expect(task).toHaveBeenCalledExactlyOnceWith(
    page,
    "Test studio",
    expect.any(AbortSignal),
  );
  expect(browser.close).toHaveBeenCalledOnce();
});

it.each([
  "https://login.live.com/",
  "https://partner.microsoft.com/other",
  `${entry}/signin`,
])("blocks a challenge before running any work on %s", async (target) => {
  const { browser, page, navigate } = profile();
  saved();
  const task = vi.fn();
  let blocked: ReturnType<typeof navigate> | undefined;
  page.goto.mockImplementation(() => {
    blocked = navigate(target);
  });
  await expect(useSession(dir, task)).rejects.toThrow("AUTH_REQUIRED");
  expect(browser.route).toHaveBeenCalledWith("**/*", expect.any(Function));
  expect(blocked?.abort).toHaveBeenCalledOnce();
  expect(blocked?.continue).not.toHaveBeenCalled();
  expect(task).not.toHaveBeenCalled();
  expect(browser.close).toHaveBeenCalledOnce();
});

it("dismisses an unexpected dialog and withholds success even after the task completes", async () => {
  const { browser, page } = profile();
  saved();
  const dismiss = vi.fn(async () => {});
  await expect(
    useSession(dir, async () => {
      await page.on.mock.calls[0]?.[1]({ dismiss });
    }),
  ).rejects.toThrow("AUTH_REQUIRED");
  expect(dismiss).toHaveBeenCalledOnce();
  expect(page.on).toHaveBeenCalledWith("dialog", expect.any(Function));
  expect(browser.close).toHaveBeenCalledOnce();
});

it.each([401, 503])(
  "preserves only the visible window on HTTP %i without starting work or switching modes",
  async (status) => {
    saved();
    for (const run of [
      useSession,
      (root: string, task: () => Promise<void>) =>
        signIn(root, "Test studio", task),
    ]) {
      const { browser, page } = profile();
      const task = vi.fn(async () => {});
      page.goto.mockResolvedValue({ status: () => status });
      await expect(run(dir, task)).rejects.toThrow("AUTH_REQUIRED");
      expect(task).not.toHaveBeenCalled();
      expect(browser.close).toHaveBeenCalledTimes(run === useSession ? 1 : 0);
      expect(browser.waitForEvent).toHaveBeenCalledTimes(
        run === useSession ? 0 : 1,
      );
      expect(readSettings(dir)).toEqual({
        url: entry,
        publisher: "Test studio",
      });
    }
    expect(launch).toHaveBeenCalledTimes(2);
  },
);

it("opens one background page in an empty context and stops on an unexpected popup", async () => {
  const { browser, page } = profile();
  saved();
  browser.pages.mockReturnValue([]);
  const popup = { close: vi.fn(async () => {}) };
  const inspect = vi.fn();
  page.goto.mockImplementation(() => {
    const listener = page.on.mock.calls.find(
      ([event]) => event === "popup",
    )?.[1];
    listener(popup);
  });
  await expect(useSession(dir, inspect)).rejects.toThrow("AUTH_REQUIRED");
  expect(browser.newPage).toHaveBeenCalledOnce();
  expect(popup.close).toHaveBeenCalledOnce();
  expect(page.close).toHaveBeenCalledOnce();
  expect(browser.close).toHaveBeenCalledOnce();
  expect(inspect).not.toHaveBeenCalled();
  expect(launch).toHaveBeenCalledOnce();
});

it("stops work if an authentication redirect interrupts the current action", async () => {
  const { browser, page, navigate } = profile();
  saved();
  const action = vi.fn(async () => {
    navigate("https://login.live.com/");
    throw Error("Navigation interrupted at private URL");
  });
  await expect(useSession(dir, action)).rejects.toThrow("AUTH_REQUIRED");
  expect(action).toHaveBeenCalledOnce();
  expect(page.close).toHaveBeenCalledOnce();
  expect(browser.close).toHaveBeenCalledOnce();
});
