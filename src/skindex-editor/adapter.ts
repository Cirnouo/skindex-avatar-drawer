import type {
  AppErrorCode,
  EditorDrawRequest,
  EditorDrawResult,
  SaveReminder,
} from "../shared/types.ts";
import { createEditorDrawRequest } from "./request.ts";
import { isTargetPage } from "./target.ts";
import { drawInPage } from "./transaction.ts";

export type EditorOperation<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: AppErrorCode };
export type EditorBrowser = {
  tabs: {
    query(options: {
      active: true;
      currentWindow: true;
    }): Promise<{ id?: number; url?: string }[]>;
  };
  scripting: {
    executeScript(options: {
      target: { tabId: number };
      world: "MAIN";
      func: typeof drawInPage;
      args: [EditorDrawRequest];
    }): Promise<{ frameId: number; result?: unknown }[]>;
  };
};
export function createEditorAdapter(api: EditorBrowser) {
  let drawing = false;
  async function activeTab(): Promise<
    EditorOperation<{ id: number; url: unknown }>
  > {
    try {
      const tabs = await api.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (
        tabs.length !== 1 ||
        !tab ||
        !Number.isInteger(tab.id) ||
        (tab.id ?? -1) < 0
      ) {
        return { ok: false, error: "tab-unavailable" };
      }
      return { ok: true, value: { id: tab.id as number, url: tab.url } };
    } catch {
      return { ok: false, error: "tab-unavailable" };
    }
  }
  return {
    async checkTarget(): Promise<EditorOperation<boolean>> {
      const tab = await activeTab();
      return tab.ok ? { ok: true, value: isTargetPage(tab.value.url) } : tab;
    },
    draw(
      matrix: unknown,
      reminder?: SaveReminder,
    ): Promise<EditorOperation<EditorDrawResult>> {
      const request = createEditorDrawRequest(matrix, reminder);
      if (!request.ok) return Promise.resolve(request);
      if (drawing)
        return Promise.resolve({ ok: false, error: "script-failed" });
      drawing = true;
      // Reject overlapping clicks: each applied result belongs to exactly the
      // matrix supplied by that caller, and no later draw is queued implicitly.
      const operation = Promise.resolve().then(
        async (): Promise<EditorOperation<EditorDrawResult>> => {
          const tab = await activeTab();
          if (!tab.ok) return tab;
          if (!isTargetPage(tab.value.url))
            return { ok: true, value: { status: "unsupported-page" } };
          try {
            const results = await api.scripting.executeScript({
              target: { tabId: tab.value.id },
              world: "MAIN",
              func: drawInPage,
              args: [request.value],
            });
            const result = results[0];
            if (results.length !== 1 || result?.frameId !== 0)
              return { ok: false, error: "script-failed" };
            const payload = result.result;
            const status =
              payload && typeof payload === "object" && "status" in payload
                ? payload.status
                : undefined;
            switch (status) {
              case "applied":
              case "unsupported-page":
              case "contract-mismatch":
              case "draw-failed-rolled-back":
              case "rollback-failed":
                return { ok: true, value: { status } };
              default:
                return { ok: false, error: "script-failed" };
            }
          } catch {
            return { ok: false, error: "script-failed" };
          }
        },
      );
      return operation.finally(() => {
        drawing = false;
      });
    },
  };
}
