import { describe, expect, it } from "vitest";
import { chunk, PNG_LAYOUT_CASES, png } from "../../e2e/fixtures/png.ts";
import { PNG_SIGNATURE } from "../shared/constants.ts";
import { filteredDataLength, validatePng } from "./png.ts";

const sample = png();
const header = sample.subarray(8, 33);
const data = sample.subarray(33, -12);
const end = sample.subarray(-12);
const assemble = (...chunks: Buffer[]) =>
  Buffer.concat([Buffer.from(PNG_SIGNATURE), ...chunks]);

describe("exact filtered PNG layout", () => {
  it.each(PNG_LAYOUT_CASES)(
    "counts static color %s depth %s",
    (colorType, bitDepth, plain, adam) => {
      expect(
        filteredDataLength({
          width: 64,
          height: 64,
          colorType,
          bitDepth,
          interlace: 0,
        }),
      ).toBe(plain);
      expect(
        filteredDataLength({
          width: 64,
          height: 64,
          colorType,
          bitDepth,
          interlace: 1,
        }),
      ).toBe(adam);
    },
  );
  it.each([
    [1, 1, 1, 2], // Only Adam7's first pass has any pixels.
    [1, 1, 8, 2],
    [1, 2, 1, 4], // Skip passes with zero columns even if rows exist.
    [2, 1, 1, 4], // Skip passes with zero rows even if columns exist.
    [3, 5, 1, 20], // Ten nonempty pass rows, each one packed data byte.
    [3, 5, 4, 22], // Two two-byte rows plus eight one-byte rows.
  ])(
    "rounds packed and sparse Adam7 layout %s x %s at depth %s",
    (width, height, bitDepth, expected) => {
      expect(
        filteredDataLength({
          width,
          height,
          colorType: 0,
          bitDepth,
          interlace: 1,
        }),
      ).toBe(expected);
    },
  );
});

describe("complete PNG container validation", () => {
  it("accepts contiguous image chunks and ancillary data", () => {
    expect(validatePng(sample).ok).toBe(true);
    expect(
      validatePng(
        assemble(header, chunk("tEXt", Buffer.from("Key\0value")), data, end),
      ).ok,
    ).toBe(true);
    expect(
      validatePng(assemble(header, data, chunk("IDAT", Buffer.alloc(0)), end))
        .ok,
    ).toBe(true);
    expect(
      validatePng(
        assemble(header, chunk("PLTE", Buffer.from([1, 2, 3])), data, end),
      ).ok,
    ).toBe(true);
  });
  it.each([
    ["missing header", assemble(data, end)],
    ["duplicate header", assemble(header, header, data, end)],
    ["short header", assemble(chunk("IHDR", Buffer.alloc(12)), data, end)],
    [
      "unknown critical chunk",
      assemble(header, chunk("UNKN", Buffer.alloc(0)), data, end),
    ],
    [
      "invalid chunk name",
      assemble(header, chunk("t3Xt", Buffer.alloc(0)), data, end),
    ],
    ["missing image data", assemble(header, end)],
    ["nonempty end", assemble(header, data, chunk("IEND", Buffer.from([1])))],
    [
      "noncontiguous image chunks",
      assemble(header, data, chunk("tEXt", Buffer.from("x\0y")), data, end),
    ],
    [
      "late palette",
      assemble(header, data, chunk("PLTE", Buffer.from([1, 2, 3])), end),
    ],
    [
      "duplicate palette",
      assemble(
        header,
        chunk("PLTE", Buffer.from([1, 2, 3])),
        chunk("PLTE", Buffer.from([1, 2, 3])),
        data,
        end,
      ),
    ],
    [
      "empty palette",
      assemble(header, chunk("PLTE", Buffer.alloc(0)), data, end),
    ],
    [
      "partial palette entry",
      assemble(header, chunk("PLTE", Buffer.alloc(2)), data, end),
    ],
    [
      "oversized palette",
      assemble(header, chunk("PLTE", Buffer.alloc(771)), data, end),
    ],
    [
      "animation control",
      assemble(header, chunk("fcTL", Buffer.alloc(0)), data, end),
    ],
    [
      "animation data",
      assemble(header, chunk("fdAT", Buffer.alloc(0)), data, end),
    ],
    ["truncated chunk", sample.subarray(0, 45)],
    ["missing end", sample.subarray(0, -12)],
    [
      "bad CRC",
      (() => {
        const bytes = Buffer.from(sample);
        bytes[29] = bytes.readUInt8(29) ^ 1;
        return bytes;
      })(),
    ],
  ])("rejects %s", (_name, bytes) => {
    expect(validatePng(bytes as Buffer)).toEqual({
      ok: false,
      error: "decode-failed",
    });
  });
  it.each([
    [8, 3],
    [9, 5],
    [10, 1],
    [11, 1],
    [12, 2],
  ])("rejects unsupported IHDR field at %s", (offset, value) => {
    const fields = Buffer.from(header.subarray(8, -4));
    fields.writeUInt8(value as number, offset as number);
    expect(validatePng(assemble(chunk("IHDR", fields), data, end))).toEqual({
      ok: false,
      error: "decode-failed",
    });
  });
  it("rejects zero dimensions", () => {
    const fields = Buffer.from(header.subarray(8, -4));
    fields.writeUInt32BE(0);
    expect(validatePng(assemble(chunk("IHDR", fields), data, end))).toEqual({
      ok: false,
      error: "decode-failed",
    });
  });
});
