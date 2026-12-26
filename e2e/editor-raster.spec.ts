import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { TARGET_URL } from "../src/shared/constants.ts";
import { createEditorDrawRequest } from "../src/skindex-editor/request.ts";
import { drawInPage } from "../src/skindex-editor/transaction.ts";
import { snapshot } from "./fixtures/extension.ts";

const fixture = readFileSync(
  new URL("./fixtures/editor.html", import.meta.url),
  "utf8",
);
const request = (pixel: string) => {
  const result = createEditorDrawRequest(
    Array.from({ length: 8 }, () => Array(8).fill(pixel)),
  );
  if (!result.ok) throw new Error("Invalid test matrix");
  return result.value;
};

// Intercept before navigation and fail closed at the transport, including for
// requests outside the harness. Firefox refuses HTTPS routes in offline mode
// before the interceptor runs, so switch it offline after the local response.
test.use({ proxy: { server: "http://127.0.0.1:1" }, serviceWorkers: "block" });
test("native editor commits an opaque matrix and rolls back lost low-alpha bytes", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  await context.route("**/*", (route) => {
    const call = route.request();
    requests.push(`${call.method()} ${call.url()}`);
    return call.url() === TARGET_URL && call.method() === "GET"
      ? route.fulfill({ contentType: "text/html", body: fixture })
      : route.abort();
  });
  await page.goto(TARGET_URL);
  await context.setOffline(true);
  const original = await snapshot(page);
  expect(await page.evaluate(drawInPage, request("#123456FF"))).toEqual({
    status: "applied",
  });
  const drawn = await snapshot(page);
  expect(drawn).toMatchObject({
    pixel: [18, 52, 86, 255],
    grid: original.grid,
    canvasStep: 1,
    presetsStep: 1,
    shared: true,
    history: [original.canvas, drawn.canvas],
    counters: { push: 1, writes: 1, save: 0 },
  });
  expect(await page.evaluate(drawInPage, request("#01FF8001"))).toEqual({
    status: "draw-failed-rolled-back",
  });
  expect(await snapshot(page)).toEqual({
    ...drawn,
    counters: { push: 2, writes: 3, save: 0 },
  });
  expect(requests).toEqual([`GET ${TARGET_URL}`]);
});
