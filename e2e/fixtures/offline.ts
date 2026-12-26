import type { Page } from "@playwright/test";
import { build } from "vite";

export async function browserBundle(
  browserName: string,
  entry: string,
  name: string,
) {
  const bundle = await build({
    configFile: false,
    define: {
      "import.meta.env.FIREFOX": JSON.stringify(browserName === "firefox"),
    },
    logLevel: "silent",
    build: {
      write: false,
      minify: false,
      lib: { entry, formats: ["iife"], name },
    },
  });
  const output = Array.isArray(bundle) ? bundle[0] : bundle;
  if (!output || !("output" in output))
    throw new Error("Expected browser bundle");
  const script = output.output.find((entry) => entry.type === "chunk");
  if (script?.type !== "chunk")
    throw new Error("Missing browser adapter bundle");
  return script.code;
}

export async function offlinePage(page: Page, script: string) {
  // Match the secure context of an extension page, without a live origin.
  await page.context().setOffline(true);
  await page.goto(new URL("./blank.html", import.meta.url).href);
  await page.addScriptTag({ content: script });
}
