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
import { chromium, type Page } from "@playwright/test";
import { product } from "./edge-update.ts";
import { refuseLink } from "./package.ts";
import { object } from "./release-source.ts";

const partner = "https://partner.microsoft.com";
const root = "/dashboard/microsoftedge/";
const auth = () => new Error("AUTH_REQUIRED");

export function validateEntry(value: string, id: string) {
  const url = new URL(value);
  const path = url.pathname.toLowerCase();
  const ids = path
    .split("/")
    .filter((part) =>
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(part),
    );
  if (
    url.origin !== partner ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !path.startsWith(root) ||
    !/^\/[a-z0-9/_-]+$/.test(path) ||
    ids.length !== 1 ||
    ids[0] !== id ||
    url.href !== value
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
  if (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep))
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

// The maintainer alone operates login. Do not inspect identity-provider forms
// or switch to another account. Only retain the chosen product dashboard URL.
export async function signIn(dir: string, publisher: string) {
  const name = publisherName(publisher);
  const browser = await chromium.launchPersistentContext(
    join(dir, "Chrome"),
    loginOptions(),
  );
  try {
    const page = browser.pages()[0] ?? (await browser.newPage());
    await page.goto(partner + root + "public/login", {
      waitUntil: "domcontentloaded",
    });
    await page.waitForURL(
      (url) => {
        try {
          return Boolean(validateEntry(url.href, product));
        } catch {
          return false;
        }
      },
      { timeout: 10 * 60 * 1000, waitUntil: "domcontentloaded" },
    );
    const entry = validateEntry(page.url(), product);
    const target = join(dir, "listing.json");
    refuseLink(target);
    writeFileSync(target, JSON.stringify({ url: entry, publisher: name }), {
      mode: 0o600,
    });
  } finally {
    await browser.close();
  }
}

export async function useSession(
  dir: string,
  task: (page: Page, publisher: string) => Promise<void>,
) {
  const { url, publisher } = readSettings(dir);
  const browser = await chromium.launchPersistentContext(
    join(dir, "Chrome"),
    backgroundOptions(),
  );
  let challenged = false;
  try {
    const page = browser.pages()[0] ?? (await browser.newPage());
    page.setDefaultTimeout(12000);
    page.on("dialog", async (dialog) => {
      challenged = true;
      await dialog.dismiss().catch(() => {});
    });
    await browser.route("**/*", (route) => {
      const request = route.request(),
        target = new URL(request.url());
      if (
        request.isNavigationRequest() &&
        (target.origin !== partner ||
          !target.pathname.toLowerCase().startsWith(root) ||
          /\/(login|signin|auth)(\/|$)/i.test(target.pathname))
      ) {
        challenged = true;
        return route.abort();
      }
      return route.continue();
    });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    if (challenged) throw auth();
    await task(page, publisher);
    if (challenged) throw auth();
  } catch (err) {
    if (challenged) throw auth();
    throw err;
  } finally {
    await browser.close();
  }
}

export function reportFailure(error: unknown) {
  const reason =
    error instanceof Error && error.message === "AUTH_REQUIRED"
      ? "AUTH_REQUIRED"
      : "CHECK_REQUIRED";
  console.error(reason);
  process.exitCode = 1;
}
