import { inflateSync } from "node:zlib";
import { expect, it } from "vitest";
import { avatarPng } from "./avatar-png.ts";

it.each([0, 7, 9, 513, 2056, Number.NaN, Infinity])(
  "rejects unsafe size %i before allocating",
  async (size) => {
    await expect(avatarPng(new Uint8ClampedArray(256), size)).rejects.toThrow(
      RangeError,
    );
  },
);

it.each([8, 512, 768, 2048])(
  "replicates every straight RGBA pixel at %i px",
  async (size) => {
    const face = Uint8ClampedArray.from({ length: 256 }, (_, i) => i);
    face.set([1, 255, 128, 1]);
    const file = await avatarPng(face, size);
    expect(file.type).toBe("image/png");
    const png = Buffer.from(await file.arrayBuffer());
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
    const decoded = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
    const stride = size * 4 + 1;
    expect(decoded.length).toBe(size * stride);
    for (let y = 0; y < size; y++) {
      const line = decoded.subarray(y * stride, (y + 1) * stride);
      for (let i = 0; i < stride; i++) {
        const x = Math.floor((i - 1) / 4);
        const source =
          Math.floor((8 * y) / size) * 32 + Math.floor((8 * x) / size) * 4;
        const expected = i === 0 ? 0 : face[source + ((i - 1) % 4)];
        if (line[i] !== expected)
          throw new Error(`Unexpected byte at ${i}, row ${y}`);
      }
    }
  },
);
