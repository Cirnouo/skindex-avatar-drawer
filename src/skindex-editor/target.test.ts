import { describe, expect, it } from "vitest";
import { isTargetPage } from "./target.ts";

describe("target page", () => {
  it.each([
    "https://www.minecraftskins.com/avatar-maker/",
    "https://www.minecraftskins.com/avatar-maker",
    "https://www.minecraftskins.com/avatar-maker///?x=1#preview",
    "https://www.minecraftskins.com:443/avatar-maker/?x=1#preview",
  ])("accepts the exact origin/path with optional suffix: %s", (url) => {
    expect(isTargetPage(url)).toBe(true);
  });
  it.each([
    undefined,
    null,
    4,
    "",
    "not a url",
    "/avatar-maker/",
    "http://www.minecraftskins.com/avatar-maker/",
    "https://minecraftskins.com/avatar-maker/",
    "https://evil.www.minecraftskins.com/avatar-maker/",
    "https://www.minecraftskins.com.evil/avatar-maker/",
    "https://www.minecraftskins.com:444/avatar-maker/",
    "https://user:pass@www.minecraftskins.com/avatar-maker/",
    "https://www.minecraftskins.com/avatar-maker/extra",
    "https://www.minecraftskins.com/Avatar-maker/",
    "https://www.minecraftskins.com/avatar%2Dmaker/",
    "https://www.minecraftskins.com/skin-editor/",
  ])("rejects a non-target URL: %s", (url) => {
    expect(isTargetPage(url)).toBe(false);
  });
});
