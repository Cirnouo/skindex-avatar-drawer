import { AVATAR_EXPORT_SIZE, PNG_MIME_TYPE } from "../shared/constants.ts";
import type { AvatarMatrix } from "../shared/types.ts";
import { avatarPixels, avatarPng } from "./avatar-png.ts";

type OutputFile = { createWritable(): Promise<WritableStream<Uint8Array>> };

type SaveWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<OutputFile>;
};

function outputName(name: string) {
  const base = name
    .split(/[\\/]/)
    .pop()
    ?.replace(/\.png$/i, "")
    .replace(/[<>:"|?*\p{Cc}\p{Cf}]/gu, "_")
    .trim();
  return base ? `${base}_avatar.png` : "avatar.png";
}

export async function savePng(
  document: Document,
  fileName: string,
  matrix: AvatarMatrix,
  signal: AbortSignal,
) {
  // Ask during the click's transient activation, before async PNG compression.
  const name = outputName(fileName);
  const win = document.defaultView as SaveWindow | null;
  let handle: OutputFile | undefined;
  try {
    handle = await win?.showSaveFilePicker?.({
      suggestedName: name,
      types: [{ description: "PNG", accept: { [PNG_MIME_TYPE]: [".png"] } }],
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") return;
    throw cause;
  }
  if (signal.aborted) return;
  const png = await avatarPng(avatarPixels(matrix), AVATAR_EXPORT_SIZE);
  if (signal.aborted) return;
  if (handle) {
    await png.stream().pipeTo(await handle.createWritable(), { signal });
    return;
  }
  // Browsers without a save picker use their own download preferences.
  const link = document.createElement("a");
  link.download = name;
  const url = URL.createObjectURL(png);
  try {
    link.href = url;
    link.click();
  } finally {
    // Let the browser consume the object URL before releasing it.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
