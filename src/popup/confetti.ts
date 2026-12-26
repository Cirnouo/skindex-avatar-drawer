const colors = ["#ef6a70", "#ffba38", "#4bc7a9", "#9680f6", "#50b8f0"];

export function celebrate(button: HTMLElement) {
  const document = button.ownerDocument;
  if (
    document.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const layer = document.createElement("span");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  // Three overlapping fans. Keep even the widest fan inside a 320px popup.
  for (const side of [-1, 0, 1]) {
    for (let i = -5; i <= 5; i++) {
      const piece = document.createElement("span");
      const index = layer.childElementCount;
      const spread = side === 0 ? 16 * i : 10 * i;
      const height = 111 - Math.abs(i) * 6 - ((index * 17) % 27);
      piece.style.left = `${50 + side * 46}%`;
      piece.style.backgroundColor = colors[index % colors.length] ?? "";
      piece.style.setProperty("--spread", `${spread}px`);
      piece.style.setProperty("--rise", `${-height}px`);
      piece.style.setProperty(
        "--spin",
        `${(index % 2 ? -1 : 1) * (220 + i * 33)}deg`,
      );
      piece.style.animationDelay = `${(index * 23) % 80}ms`;
      layer.append(piece);
    }
  }
  button.append(layer);
}
