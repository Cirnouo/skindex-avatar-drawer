import { describe, expect, it } from "vitest";
import { AVATAR_SIZE } from "../shared/constants.ts";
import {
  createAvatarMatrix,
  createHexRgba,
  createRgbaPixel,
} from "./values.ts";

describe("validated conversion values", () => {
  it("accepts integer RGBA endpoints and canonicalizes transparent RGB", () => {
    expect(createRgbaPixel([0, 255, 42, 128])).toEqual({
      ok: true,
      value: [0, 255, 42, 128],
    });
    expect(createRgbaPixel([23, 255, 42, 0])).toEqual({
      ok: true,
      value: [0, 0, 0, 0],
    });
  });
  it.each([
    null,
    [],
    [0, 0, 0],
    [0, 0, 0, 0, 0],
    [-1, 0, 0, 255],
    [256, 0, 0, 255],
    [0.5, 0, 0, 255],
    [NaN, 0, 0, 255],
    [0, 0, 0, Infinity],
    ["0", 0, 0, 255],
    new Array(4),
  ])("rejects malformed pixel %j", (value) => {
    expect(createRgbaPixel(value)).toEqual({
      ok: false,
      error: "invalid-pixel",
    });
  });
  it("validates uppercase hex and canonicalizes alpha-zero RGB", () => {
    expect(createHexRgba("#AB09FF80")).toEqual({
      ok: true,
      value: "#AB09FF80",
    });
    expect(createHexRgba("#ABCDEF00")).toEqual({
      ok: true,
      value: "#00000000",
    });
  });
  it.each([
    null,
    "#ab09ff80",
    "AB09FF80",
    "#ABCDEF",
    "#ABCDEF000",
    "#GG000000",
    "#00000000\n",
  ])("rejects noncanonical hex %j", (value) => {
    expect(createHexRgba(value)).toEqual({ ok: false, error: "invalid-pixel" });
  });
  it("copies and freezes a strict row-major eight by eight matrix", () => {
    const rows = Array.from({ length: AVATAR_SIZE }, (_, y) =>
      Array.from({ length: AVATAR_SIZE }, (_, x) => `#0${x}0${y}00FF`),
    );
    const result = createAvatarMatrix(rows);
    expect(result).toEqual({ ok: true, value: rows });
    if (!result.ok) throw new Error("Expected matrix");
    if (!rows[0]) throw new Error("Missing first row");
    rows[0][0] = "#FFFFFFFF";
    expect(result.value[0][0]).toBe("#000000FF");
    expect(result.value[7][6]).toBe("#060700FF");
    expect(Object.isFrozen(result.value)).toBe(true);
    expect(Object.isFrozen(result.value[0])).toBe(true);
  });
  it.each([
    null,
    [],
    new Array(8),
    Array(7).fill(Array(8).fill("#000000FF")),
    Array(9).fill(Array(8).fill("#000000FF")),
    Array(8).fill(Array(7).fill("#000000FF")),
    Array(8).fill(Array(9).fill("#000000FF")),
    Array(8).fill(new Array(8)),
    Array(8).fill(Array(8).fill("#zz000000")),
  ])("rejects malformed matrix %j", (value) => {
    expect(createAvatarMatrix(value)).toEqual({
      ok: false,
      error: "invalid-matrix",
    });
  });
});
