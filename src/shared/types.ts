import type { APP_ERROR_CODES, LOCALES, PAGE_CONTRACT } from "./constants.ts";

/** Each channel is validated as an integer in 0..255 by domain constructors. */
export type RgbaPixel = readonly [number, number, number, number];
export type HexRgba = string & { readonly __hexRgba: unique symbol };
export type Eight<T> = readonly [T, T, T, T, T, T, T, T];
export type AvatarMatrix = Eight<Eight<HexRgba>>;
export type LanguagePreference = "auto" | ResolvedLocale;
export type ResolvedLocale = (typeof LOCALES)[number];
export type ResolvedTheme = "light" | "dark";
export type AppErrorCode = (typeof APP_ERROR_CODES)[number];
export type PageContract = typeof PAGE_CONTRACT;
export interface SaveReminder {
  readonly language: ResolvedLocale;
  readonly save: string;
  readonly canvas: string;
}
/** Runtime validation requires exactly 64 pixels before injection. */
export interface EditorDrawRequest {
  readonly pixels: readonly RgbaPixel[];
  readonly contract: PageContract;
  readonly reminder?: SaveReminder;
}
export type EditorDrawResult =
  | { readonly status: "applied" }
  | { readonly status: "unsupported-page" }
  | { readonly status: "contract-mismatch" }
  | { readonly status: "draw-failed-rolled-back" }
  | { readonly status: "rollback-failed" };
export type PopupState =
  | "checking-page"
  | "unavailable"
  | "empty"
  | "decoding"
  | "ready"
  | "drawing"
  | "applied"
  | "error";
