// Keep the live controls available while an inert copy of the old theme recedes.
// A closed shadow tree scopes the copy's IDs and the bundled popup stylesheet.
export function themeReveal(root: HTMLElement, signal: AbortSignal) {
  const document = root.ownerDocument;
  let stop: (() => void) | undefined;
  signal.addEventListener("abort", () => stop?.(), { once: true });
  return () => {
    stop?.();
    const win = document.defaultView;
    if (
      !win?.matchMedia("(prefers-reduced-motion: no-preference)").matches ||
      !win.CSS?.registerProperty ||
      !root.animate
    )
      return;
    const host = document.createElement("div");
    try {
      const { width, height } = root.getBoundingClientRect();
      const copy = root.cloneNode(true) as HTMLElement;
      copy.querySelector("input")?.remove();
      copy.querySelector(".confetti")?.remove();
      copy.querySelector(".draw-previous")?.remove();
      copy.querySelector("[data-feedback]")?.removeAttribute("data-feedback");
      const avatar = root.querySelector<HTMLCanvasElement>(
        "canvas#avatar-preview",
      );
      if (avatar)
        copy
          .querySelector<HTMLCanvasElement>("canvas#avatar-preview")
          ?.getContext("2d")
          ?.drawImage(avatar, 0, 0);
      const sheet = new CSSStyleSheet();
      const rules = Array.from(document.styleSheets, (style) =>
        Array.from(style.cssRules, (rule) => rule.cssText).join("\n"),
      ).join("\n");
      sheet.replaceSync(
        rules
          .replaceAll(/:root(\[data-theme=[^\]]+\])/g, ":host($1)")
          .replaceAll(":root", ":host"),
      );
      const shadow = host.attachShadow({ mode: "closed" });
      shadow.adoptedStyleSheets = [sheet];
      shadow.append(copy);
      host.className = "theme-snapshot";
      host.dataset.theme = document.documentElement.dataset.theme ?? "light";
      host.inert = true;
      host.setAttribute("aria-hidden", "true");
      host.style.width = `${width}px`;
      host.style.height = `${height}px`;
      root.after(host);
      const animation = host.animate(
        [
          { "--theme-radius": "0px" },
          { "--theme-radius": `${Math.ceil(Math.hypot(width, height)) + 2}px` },
        ],
        { duration: 420, easing: "cubic-bezier(.33,0,.2,1)", fill: "forwards" },
      );
      const remove = () => {
        host.remove();
        if (stop === cancel) stop = undefined;
      };
      const cancel = () => {
        animation.cancel();
        remove();
      };
      stop = cancel;
      void animation.finished.then(remove, remove);
    } catch {
      // The optional effect must never block preference changes.
      host.remove();
    }
  };
}
