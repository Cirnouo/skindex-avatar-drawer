import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import {
  type BrowserContext,
  chromium,
  type Dialog,
  type Page,
  type Request,
  type Route,
} from "@playwright/test";
import { product } from "./edge-update.ts";
import { refuseLink } from "./package.ts";
import { object } from "./release-source.ts";

const partner = "https://partner.microsoft.com";
const root = "/dashboard/microsoftedge/";
const auth = () => new Error("AUTH_REQUIRED");

export function validateEntry(value: string, id: string) {
  const url = new URL(value);
  const segments = url.pathname
    .toLowerCase()
    .replace(/^\/[a-z]{2}-[a-z]{2}(?=\/dashboard\/)/, "");
  if (
    url.origin !== partner ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    ![
      `${root}${id}/overview`,
      `${root}extensions/${id}/overview`,
      `${root}${id}/packages/dashboard`,
    ].includes(segments) ||
    url.href !== value ||
    value.endsWith("?") ||
    value.endsWith("#")
  )
    throw auth();
  return value;
}

export function checkHost(platform: string, env: NodeJS.ProcessEnv) {
  if (
    platform !== "win32" ||
    env.CI ||
    env.GITHUB_ACTIONS ||
    env.PWDEBUG ||
    env.DEBUG ||
    env.NODE_DEBUG ||
    env.PLAYWRIGHT_BROWSERS_PATH === "0"
  )
    throw Error("A private Windows session is required");
}
export function localProfile(base: string) {
  if (!base || !isAbsolute(base) || !refuseLink(base)?.isDirectory())
    throw auth();
  const dir = join(realpathSync(base), "SkindexAvatarDrawer-Edge");
  const rel = relative(realpathSync(process.cwd()), dir);
  if (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${sep}`))
    throw auth();
  if (!refuseLink(dir)) mkdirSync(dir, { mode: 0o700 });
  if (!refuseLink(dir)?.isDirectory() || realpathSync(dir) !== resolve(dir))
    throw auth();
  const browser = refuseLink(join(dir, "Chrome"));
  if (browser && !browser.isDirectory()) throw auth();
  return dir;
}
export async function withProfileLock<T>(dir: string, run: () => Promise<T>) {
  const lock = join(dir, "busy");
  const fd = openSync(lock, "wx", 0o600);
  try {
    return await run();
  } finally {
    closeSync(fd);
    unlinkSync(lock);
  }
}
function publisherName(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 200 ||
    /[\r\n]/.test(value)
  )
    throw auth();
  return value.trim();
}
export function readSettings(dir: string) {
  try {
    const file = join(dir, "listing.json");
    if (
      !refuseLink(file)?.isFile() ||
      !refuseLink(join(dir, "Chrome"))?.isDirectory()
    )
      throw auth();
    const settings = object(JSON.parse(readFileSync(file, "utf8")));
    return {
      url: validateEntry(String(settings.url), product),
      publisher: publisherName(settings.publisher),
    };
  } catch {
    throw auth();
  }
}
const common = {
  channel: "chrome",
  chromiumSandbox: true,
  acceptDownloads: false,
  timeout: 30000,
};
export function loginOptions() {
  return {
    ...common,
    headless: false,
    ignoreDefaultArgs: ["--disable-extensions"],
  };
}
export function backgroundOptions() {
  return {
    ...common,
    headless: true,
    serviceWorkers: "block" as const,
    permissions: [],
    args: [
      "--disable-notifications",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
    ],
  };
}

// Microsoft may return a fresh login to the Edge product list. Never follow
// a lookalike or an arbitrary destination supplied by the page.
function products(url: URL) {
  return (
    url.origin === partner &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    /^\/(?:[a-z]{2}-[a-z]{2}\/)?dashboard\/microsoftedge(?:\/(?:overview|extensions|products))?\/?$/i.test(
      url.pathname,
    )
  );
}
async function selectProduct(page: Page) {
  const list = new URL(page.url());
  if (!products(list)) return;
  const named = page.getByRole("link", {
    name: "Skindex Avatar Drawer",
    exact: true,
  });
  // The accessible name can include a localized status beside the title.
  const title = page.locator("a[href]").filter({
    hasText: /^\s*Skindex Avatar Drawer\s*$/,
  });
  const item = named.or(title).filter({ visible: true });
  await item.waitFor({ state: "visible", timeout: 30000 });
  if ((await item.count()) !== 1) throw auth();
  const href = await item.getAttribute("href");
  if (!href || page.url() !== list.href) throw auth();
  const url = validateEntry(new URL(href, list).href, product);
  const response = await page.goto(url, { waitUntil: "domcontentloaded" });
  if (response?.status() === 403) throw Error("ACCESS_DENIED");
  if (response && response.status() >= 400) throw auth();
}

// The maintainer alone operates login. Do not inspect identity-provider forms
// or switch to another account. Only retain the chosen product dashboard URL.
type SessionTask = (
  page: Page,
  publisher: string,
  signal: AbortSignal,
) => Promise<void>;

function onlyDashboard(browser: BrowserContext, page: Page) {
  const tabs = browser.pages();
  return tabs.length === 1 && tabs[0] === page;
}

export async function signIn(
  dir: string,
  publisher: string,
  inspect?: SessionTask,
) {
  const name = publisherName(publisher);
  const target = join(dir, "listing.json");
  const prior = refuseLink(target) ? readSettings(dir) : undefined;
  if (prior && prior.publisher !== name) throw auth();
  const browser = await chromium.launchPersistentContext(join(dir, "Chrome"), {
    ...loginOptions(),
    args: inspect ? ["--start-minimized", "--disable-notifications"] : [],
  });
  let completed = false;
  try {
    const tabs = browser.pages();
    if (tabs.length > 1) throw auth();
    const page = tabs[0] ?? (await browser.newPage());
    const dashboard =
      prior?.url ?? `${partner}${root}${product}/packages/dashboard`;
    const response = await page.goto(dashboard, {
      waitUntil: "domcontentloaded",
    });
    if (response?.status() === 403) throw Error("ACCESS_DENIED");
    if (response && response.status() >= 400) throw auth();
    if (page.url() !== dashboard)
      console.log(
        "Open the dedicated Chrome window to finish Microsoft sign-in.",
      );
    await page.waitForURL(
      (url) => {
        try {
          return products(url) || Boolean(validateEntry(url.href, product));
        } catch {
          return false;
        }
      },
      { timeout: 10 * 60 * 1000, waitUntil: "domcontentloaded" },
    );
    await selectProduct(page);
    const entry = validateEntry(page.url(), product);
    if (!onlyDashboard(browser, page)) throw auth();
    refuseLink(target);
    writeFileSync(target, JSON.stringify({ url: entry, publisher: name }), {
      mode: 0o600,
    });
    if (inspect) await guardDashboard(browser, page, name, inspect);
    if (!onlyDashboard(browser, page)) throw auth();
    completed = true;
  } finally {
    if (!browser.isClosed()) {
      if (completed) await browser.close();
      else {
        // Keep the profile lock until the entire window has been released.
        console.error(
          "Automation stopped. Inspect the dedicated Chrome window, then close it to release the profile.",
        );
        await browser.waitForEvent("close", { timeout: 0 });
      }
    }
  }
}

export async function useSession(dir: string, task: SessionTask) {
  const { url, publisher } = readSettings(dir);
  const browser = await chromium.launchPersistentContext(
    join(dir, "Chrome"),
    backgroundOptions(),
  );
  try {
    const page = browser.pages()[0] ?? (await browser.newPage());
    await guardDashboard(browser, page, publisher, task, url);
  } finally {
    await browser.close();
  }
}

function isDashboardChild(request: Request, page: Page) {
  try {
    const frame = request.frame();
    return (
      frame.page() === page &&
      !frame.isDetached() &&
      Boolean(frame.parentFrame())
    );
  } catch {
    // Playwright can receive a navigation before its frame exists.
    return false;
  }
}

export async function guardDashboard(
  browser: BrowserContext,
  page: Page,
  publisher: string,
  task: SessionTask,
  url?: string,
) {
  // A supplied entry URL belongs to a headless session. A visible dashboard
  // has already been opened by signIn and is also the maintainer's workspace.
  const interactive = url === undefined;
  const controller = new AbortController();
  const { signal } = controller;
  const stop = () => {
    if (signal.aborted) return;
    controller.abort(auth());
    if (!interactive) void page.close().catch(() => {});
  };
  const dialog = async (event: Dialog) => {
    stop();
    await event.dismiss().catch(() => {});
  };
  const popup = (tab: Page) => {
    stop();
    if (!interactive) void tab.close().catch(() => {});
  };
  const intercept = (route: Route) => {
    if (signal.aborted) return route.abort();
    const request = route.request();
    if (request.isNavigationRequest()) {
      const target = new URL(request.url());
      if (
        target.origin !== partner ||
        !/^\/(?:[a-z]{2}-[a-z]{2}\/)?dashboard\/microsoftedge\//i.test(
          target.pathname,
        ) ||
        /\/(login|signin|auth)(\/|$)/i.test(target.pathname)
      ) {
        if (!isDashboardChild(request, page)) stop();
        return route.abort();
      }
    }
    return route.continue();
  };
  try {
    page.setDefaultTimeout(12000);
    page.on("dialog", dialog);
    page.on("popup", popup);
    if (interactive) {
      browser.on("page", stop);
      page.on("close", stop);
    }
    await browser.route("**/*", intercept);
    if (interactive && !onlyDashboard(browser, page)) stop();
    if (url) {
      const response = await page.goto(url, { waitUntil: "domcontentloaded" });
      if (response?.status() === 403) throw Error("ACCESS_DENIED");
      if (response && response.status() >= 400) throw auth();
    }
    validateEntry(page.url(), product);
    signal.throwIfAborted();
    await task(page, publisher, signal);
    signal.throwIfAborted();
  } catch (err) {
    signal.throwIfAborted();
    throw err;
  } finally {
    page.off("dialog", dialog);
    page.off("popup", popup);
    if (interactive) {
      browser.off("page", stop);
      page.off("close", stop);
    }
    if (!browser.isClosed()) await browser.unroute("**/*", intercept);
  }
}

export function reportFailure(error: unknown) {
  const reason =
    error instanceof Error &&
    ["AUTH_REQUIRED", "ACCESS_DENIED", "REVIEW_REQUIRED"].includes(
      error.message,
    )
      ? error.message
      : "CHECK_REQUIRED";
  console.error(reason);
  process.exitCode = 1;
}
