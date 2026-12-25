import { PAGE_CONTRACT } from "../shared/constants.ts";

export function isTargetPage(value: unknown): boolean {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === PAGE_CONTRACT.target.protocol &&
      url.host === PAGE_CONTRACT.target.hostname &&
      url.username === "" &&
      url.password === "" &&
      url.pathname.replace(/\/+$/, "") === PAGE_CONTRACT.target.pathname
    );
  } catch {
    return false;
  }
}
