import { icon } from "./artwork.ts";

type SymbolName = "pen" | "spinner" | "tick" | "close";

export function drawFeedback(
  button: HTMLElement,
  symbol: HTMLElement,
  label: HTMLElement,
) {
  const doc = button.ownerDocument;
  const motion = doc.defaultView?.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  let current: SymbolName | undefined;
  let previous: HTMLElement | undefined;
  let started = 0;
  function stop() {
    previous?.remove();
    previous = undefined;
    delete button.dataset.feedback;
    button.removeEventListener("animationend", finish);
    motion?.removeEventListener("change", stop);
  }
  function finish(event: Event) {
    if (event.target === button) stop();
  }
  function show(next: SymbolName, value: string) {
    if (current !== next) {
      const outgoing = current;
      current = next;
      const now = performance.now();
      // A fast editor may finish before the spinner is visible. Let the
      // original caption finish leaving instead of flashing the spinner.
      const quick = outgoing === "spinner" && previous && now - started < 55;
      const old = quick ? previous : undefined;
      stop();
      if (outgoing && next !== "pen" && !motion?.matches) {
        started = now;
        previous = old ?? doc.createElement("span");
        if (!old) {
          previous.className = "draw-previous";
          previous.setAttribute("aria-hidden", "true");
          previous.innerHTML = icon(outgoing);
          previous.dataset.caption = label.textContent;
        }
        button.append(previous);
        button.dataset.feedback =
          next === "spinner"
            ? "pending"
            : next === "tick"
              ? "success"
              : "failure";
        button.addEventListener("animationend", finish);
        motion?.addEventListener("change", stop);
      }
      symbol.innerHTML = icon(next);
    }
    label.textContent = value;
  }
  return { show, stop };
}
