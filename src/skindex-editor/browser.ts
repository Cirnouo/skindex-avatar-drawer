import { browser } from "wxt/browser";
import { createEditorAdapter } from "./adapter.ts";

export const editor = createEditorAdapter(browser);
