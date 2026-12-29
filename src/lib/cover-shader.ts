// Interactive 2D Canvas dithered paper-fold shader surface
// Inspired by vishalkaithoju.com (MIT) — pointer-reactive, reduced-motion aware, dark-mode compatible.

function smooth(a: number, b: number, x: number): number {
  const f = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return f * f * (3 - 2 * f);
}

function noise(x: number, y: number): number {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  n = Math.imul(n ^ (n >>> 13), 3266489917);
  return ((n ^ (n >>> 16)) >>> 8) / 16777216;
}

function createFoldPainter(
  ctx: CanvasRenderingContext2D,
  footer: boolean,
  pw: number,
  ph: number,
  cropX: number,
  cropY: number
) {
  const canvas = ctx.canvas;
  const w = canvas.width;
  const h = canvas.height;
  const image = ctx.createImageData(w, h);
  const pixels = image.data;
  const grain = new Float32Array(4 * w * h);
  const wx = new Float32Array(w);
  const wy = new Float32Array(h);

  const sharp = smooth(0.9, 1.15, h / (cropY * ph));
  const weight = (f: number) => f + (smooth(0.17, 0.83, f) - f) * sharp;
  const u = (x: number) => ((x + 0.5) / w) * cropX + (1 - cropX) * 0.5;
  const v = (y: number) => {
    const coord = ((y + 0.5) / h) * cropY + (1 - cropY) * (footer ? 0.5 : 0.25);
    return footer ? 1 - coord : coord;
  };

  for (let row = 0, i = 0; row < h; row++) {
    const ty = v(row) * ph - 0.5;
    const iy = Math.floor(ty);
    wy[row] = weight(ty - iy);
    for (let col = 0; col < w; col++, i += 4) {
      const tx = u(col) * pw - 0.5;
      const ix = Math.floor(tx);
      if (!row) wx[col] = weight(tx - ix);
      grain[i] = noise(ix, iy);
      grain[i + 1] = noise(ix + 1, iy);
      grain[i + 2] = noise(ix, iy + 1);
      grain[i + 3] = noise(ix + 1, iy + 1);
    }
  }

  const fold = (e: number, a: number, b: number, width: number, start: number) =>
    smooth(a, b, e) * Math.exp(-Math.max(0, e - start) / width);
  const compact = pw < 1000;

  return function paint(
    time: number,
    touch: [number, number, number],
    dark: boolean,
    target: CanvasRenderingContext2D = ctx
  ) {
    const phase = time * 0.523599;
    const drift = Math.sin(time * 0.19);
    const lean = ((touch[0] - 0.5) * 0.026 + (touch[1] - 0.5) * 0.012) * touch[2];

    for (let row = 0, i = 0; row < h; row++) {
      const band = (row + 0.5) / h;
      const uv = v(row);
      const y = Math.max(0, Math.min(1, uv - 0.018 * drift));
      const bow = 0.0015 * Math.sin(6.28318 * y) + 0.0007 * Math.sin(12.56636 * y);
      const dx =
        0.006 * (Math.sin(phase * 0.65 - 6 * uv) - Math.sin(-6 * uv)) +
        0.013 * drift +
        lean * (1 - 0.55 * Math.abs(band - touch[1]));
      const left = -0.069 + y * (compact ? 0.393 : 0.257) + bow;
      const middle = (compact ? 0.2895 : 0.289) + y * (compact ? 0.388 : 0.254) + bow;
      const right = 0.738 + y * (compact ? 0.387 : 0.255) + bow;

      const l = 33 - 23.8 * smooth(0.206, 1.1, y);
      const m = 49.3 - 32.8 * smooth(0.265, 1.04, y);
      const r = 60 - 43 * smooth(0.28, 1.19, y);
      const base = 241.5 + 8.8 * smooth(0.194, 1.1, y);
      const fade = footer ? smooth(0, 0.62, band) : 1;
      const paperAlpha = footer ? smooth(0.14, 0.62, band) : 1;

      let last = 0;
      for (let start = 0; start < w; start += 4) {
        const x0 = u(start + 3);
        const bend = 3.6 * uv + 2.1 * x0 - 1.2;
        const x = x0 - 0.025 * (Math.sin(phase + bend) - Math.sin(bend)) - dx;
        const tone =
          base -
          Math.max(
            l * fold(x - left, -0.022, 0.026, 0.066, 0.016),
            m * fold(x - middle, -0.027, 0.017, 0.086, 0.015),
            r * fold(x - right, -0.0115, 0.0065, 0.503, 0.0025)
          );
        const strength = Math.max(0, Math.min(1, (249 - tone) / 60));
        const blue = smooth(0.17, 0.82, x);
        const outer = smooth(0.78, 0.99, x);

        const pr = dark ? 10 : 249 - 59 * strength;
        const pg = dark ? 10 : pr + 8 * blue * strength;
        const pb = dark ? 10 : 249 - (41 - 14 * blue) * strength;

        let ir = 110 - 57 * strength;
        let ig = 129 + (-78 + 18 * blue + 13 * outer) * strength;
        let ib = 188 + (-80 + 38 * blue + 14 * outer) * strength;
        if (dark) {
          ir = ir * 0.65 + 127 * 0.35;
          ig = ig * 0.65 + 153 * 0.35;
          ib = ib * 0.65 + 223 * 0.35;
        }

        const density = Math.min(1, (255 - tone) / 61) * fade;
        if (!start) last = density;

        for (let j = 0; j < 4 && start + j < w; j++, i += 4) {
          const d = last + (density - last) * (j + 1) * 0.25;
          const a = wx[start + j];
          const b = wy[row];
          const top = (grain[i] <= d ? 1 - a : 0) + (grain[i + 1] <= d ? a : 0);
          const bot = (grain[i + 2] <= d ? 1 - a : 0) + (grain[i + 3] <= d ? a : 0);
          const cover = top + (bot - top) * b;
          const alpha = paperAlpha + (1 - paperAlpha) * cover;
          const mix = alpha ? cover / alpha : 0;

          pixels[i] = pr + (ir - pr) * mix;
          pixels[i + 1] = pg + (ig - pg) * mix;
          pixels[i + 2] = pb + (ib - pb) * mix;
          pixels[i + 3] = alpha * 255;
        }
        last = density;
      }
    }
    target.putImageData(image, 0, 0);
  };
}

