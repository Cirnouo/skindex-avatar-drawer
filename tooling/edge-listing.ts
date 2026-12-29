import { createHash } from "node:crypto";

export const description = `將 Minecraft 造型的頭像繪製到 Skindex 頭像編輯器。

在 Skindex Avatar Maker 頁面開啟擴充功能，選擇或拖入一張 64 × 64 的靜態 PNG 造型圖（最大 5 MiB）。擴充功能會合併頭部和外層，讓你先預覽 8 × 8 的頭像。

預覽區會顯示合成後的 8 × 8 頭像。想換一張造型圖時，按一下預覽頭像即可重新選擇，也可以直接拖入另一張 PNG 圖片。

按一下「繪製到畫布」後，你仍可在網頁上繼續編輯或復原。滿意後，請自行按一下網頁上的 Save 儲存頭像。

圖片只在本機處理。擴充功能不會上傳圖片，也不會替你儲存頭像。`;

export type ReviewSource = {
  edge: number;
  artwork: number;
  tagSha: string;
  operationId: string;
  report: string;
};
export type ListingReview = {
  source: ReviewSource;
  initialize: boolean;
  reviewedDraft?: string;
  preview: (state: string, digest: string) => void;
};
export type TextState = "empty" | "matches" | "conflict" | "unavailable";

export function listingState(
  missing: boolean,
  text: TextState,
  before: string[],
  wanted: string[],
) {
  if (missing) return "MISSING";
  if (text === "conflict" || text === "unavailable") return "CONFLICT";
  if (
    (before.length === wanted.length || before.length === wanted.length + 1) &&
    before.every(Boolean) &&
    text === "matches"
  )
    return "EXISTING";
  if (before.length !== wanted.length) return "CONFLICT";
  if (before.some((sha, i) => sha && sha !== wanted[i])) return "CONFLICT";
  return before.every((sha) => !sha) && text === "empty" ? "EMPTY" : "PARTIAL";
}

// The public review token includes the exact change and the observed draft.
// Never log live text, cookies, the dashboard URL or signed image URLs.
export function draftDigest(
  source: ReviewSource,
  productId: string,
  publisher: string,
  version: string,
  plan: readonly {
    locale: string;
    fields: string;
    before: string[];
    files: readonly { sha256: string }[];
    text: TextState;
    missing: boolean;
  }[],
) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        source,
        productId,
        publisher,
        version,
        description,
        listings: plan.map(
          ({ locale, fields, before, files, text, missing }) => ({
            locale,
            fields,
            before,
            target: files.map((file) => file.sha256),
            text,
            missing,
          }),
        ),
      }),
    )
    .digest("hex");
}
