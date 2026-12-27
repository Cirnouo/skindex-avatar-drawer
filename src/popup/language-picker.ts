import { LOCALES } from "../shared/constants.ts";
import type { LanguagePreference } from "../shared/types.ts";

export function languagePicker(
  button: HTMLButtonElement,
  list: HTMLElement,
  signal: AbortSignal,
  choose: (value: LanguagePreference) => void,
) {
  const values = ["auto", ...LOCALES] as const;
  const options = values.map((value) => {
    const row = list.querySelector<HTMLElement>(`#language-${value}`);
    if (!row) throw new Error("Missing language option");
    return { row, value };
  });
  let index = 0;
  let prefix = "";
  let lastKey = 0;
  function close() {
    list.hidden = true;
    button.setAttribute("aria-expanded", "false");
    button.removeAttribute("aria-activedescendant");
    prefix = "";
  }
  function highlight(next: number) {
    index = Math.min(options.length - 1, Math.max(0, next));
    for (const [i, { row }] of options.entries()) {
      row.classList.toggle("active", i === index);
      if (i === index) {
        button.setAttribute("aria-activedescendant", row.id);
        row.scrollIntoView?.({ block: "nearest" });
      }
    }
  }
  function open() {
    list.hidden = false;
    button.setAttribute("aria-expanded", "true");
    highlight(options.findIndex(({ value }) => value === button.value));
  }
  function commit(next: number) {
    const option = options[next];
    if (!option || button.disabled || list.hidden) return;
    close();
    button.focus();
    if (option.value !== button.value) choose(option.value);
  }
  button.addEventListener("click", () => (list.hidden ? open() : close()), {
    signal,
  });
  button.addEventListener("blur", close, { signal });
  button.ownerDocument.addEventListener(
    "pointerdown",
    (event) => {
      if (
        !event.composedPath().includes(button) &&
        !event.composedPath().includes(list)
      )
        close();
    },
    { signal },
  );
  list.addEventListener("mousedown", (event) => event.preventDefault(), {
    signal,
  });
  for (const [i, { row }] of options.entries()) {
    row.addEventListener("click", () => commit(i), { signal });
    row.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "mouse" && i !== index) highlight(i);
      },
      { signal },
    );
  }
  button.addEventListener(
    "keydown",
    (event) => {
      const { key } = event;
      if (event.ctrlKey || event.metaKey || event.isComposing) return;
      if (key === "Tab") {
        close();
        return;
      }
      if (key === "Escape") {
        if (!list.hidden) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        return;
      }
      if (key === "Enter" || key === " ") {
        event.preventDefault();
        if (!event.repeat) list.hidden ? open() : commit(index);
        return;
      }
      const moves: Record<string, number> = {
        Home: 0,
        End: options.length - 1,
        ArrowUp: index - 1,
        ArrowDown: index + 1,
      };
      const move = moves[key];
      if (typeof move === "number") {
        event.preventDefault();
        if (list.hidden) {
          open();
          if (key.startsWith("Arrow")) return;
        }
        highlight(move);
      } else if (key.length === 1 && !event.altKey) {
        event.preventDefault();
        if (list.hidden) open();
        const now = Date.now();
        prefix = (now - lastKey > 700 ? "" : prefix) + key.toLowerCase();
        lastKey = now;
        const match = options.findIndex(({ row }) =>
          row.textContent?.trim().toLowerCase().startsWith(prefix),
        );
        if (match >= 0) highlight(match);
      }
    },
    { signal },
  );
  return {
    update(selected: LanguagePreference, enabled: boolean) {
      button.disabled = !enabled;
      button.value = selected;
      for (const { row, value } of options) {
        row.setAttribute("aria-selected", String(value === selected));
        if (value === selected) {
          const label = button.querySelector("#language-value");
          if (label) label.textContent = row.textContent;
        }
      }
    },
  };
}
