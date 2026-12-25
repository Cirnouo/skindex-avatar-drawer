import { describe, expect, it } from "vitest";
import { PAGE_CONTRACT } from "../shared/constants.ts";
import { createEditorDrawRequest } from "./request.ts";

function matrix() {
  return Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => "#12345680"),
  );
}

describe("draw request", () => {
  it("flattens row-major RGBA into a fresh JSON-only request", () => {
    const input = matrix();
    (input[0] as string[])[1] = "#FFFFFFFF";
    (input[1] as string[])[0] = "#00000000";
    const result = createEditorDrawRequest(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.pixels).toHaveLength(64);
    expect(result.value.pixels[0]).toEqual([18, 52, 86, 128]);
    expect(result.value.pixels[1]).toEqual([255, 255, 255, 255]);
    expect(result.value.pixels[8]).toEqual([0, 0, 0, 0]);
    expect(result.value.contract).toEqual(PAGE_CONTRACT);
    expect(JSON.parse(JSON.stringify(result.value))).toEqual(result.value);
    (input[0] as string[])[0] = "#FFFFFFFF";
    expect(result.value.pixels[0]).toEqual([18, 52, 86, 128]);
  });
  it.each(
    [
      null,
      undefined,
      {},
      [],
      new Uint8Array(64),
      Array(8),
      Array(8).fill(Array(7).fill("#12345680")),
      Array(8).fill(Array(8).fill("#123456")),
      Array(8).fill(Array(8).fill("#abcdefFF")),
      Array(8).fill(Array(8).fill([1, 2, 3, 4])),
    ].map((input) => ({ input })),
  )("rejects malformed matrices before any injection: %j", ({ input }) => {
    expect(createEditorDrawRequest(input)).toEqual({
      ok: false,
      error: "invalid-matrix",
    });
  });
});
