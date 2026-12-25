import type { AppErrorCode } from "../shared/types.ts";

export type ConversionResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly error: AppErrorCode;
      readonly dimensions?: { readonly width: number; readonly height: number };
    };
