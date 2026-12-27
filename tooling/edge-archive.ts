import { crc32, inflateRawSync } from "node:zlib";

const limit = 64 * 1024 * 1024;

// Read the small, closed inventory of regular files emitted by upload-artifact.
// No archive name is ever used as a filesystem path. Bound both compressed
// input and inflated output, even when the central directory lies about size.
export function readArchive(bytes: Buffer, inventory: readonly string[]) {
  const fail = () => {
    throw Error("Invalid or unexpected artifact ZIP");
  };
  const u16 = (i: number) => bytes.readUInt16LE(i);
  const u32 = (i: number) => bytes.readUInt32LE(i);
  const end = bytes.length - 22;
  if (
    bytes.length > limit ||
    end < 0 ||
    u32(end) !== 0x06054b50 ||
    u32(end + 4) !== 0 ||
    u16(end + 20) !== 0
  )
    fail();
  let offset = u32(end + 16),
    bound = end;
  // Small archives may still include a ZIP64 end record.
  if (end >= 76 && u32(end - 20) === 0x07064b50) {
    bound = Number(bytes.readBigUInt64LE(end - 12));
    if (
      bound + 76 !== end ||
      u32(bound) !== 0x06064b50 ||
      bytes.readBigUInt64LE(bound + 32) !== BigInt(inventory.length)
    )
      fail();
    offset = Number(bytes.readBigUInt64LE(bound + 48));
  } else if (
    u16(end + 10) !== inventory.length ||
    u16(end + 8) !== inventory.length
  )
    fail();
  const files = new Map<string, Buffer>(),
    start = offset;
  let total = 0;
  for (let index = 0; index < inventory.length; index++) {
    if (u32(offset) !== 0x02014b50) fail();
    const flags = u16(offset + 8),
      method = u16(offset + 10),
      packed = u32(offset + 20),
      size = u32(offset + 24);
    const n = u16(offset + 28),
      name = bytes.toString("latin1", offset + 46, offset + 46 + n),
      local = u32(offset + 42);
    if (
      !inventory.includes(name) ||
      files.has(name) ||
      flags & 1 ||
      ![0, 8].includes(method) ||
      u32(offset + 38) >>> 28 === 10 ||
      u32(local) !== 0x04034b50 ||
      u16(local + 6) !== flags ||
      u16(local + 8) !== method ||
      u16(local + 26) !== n ||
      bytes.toString("latin1", local + 30, local + 30 + n) !== name
    )
      fail();
    const pos = local + 30 + n + u16(local + 28);
    total += size;
    if (
      size === 0 ||
      size > 8 * 1024 * 1024 ||
      total > limit ||
      pos + packed > start
    )
      fail();
    const raw = bytes.subarray(pos, pos + packed);
    const data =
      method === 8 ? inflateRawSync(raw, { maxOutputLength: size }) : raw;
    if (data.length !== size || crc32(data) !== u32(offset + 16)) fail();
    files.set(name, data);
    offset += 46 + n + u16(offset + 30) + u16(offset + 32);
  }
  if (offset !== bound) fail();
  return files;
}
