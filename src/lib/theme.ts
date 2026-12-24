import { STORAGE_KEYS } from '../data/site';
import { symbiote } from './symbiote/symbiote.js';

export function attachTheme(
  button: HTMLElement,
  updateIcon: (dark: boolean) => void
) {
  const root = document.documentElement;
  return symbiote(button, {
    storageKey: STORAGE_KEYS.theme,
    darkClass: 'dark',
    createWash: makeWash,
    onApply(dark: boolean) {
      root.classList.remove('switching-theme');
      updateIcon(dark);
      if (root.classList.contains('theme-instant')) return;
      root.classList.add('theme-instant');
      void root.offsetWidth;
      root.classList.remove('theme-instant');
    },
  });
}

// Keep artwork, photos, videos, live demos and sketches un-inverted during the ink sweep.
function makeWash(
  canvas: HTMLCanvasElement,
  spreading: boolean,
  w: number,
  h: number
) {
  const root = document.documentElement;
  root.classList.add('switching-theme');
  const nav = document.querySelector('.nav')?.getBoundingClientRect().bottom || 0;
  const frame = document.querySelector('.page-frame')?.getBoundingClientRect();
  const left = Math.max(0, frame?.left || 0);
  const right = Math.min(w, frame?.right || w);
  const width = Math.max(1, right - left);

  canvas.style.left = `${left}px`;
  canvas.style.width = `${width}px`;
  canvas.width = Math.ceil((canvas.width * width) / w);

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.scale(canvas.width / width, canvas.height / h);
  ctx.translate(-left, 0);

  const holes: [number, number, number, number][] = [];
  const panels: [
    HTMLCanvasElement,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ][] = [];
  const status = document.querySelector('.availability')?.getBoundingClientRect();

  const protectedSelectors =
    '.avatar,.work-media,.project-media :is(img,video),.design-image,.live-demo,.playground,.sketches canvas,.sheet,.shader-surface,.logo-tile,.drawboard-surface';

  for (const el of document.querySelectorAll(protectedSelectors)) {
    const r = el.getBoundingClientRect();
    if (r.bottom <= nav || r.top >= h || r.right <= 0 || r.left >= w) continue;
    const top = Math.max(nav, r.top);

    if (el.matches('.shader-surface')) {
      const footer = el.matches('.footer-art');
      const bottom = footer
        ? (el.parentElement?.querySelector('.footer-meta a')?.getBoundingClientRect()
            .top ?? r.bottom)
        : r.bottom;
      if (bottom <= top) continue;

      const image = document.createElement('canvas');
      image.width = Math.max(1, Math.round(r.width));
      image.height = Math.max(1, Math.round(r.height));
      const paper = spreading ? '#0a0a0a' : '#ffffff';
      const brush = image.getContext('2d', { willReadFrequently: true });
      if (!brush) return null;

      el.dispatchEvent(
        new CustomEvent('inkpreview', { detail: { brush, dark: spreading } })
      );
      brush.globalCompositeOperation = 'destination-over';
      brush.fillStyle = paper;
      brush.fillRect(0, 0, image.width, image.height);
      brush.globalCompositeOperation = 'source-over';

      const ratio = image.height / Math.max(1, r.height);
      const fade = brush.createLinearGradient(0, 0, 0, (bottom - r.top) * ratio);
      fade.addColorStop(0, footer ? paper : `${paper}00`);
      fade.addColorStop(footer ? 0.7 : 0.6, `${paper}00`);
      fade.addColorStop(1, paper);
      brush.fillStyle = fade;
      brush.fillRect(0, 0, image.width, image.height);

      const crop: [number, number, number, number] = [
        0,
        (top - r.top) * ratio,
        image.width,
        (bottom - top) * ratio,
      ];
      panels.push([image, ...crop, r.left, top, r.width, bottom - top]);
    } else {
      holes.push([r.left, top, r.width, r.bottom - top]);
    }
  }

  return (boundary: Path2D, edge: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (!spreading) boundary.rect(0, 0, w, h);
    ctx.clip(boundary, 'evenodd');
    ctx.fillStyle = spreading ? '#f5f5f5' : '#ffffff';
    ctx.fillRect(left, 0, width, h);
    for (const hole of holes) ctx.clearRect(...hole);
    ctx.restore();

    if (left || right < w || panels.length || status) {
      edge.save();
      edge.clip(boundary, 'evenodd');
      edge.fillStyle = spreading ? '#03040a' : '#f4f4f5';
      edge.fillRect(0, 0, left, h);
      edge.fillRect(right, 0, w - right, h);
      for (const panel of panels) edge.drawImage(...panel);
      if (status && status.top >= nav) {
        edge.fillStyle = spreading ? '#84bd93' : '#528662';
        edge.beginPath();
        edge.arc(status.left + 3, status.top + status.height / 2, 3, 0, 2 * Math.PI);
        edge.fill();
      }
      edge.restore();
    }
  };
}