export function mountCoverShader(canvas: HTMLCanvasElement) {
  const surface = canvas.parentElement;
  if (!surface) return () => {};

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return () => {};

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 899px)');
  const phase = Number(canvas.dataset.phase ?? 0);
  const footer = surface.classList.contains('footer-art');

  let paint: ReturnType<typeof createFoldPainter> | null = null;
  let visible = false;
  let scrolling = false;
  let scrollTimer: number | undefined;
  let frame: number | null = null;
  let previous: number | null = null;
  let elapsed = 0;
  let releaseTimer: number | undefined;
  let initFrame: number | null = null;

  const aim: [number, number, number] = [0.5, 0.5, 0];
  const touch: [number, number, number] = [0.5, 0.5, 0];

  function point(event: PointerEvent) {
    if (!event.isPrimary || reduced.matches) return;
    window.clearTimeout(releaseTimer);
    const box = surface!.getBoundingClientRect();
    aim[0] = (event.clientX - box.left) / Math.max(1, box.width);
    aim[1] = (event.clientY - box.top) / Math.max(1, box.height);
    if (!aim[2] && touch[2] < 0.01) {
      touch[0] = aim[0];
      touch[1] = aim[1];
    }
    aim[2] = 1;
  }

  function release() {
    aim[2] = 0;
  }

  function pointerUp(event: PointerEvent) {
    if (event.pointerType === 'mouse') release();
    else releaseTimer = window.setTimeout(release, 180);
  }

  function resize() {
    const box = surface!.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;
    // Soft dithered folds look identical at ~0.36x internal resolution while cutting CPU pixel work by ~2x
    const scale = Math.min(window.devicePixelRatio || 1, 1.25) * (phone.matches ? 0.34 : 0.38);
    const w = Math.max(40, Math.round(box.width * scale));
    const h = Math.max(24, Math.round(box.height * scale));
    if (canvas.width === w && canvas.height === h && paint) return;
    canvas.width = w;
    canvas.height = h;
    const pw = phone.matches ? 720 : 1440;
    const ph = phone.matches ? 480 : 480;
    const boxAspect = box.width / box.height;
    const artAspect = pw / ph;
    const cropX = boxAspect < artAspect ? boxAspect / artAspect : 1;
    const cropY = boxAspect > artAspect ? artAspect / boxAspect : 1;
    paint = createFoldPainter(ctx!, footer, pw, ph, cropX, cropY);
    renderOnce();
  }

  function renderOnce() {
    if (!paint) return;
    const dark = document.documentElement.dataset.theme === 'dark';
    paint(elapsed + phase, touch, dark);
    canvas.classList.add('is-rendering');
  }

  function tick(now: number) {
    frame = null;
    if (!visible || document.hidden || (phone.matches && scrolling)) {
      previous = null;
      return;
    }
    // Keep idle fold drift light (~15fps on mobile, ~28fps on desktop) so main thread
    // stays free for 60/120fps scrolling and UI motion; ramp to 60fps on desktop pointer drag.
    const interacting = aim[2] > 0 || touch[2] > 0.02;
    const minFrameMs = phone.matches ? 66 : interacting ? 16 : 36;
    if (previous !== null) {
      const gap = now - previous;
      if (gap < minFrameMs) {
        if (!reduced.matches) frame = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, gap / 1000);
      if (!reduced.matches) {
        elapsed += dt;
        const ease = 1 - Math.exp(-dt * 6);
        touch[0] += (aim[0] - touch[0]) * ease;
        touch[1] += (aim[1] - touch[1]) * ease;
        touch[2] += (aim[2] - touch[2]) * ease;
      }
    }
    previous = now;
    renderOnce();
    if (!reduced.matches) {
      frame = requestAnimationFrame(tick);
    }
  }

  function sync() {
    if (visible && !document.hidden && !(phone.matches && scrolling)) {
      if (reduced.matches) {
        renderOnce();
      } else if (frame === null) {
        previous = null;
        frame = requestAnimationFrame(tick);
      }
    } else if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
      previous = null;
    }
  }

  function onScroll() {
    if (!phone.matches || !visible) return;
    if (!scrolling) {
      scrolling = true;
      sync();
    }
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => {
      scrolling = false;
      sync();
    }, 140);
  }

  function onInkPreview(e: Event) {
    const detail = (e as CustomEvent<{ brush: CanvasRenderingContext2D; dark: boolean }>).detail;
    if (!paint || !detail?.brush) return;
    const off = document.createElement('canvas');
    off.width = canvas.width;
    off.height = canvas.height;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    paint(elapsed + phase, touch, detail.dark, offCtx);
    detail.brush.drawImage(off, 0, 0, detail.brush.canvas.width, detail.brush.canvas.height);
  }

  surface.addEventListener('pointermove', point);
  surface.addEventListener('pointerdown', point);
  surface.addEventListener('pointerup', pointerUp);
  surface.addEventListener('pointerleave', release);
  surface.addEventListener('pointercancel', release);
  surface.addEventListener('inkpreview', onInkPreview);

  const ro = new ResizeObserver(() => resize());
  ro.observe(surface);

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  io.observe(surface);

  const mo = new MutationObserver(() => renderOnce());
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  document.addEventListener('visibilitychange', sync);
  window.addEventListener('scroll', onScroll, { passive: true });
  reduced.addEventListener('change', sync);

  if (phone.matches) {
    initFrame = requestAnimationFrame(() => {
      initFrame = null;
      resize();
    });
  } else {
    resize();
  }

  return () => {
    if (frame !== null) cancelAnimationFrame(frame);
    if (initFrame !== null) cancelAnimationFrame(initFrame);
    window.clearTimeout(releaseTimer);
    window.clearTimeout(scrollTimer);
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('scroll', onScroll);
    reduced.removeEventListener('change', sync);
    surface.removeEventListener('pointermove', point);
    surface.removeEventListener('pointerdown', point);
    surface.removeEventListener('pointerup', pointerUp);
    surface.removeEventListener('pointerleave', release);
    surface.removeEventListener('pointercancel', release);
    surface.removeEventListener('inkpreview', onInkPreview);
  };
}
