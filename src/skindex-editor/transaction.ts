import type { EditorDrawRequest, EditorDrawResult } from "../shared/types.ts";

/** Chrome serializes this function alone. Keep every runtime helper inside it. */
export function drawInPage(request: EditorDrawRequest): EditorDrawResult {
  type Model = Record<string, unknown>;
  type History = {
    [index: number]: string;
    length: number;
    splice(start: number, count: number, ...entries: string[]): unknown;
  };
  function require(condition: unknown): asserts condition {
    if (!condition) throw new Error("Editor contract failed");
  }
  function object(value: unknown): value is Model {
    return value !== null && typeof value === "object";
  }
  function propertyContainer(value: unknown): value is Model {
    return object(value) || typeof value === "function";
  }
  function writable(value: object, key: PropertyKey): boolean {
    let owner: object | null = value;
    while (owner) {
      const descriptor = Object.getOwnPropertyDescriptor(owner, key);
      if (descriptor) {
        return "value" in descriptor
          ? descriptor.writable === true &&
              (owner === value || Object.isExtensible(value))
          : typeof descriptor.set === "function";
      }
      owner = Object.getPrototypeOf(owner);
    }
    return false;
  }
  function sameEntries(history: History, entries: string[]): boolean {
    return (
      history.length === entries.length &&
      entries.every((entry, index) => history[index] === entry)
    );
  }
  try {
    const c = request.contract;
    const url = new URL(location.href);
    if (
      url.protocol !== c.target.protocol ||
      url.host !== c.target.hostname ||
      url.username !== "" ||
      url.password !== "" ||
      url.pathname.replace(/\/+$/, "") !== c.target.pathname
    ) {
      return { status: "unsupported-page" };
    }
    require(
      Number.isSafeInteger(c.canvasSize) &&
        c.canvasSize > 0 &&
        Number.isSafeInteger(c.gridSize) &&
        c.gridSize > 0 &&
        Number.isSafeInteger(c.blockSize) &&
        c.blockSize > 0 &&
        c.gridSize * c.blockSize === c.canvasSize,
    );
    require(
      Array.isArray(request.pixels) &&
        request.pixels.length === c.gridSize ** 2,
    );
    for (const pixel of request.pixels) {
      require(Array.isArray(pixel) && pixel.length === 4);
      for (const channel of pixel)
        require(Number.isInteger(channel) && channel >= 0 && channel <= 255);
    }
    const canvas = document.querySelector(c.canvasSelector);
    const grid = document.querySelector(c.gridSelector);
    require(
      canvas instanceof HTMLCanvasElement &&
        grid instanceof HTMLCanvasElement &&
        canvas !== grid,
    );
    require(
      canvas.width === c.canvasSize &&
        canvas.height === c.canvasSize &&
        grid.width === c.canvasSize &&
        grid.height === c.canvasSize,
    );
    const context = canvas.getContext("2d");
    require(
      context &&
        grid.getContext("2d") &&
        typeof context.getImageData === "function" &&
        typeof context.putImageData === "function" &&
        typeof context.createImageData === "function" &&
        typeof canvas.toDataURL === "function",
    );
    const registry = (globalThis as unknown as Model)[c.moduleRegistry];
    require(propertyContainer(registry) && object(registry.modules));
    const viewModel = registry.modules[c.viewModelModule];
    require(typeof viewModel === "function");
    const canvasComponent = document.querySelector(c.canvasComponent);
    const presetsComponent = document.querySelector(c.presetsComponent);
    require(canvasComponent && presetsComponent);
    const canvasVm: unknown = viewModel(canvasComponent);
    const presetsVm: unknown = viewModel(presetsComponent);
    require(object(canvasVm) && object(presetsVm));
    const list = canvasVm[c.historyProperty];
    require(object(list) && list === presetsVm[c.historyProperty]);
    require(
      typeof list.splice === "function" &&
        Object.isExtensible(list) &&
        Number.isSafeInteger(list.length) &&
        (list.length as number) > 0 &&
        writable(list, "length"),
    );
    const history = list as unknown as History;
    const imagePrefix = `data:${c.imageMime};base64,`;
    function isImage(value: unknown): value is string {
      return (
        typeof value === "string" &&
        value.startsWith(imagePrefix) &&
        value.length > imagePrefix.length
      );
    }
    for (let index = 0; index < history.length; index++)
      require(
        isImage(history[index]) &&
          writable(history, String(index)) &&
          Object.getOwnPropertyDescriptor(history, String(index))
            ?.configurable === true,
      );
    const push = canvasVm[c.pushMethod];
    require(
      typeof push === "function" &&
        typeof presetsVm[c.saveMethod] === "function",
    );
    const canvasStep = canvasVm[c.stepProperty];
    const presetsStep = presetsVm[c.stepProperty];
    for (const [vm, step] of [
      [canvasVm, canvasStep],
      [presetsVm, presetsStep],
    ] as const) {
      require(
        typeof step === "number" &&
          Number.isSafeInteger(step) &&
          step >= 0 &&
          step < history.length &&
          writable(vm, c.stepProperty),
      );
    }
    const before = context.getImageData(0, 0, c.canvasSize, c.canvasSize);
    const byteLength = c.canvasSize * c.canvasSize * 4;
    require(
      before.width === c.canvasSize &&
        before.height === c.canvasSize &&
        before.data.length === byteLength,
    );
    // Keep verification bytes private even when a page shim mutates the
    // ImageData later passed back during rollback.
    const originalBytes = before.data.slice();
    const entries = Array.from(history);
    const image = context.createImageData(c.canvasSize, c.canvasSize);
    // Distinct views can share storage; filling one must not alter the snapshot.
    require(
      image.width === c.canvasSize &&
        image.height === c.canvasSize &&
        image.data.length === byteLength &&
        image !== before &&
        image.data !== before.data &&
        image.data.buffer !== before.data.buffer,
    );
    for (let y = 0; y < c.canvasSize; y++) {
      for (let x = 0; x < c.canvasSize; x++) {
        const pixel =
          request.pixels[
            Math.floor(y / c.blockSize) * c.gridSize +
              Math.floor(x / c.blockSize)
          ];
        require(pixel);
        image.data.set(pixel, (y * c.canvasSize + x) * 4);
      }
    }
    const pixelsMatch = (
      expected: Uint8ClampedArray,
      verifyBlocks = false,
    ): boolean => {
      const actual = context.getImageData(0, 0, c.canvasSize, c.canvasSize);
      if (
        !(
          actual.width === c.canvasSize &&
          actual.height === c.canvasSize &&
          actual.data.length === byteLength &&
          actual.data.every((value, index) => value === expected[index])
        )
      )
        return false;
      if (verifyBlocks) {
        for (let logical = 0; logical < request.pixels.length; logical++) {
          const pixel = request.pixels[logical];
          for (let dy = 0; dy < c.blockSize; dy++) {
            for (let dx = 0; dx < c.blockSize; dx++) {
              const x = (logical % c.gridSize) * c.blockSize + dx;
              const y = Math.floor(logical / c.gridSize) * c.blockSize + dy;
              for (let channel = 0; channel < 4; channel++) {
                if (
                  actual.data[(y * c.canvasSize + x) * 4 + channel] !==
                  pixel?.[channel]
                )
                  return false;
              }
            }
          }
        }
      }
      return true;
    };
    const identitiesMatch = (): boolean => {
      return (
        canvasVm[c.historyProperty] === history &&
        presetsVm[c.historyProperty] === history
      );
    };
    try {
      context.putImageData(image, 0, 0);
      const finalUrl = canvas.toDataURL(c.imageMime, c.imageQuality);
      require(isImage(finalUrl));
      const nextStep = (canvasStep as number) + 1;
      const expectedHistory = [...entries.slice(0, nextStep), finalUrl];
      push.call(canvasVm);
      require(identitiesMatch());
      if (canvasVm[c.stepProperty] === canvasStep) {
        // Native cPush intentionally skips identical pixels; an explicit Draw
        // still needs a new current entry for the native Save eligibility gate.
        require(
          entries[canvasStep as number] === finalUrl &&
            sameEntries(history, entries),
        );
        history.splice(nextStep, history.length - nextStep, finalUrl);
        canvasVm[c.stepProperty] = nextStep;
      }
      require(
        canvasVm[c.stepProperty] === nextStep &&
          history.length === nextStep + 1 &&
          history[nextStep] === finalUrl,
      );
      require(
        entries
          .slice(0, nextStep)
          .every((entry, index) => history[index] === entry),
      );
      presetsVm[c.stepProperty] = nextStep;
      // Compare all bytes and independently verify each block against the input,
      // even if a page shim mutates the ImageData supplied to putImageData.
      // Step setters can mutate earlier history, so recheck every entry last.
      require(
        pixelsMatch(image.data, true) &&
          identitiesMatch() &&
          canvasVm[c.stepProperty] === nextStep &&
          presetsVm[c.stepProperty] === nextStep &&
          history.length > 1 &&
          nextStep > 0 &&
          history.length === nextStep + 1 &&
          history[nextStep] === finalUrl &&
          canvas.toDataURL(c.imageMime, c.imageQuality) === finalUrl &&
          sameEntries(history, expectedHistory),
      );
      return { status: "applied" };
    } catch {
      // Attempt every restoration even when an earlier one throws, then verify
      // the resulting state independently before claiming rollback succeeded.
      const restorations = [
        () => context.putImageData(before, 0, 0),
        () => history.splice(0, history.length, ...entries),
        () => {
          if (canvasVm[c.historyProperty] !== history)
            canvasVm[c.historyProperty] = history;
        },
        () => {
          if (presetsVm[c.historyProperty] !== history)
            presetsVm[c.historyProperty] = history;
        },
        () => {
          canvasVm[c.stepProperty] = canvasStep;
        },
        () => {
          presetsVm[c.stepProperty] = presetsStep;
        },
      ];
      for (const restore of restorations) {
        try {
          restore();
        } catch {
          /* Verification below determines recovery. */
        }
      }
      try {
        require(
          pixelsMatch(originalBytes) &&
            sameEntries(history, entries) &&
            identitiesMatch() &&
            canvasVm[c.stepProperty] === canvasStep &&
            presetsVm[c.stepProperty] === presetsStep,
        );
        return { status: "draw-failed-rolled-back" };
      } catch {
        return { status: "rollback-failed" };
      }
    }
  } catch {
    return { status: "contract-mismatch" };
  }
}
