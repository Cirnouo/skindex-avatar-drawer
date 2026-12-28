import { AVATAR_EXPORT, PNG_MIME_TYPE } from "../shared/constants.ts";
import type { AvatarMatrix } from "../shared/types.ts";
import { avatarPixels, avatarPng, validSize } from "./avatar-png.ts";
import type { createView } from "./view.ts";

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

async function savePng(
  document: Document,
  name: string,
  matrix: AvatarMatrix,
  size: number,
  signal: AbortSignal,
) {
  // Ask during the click's transient activation, before async PNG compression.
  const win = document.defaultView as SaveWindow | null;
  let handle: OutputFile | undefined;
  try {
    handle = await win?.showSaveFilePicker?.({
      suggestedName: name,
      types: [{ description: "PNG", accept: { [PNG_MIME_TYPE]: [".png"] } }],
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError")
      return false;
    throw cause;
  }
  if (signal.aborted) return false;
  const png = await avatarPng(avatarPixels(matrix), size);
  if (signal.aborted) return false;
  if (handle) {
    await png.stream().pipeTo(await handle.createWritable(), { signal });
    return true;
  }
  // Browsers without a save picker use their own download preferences.
  const link = document.createElement("a");
  link.download = name;
  const url = URL.createObjectURL(png);
  try {
    link.href = url;
    link.click();
    return true;
  } finally {
    // Let the browser consume the object URL before releasing it.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function downloadDialog(
  get: ReturnType<typeof createView>["get"],
  signal: AbortSignal,
) {
  const dialog = get<HTMLDialogElement>("download-dialog");
  const trigger = get<HTMLButtonElement>("download");
  const input = get<HTMLInputElement>("download-size");
  const presets = dialog.querySelectorAll<HTMLButtonElement>("[data-size]");
  const confirm = get<HTMLButtonElement>("download-confirm");
  const options = get<HTMLFieldSetElement>("download-options");
  const error = get("download-error");
  const name = get("download-name");
  const thumbnail = get("download-thumbnail");
  const field = get("download-field");
  // Validate the whole entry, including a paste, without truncating it to a valid prefix.
  const size = () =>
    /^[0-9]{1,4}$/.test(input.value) ? Number(input.value) : Number.NaN;
  let avatar: AvatarMatrix | undefined;
  let filename = "";

  // Only this subtree changes when editing the size. Leave the theme, flag,
  // focus and preview untouched, even for an incomplete numeric input.
  function update(editing = true) {
    field.classList.toggle("editing", editing);
    const n = size();
    const valid = validSize(n);
    error.hidden = true;
    confirm.disabled = !valid;
    input.setAttribute("aria-invalid", String(!valid));
    for (const button of presets)
      button.setAttribute(
        "aria-pressed",
        String(!editing && n === Number(button.dataset.size)),
      );
    get("download-dimensions").textContent = valid ? `${n} × ${n} px` : "—";
  }
  function choose(n: number) {
    input.value = String(n);
    update(false);
  }
  function close() {
    if (!dialog.open) return;
    dialog.close();
    trigger.focus({ preventScroll: true });
  }
  async function save() {
    const n = size();
    if (!avatar || !dialog.open || options.disabled || !validSize(n)) return;
    options.disabled = true;
    error.hidden = true;
    try {
      const saved = await savePng(
        dialog.ownerDocument,
        filename,
        avatar,
        n,
        signal,
      );
      if (saved && !signal.aborted) close();
    } catch {
      if (!signal.aborted) error.hidden = false;
    } finally {
      options.disabled = false;
      if (dialog.open) confirm.focus();
    }
  }

  for (const button of presets)
    button.addEventListener(
      "click",
      () => choose(Number(button.dataset.size)),
      { signal },
    );
  input.addEventListener(
    "beforeinput",
    (event) => {
      if (!event.isComposing && event.data && /[^0-9]/.test(event.data))
        event.preventDefault();
    },
    { signal },
  );
  input.addEventListener(
    "focus",
    () => {
      update();
      input.select();
    },
    { signal },
  );
  input.addEventListener("input", () => update(), { signal });
  input.addEventListener(
    "keydown",
    (event) => {
      if (!event.isComposing && event.key === "Enter") {
        event.preventDefault();
        void save();
      }
    },
    { signal },
  );
  get("download-cancel").addEventListener("click", close, { signal });
  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      if (!options.disabled) close();
    },
    { signal },
  );
  dialog.addEventListener(
    "click",
    (event) => {
      if (event.target !== dialog || options.disabled) return;
      const box = dialog.getBoundingClientRect();
      if (
        event.clientY < box.top ||
        event.clientY > box.bottom ||
        event.clientX < box.left ||
        event.clientX > box.right
      )
        close();
    },
    { signal },
  );
  confirm.addEventListener("click", () => void save(), { signal });

  return {
    open: () => dialog.open,
    prepare(file: string, matrix: AvatarMatrix) {
      avatar = matrix;
      filename = outputName(file);
      choose(AVATAR_EXPORT.defaultSize);
    },
    show() {
      if (!avatar || dialog.open) return;
      if (!validSize(size())) choose(AVATAR_EXPORT.defaultSize);
      error.hidden = true;
      name.textContent = filename;
      thumbnail.replaceChildren(
        ...avatar.flat().map((color) => {
          const pixel = dialog.ownerDocument.createElement("span");
          pixel.style.backgroundColor = color;
          return pixel;
        }),
      );
      dialog.showModal();
      (
        dialog.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
        input
      ).focus({ preventScroll: true });
    },
    clear() {
      if (dialog.open) dialog.close();
      avatar = undefined;
      filename = "";
      name.textContent = "";
      thumbnail.replaceChildren();
    },
  };
}
