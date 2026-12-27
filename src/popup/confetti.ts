function fiveFans() {
  const palette = [
    "#f95b94",
    "#ffad28",
    "#f5e566",
    "#44dab1",
    "#48acff",
    "#bb87ff",
    "#fff5df",
  ] as const;
  let seed = 57;
  const between = (min: number, max: number) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return min + ((max - min) * seed) / 4294967296;
  };
  const fans = [
    [50, 26, 55],
    [40, 60, 45],
    [94, 100, 45],
    [20, 120, 25],
    [20, 120, 45],
  ] as const;
  return fans.flatMap(([count, spread, speed]) =>
    Array.from({ length: count }, (_, i) => {
      const angle = (between(-1, 1) * spread * Math.PI) / 360;
      const force = speed * between(0.65, 1.28);
      return {
        height: Math.min(222, Math.cos(angle) * force * 3.75),
        dx: Math.sin(angle) * force * 4.9,
        up: 300 + force * 3.15,
        down: between(850, 1470),
        width: between(3.2, 5.8),
        length: between(4, 10),
        circle: between(0, 1) < 0.25,
        color: palette[Math.floor(between(0, palette.length))] ?? palette[0],
        phase: between(0, Math.PI * 2),
        spin: between(3.2, 8.9) * (i % 2 ? 1 : -1),
        drift: between(-25, 25),
      };
    }),
  );
}

// Keep the decorative raster separate from the color-accurate eight-pixel preview.
function paint(
  ctx: CanvasRenderingContext2D,
  pieces: ReturnType<typeof fiveFans>,
  time: number,
) {
  ctx.clearRect(0, 0, 320, 280);
  for (const p of pieces) {
    if (time >= p.up + p.down) continue;
    const u = Math.min(1, time / p.up);
    const v = Math.max(0, (time - p.up) / p.down);
    const rise = 1 - (1 - u) ** 3;
    const x =
      160 +
      p.dx * (rise * 0.86 + v * 0.22) +
      p.drift * v +
      Math.sin(p.phase + v * 9) * 9 * v;
    const y =
      254 - p.height * (1 - (1 - u) ** 2.7) + v ** 1.72 * (p.height + 78);
    if (y > 285) continue;
    const size = Math.min(1, time / 48);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.min(1, (1 - v) / 0.39) * Math.min(1, (y - 14) / 41);
    ctx.fillStyle = p.color;
    ctx.rotate(p.phase + p.spin * (u * 0.78 + v * 1.6));
    ctx.scale(0.25 + 0.75 * Math.abs(Math.cos(p.phase + time * 0.009)), 1);
    const width = p.width * size,
      length = p.length * size;
    if (p.circle) {
      ctx.beginPath();
      ctx.arc(0, 0, width * 0.66, 0, Math.PI * 2);
      ctx.fill();
    } else ctx.fillRect(-width / 2, -length / 2, width, length);
    ctx.restore();
  }
}

export function celebrate(button: HTMLElement) {
  const doc = button.ownerDocument,
    win = doc.defaultView;
  if (!win) return;
  const media = win.matchMedia("(prefers-reduced-motion: reduce)");
  if (media.matches) return;
  const canvas = doc.createElement("canvas");
  canvas.width = 640;
  canvas.height = 560;
  canvas.className = "confetti";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  const pieces = fiveFans();
  const end = Math.max(...pieces.map((p) => p.up + p.down));
  const start = win.performance.now();
  let frame: number;
  const stop = () => {
    if (!canvas.parentNode) return;
    win.cancelAnimationFrame(frame);
    media.removeEventListener("change", stop);
    canvas.remove();
  };
  const tick = (now: number) => {
    const time = Math.max(0, now - start);
    if (time >= end) return stop();
    paint(ctx, pieces, time);
    frame = win.requestAnimationFrame(tick);
  };
  button.append(canvas);
  media.addEventListener("change", stop);
  frame = win.requestAnimationFrame(tick);
  return stop;
}
