import { BROWSER_TARGETS } from "../src/shared/constants.ts";

export type BrowserTarget = (typeof BROWSER_TARGETS)[number];

export function browserTarget(value: string | undefined): BrowserTarget {
  const target = BROWSER_TARGETS.find((browser) => browser === value);
  if (!target) throw new Error(`Unknown browser: ${value}`);
  return target;
}
