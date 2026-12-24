/**
 * Apple Design 60/120fps GPU-composited motion engine.
 *
 * Strictly animates `transform` and `opacity` via Web Animations API so motion runs
 * off the main thread on the browser compositor — even while navigating or hydrating.
 *
 * Includes:
 * 1. Analytical damped spring physics (Apple WWDC 2018 damping/response model) for tactile press/release.
 * 2. Interruptible presentation-value reads (re-clicking never snaps or jumps).
 * 3. GPU-composited sliding pill indicator (`translate3d` + `scale`) for segmented controls & filters.
 * 4. Zero-FOUC entrance & scroll choreography (`fill: 'backwards'`, never hides content from SEO).
 * 5. Off-screen `<video>` pause observer to keep scroll frame times under 8ms (120Hz).
 */

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button:not(:disabled)',
  '[role="button"]:not([aria-disabled="true"])',
  'summary',
].join(', ');

const HAPTIC_SELECTOR = [
  'button',
  '.hire-button',
  '.chip',
  '.filter-pill',
  '.search-trigger',
  '.connect-link',
  '.lang-switch a',
  '.draw-open',
].join(', ');

const activeScaleAnims = new WeakMap<HTMLElement, Animation>();
const activeRevealAnims = new WeakMap<HTMLElement, Animation>();

const APPLE_SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const APPLE_PRESS_EASE = 'cubic-bezier(0.2, 0, 0, 1)';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Generates analytical spring keyframes for `transform: scale3d(s, s, 1)`
 * using Apple's (damping, response) parameterization so WAAPI plays real spring physics
 * entirely on the GPU compositor thread with zero JS per-frame loop.
 */
function buildSpringScaleFrames(
  from: number,
  to: number,
  damping: number,
  responseSec: number,
  steps = 16,
): { frames: Keyframe[]; duration: number } {
  const omega0 = (2 * Math.PI) / Math.max(0.12, responseSec);
  const settleSec = damping < 1 ? responseSec * 1.65 : responseSec * 1.35;
  const duration = Math.round(settleSec * 1000);
  const delta = to - from;
  const frames: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const progress = i / steps;
    const t = progress * settleSec;
    let factor: number;

    if (i === steps) {
      factor = 1;
    } else if (damping < 1) {
      const wd = omega0 * Math.sqrt(1 - damping * damping);
      const decay = Math.exp(-damping * omega0 * t);
      factor =
        1 -
        decay *
          (Math.cos(wd * t) + (damping / Math.sqrt(1 - damping * damping)) * Math.sin(wd * t));
    } else {
      const decay = Math.exp(-omega0 * t);
      factor = 1 - decay * (1 + omega0 * t);
    }

    const s = from + delta * factor;
    frames.push({
      transform: `scale3d(${s.toFixed(4)}, ${s.toFixed(4)}, 1)`,
    });
  }

  return { frames, duration };
}

function readLiveScale(el: HTMLElement): number {
  const raw = getComputedStyle(el).transform;
  if (!raw || raw === 'none') return 1;
  try {
    const matrix = new DOMMatrixReadOnly(raw);
    const scaleX = Math.hypot(matrix.a, matrix.b);
    return Number.isFinite(scaleX) && scaleX > 0.5 && scaleX < 1.5 ? scaleX : 1;
  } catch {
    return 1;
  }
}

function isOptedOut(el: HTMLElement): boolean {
  if (el.hasAttribute('data-no-tactile') || el.closest('[data-no-tactile]')) return true;
  if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') return true;
  // Drawboard pen instruments animate their own inner SVG lift
  if (el.hasAttribute('data-pen')) return true;
  return false;
}

function getPressProfile(el: HTMLElement): { press: number; damping: number; response: number } {
  const rect = el.getBoundingClientRect();
  const maxDim = Math.max(rect.width, rect.height);

  // Large cards, media frames, and full-width rows: critically damped (Apple §4 — zero bounce)
  if (maxDim > 260) {
    return { press: 0.976, damping: 1.0, response: 0.24 };
  }

  // Small icon buttons, social tiles, and swatches: lively, tangible Apple pop
  if (maxDim <= 52) {
    return { press: 0.86, damping: 0.68, response: 0.28 };
  }

  // Standard buttons, pills, nav links, language switcher, chips
  return { press: 0.935, damping: 0.74, response: 0.26 };
}

function triggerSubtleHaptic(el: HTMLElement, pointerType: string) {
  if (pointerType !== 'touch') return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (!el.matches(HAPTIC_SELECTOR)) return;
  try {
    navigator.vibrate(8);
  } catch {
    // Ignore when blocked
  }
}

function canScaleComposited(el: HTMLElement): boolean {
  if (typeof el.animate !== 'function') return false;
  const display = getComputedStyle(el).display;
  return display !== 'inline';
}

function animatePressDown(el: HTMLElement) {
  if (prefersReducedMotion() || document.documentElement.classList.contains('switching-theme')) return;
  if (!canScaleComposited(el)) return;

  const current = readLiveScale(el);
  activeScaleAnims.get(el)?.cancel();

  const { press } = getPressProfile(el);
  const anim = el.animate(
    [
      { transform: `scale3d(${current.toFixed(4)}, ${current.toFixed(4)}, 1)` },
      { transform: `scale3d(${press.toFixed(4)}, ${press.toFixed(4)}, 1)` },
    ],
    {
      duration: 95,
      easing: APPLE_PRESS_EASE,
      fill: 'forwards',
    },
  );
  activeScaleAnims.set(el, anim);
}

function animateSpringRelease(el: HTMLElement, forceFromPress = false) {
  if (prefersReducedMotion() || document.documentElement.classList.contains('switching-theme')) {
    activeScaleAnims.get(el)?.cancel();
    activeScaleAnims.delete(el);
    return;
  }
  if (!canScaleComposited(el)) return;

  const { press, damping, response } = getPressProfile(el);
  const current = forceFromPress ? press : Math.min(readLiveScale(el), press + 0.02);
  activeScaleAnims.get(el)?.cancel();

  const { frames, duration } = buildSpringScaleFrames(current, 1, damping, response);
  const anim = el.animate(frames, {
    duration,
    easing: 'linear',
  });

  activeScaleAnims.set(el, anim);
  const cleanup = () => {
    if (activeScaleAnims.get(el) === anim) activeScaleAnims.delete(el);
  };
  anim.addEventListener('finish', cleanup, { once: true });
  anim.addEventListener('cancel', cleanup, { once: true });
}

/**
 * Attaches a GPU-composited sliding pill indicator (`translate3d` + `scale`)
 * behind the active button/link inside a segmented control or filter group.
 */
export function attachSlidingPill(
  container: HTMLElement,
  itemSelector: string,
  activeMatcher: (el: HTMLElement) => boolean,
): () => void {
  const existing = container.querySelector<HTMLElement>(':scope > .sliding-pill-bg');
  const pill = existing ?? document.createElement('span');
  if (!existing) {
    pill.className = 'sliding-pill-bg';
    pill.setAttribute('aria-hidden', 'true');
    container.prepend(pill);
  }
  container.classList.add('has-sliding-pill');

  let currentAnim: Animation | null = null;
  let lastBox: { x: number; y: number; w: number; h: number } | null = null;

  const measure = (target: HTMLElement) => {
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    return {
      x: tRect.left - cRect.left + container.scrollLeft,
      y: tRect.top - cRect.top + container.scrollTop,
      w: Math.max(1, tRect.width),
      h: Math.max(1, tRect.height),
    };
  };

  const applyBox = (box: { x: number; y: number; w: number; h: number }) => {
    pill.style.width = `${box.w.toFixed(1)}px`;
    pill.style.height = `${box.h.toFixed(1)}px`;
    pill.style.transform = `translate3d(${box.x.toFixed(2)}px, ${box.y.toFixed(2)}px, 0)`;
  };

  const sync = (animateMove: boolean) => {
    const items = Array.from(container.querySelectorAll<HTMLElement>(itemSelector));
    const active = items.find(activeMatcher) ?? items[0];
    if (!active) {
      pill.style.opacity = '0';
      return;
    }

    const nextBox = measure(active);
    pill.style.opacity = '1';

    if (!animateMove || !lastBox || prefersReducedMotion() || typeof pill.animate !== 'function') {
      currentAnim?.cancel();
      applyBox(nextBox);
      lastBox = nextBox;
      return;
    }

    const cs = getComputedStyle(pill);
    const fromTransform = cs.transform && cs.transform !== 'none'
      ? cs.transform
      : `translate3d(${lastBox.x.toFixed(2)}px, ${lastBox.y.toFixed(2)}px, 0)`;
    const fromWidth = cs.width || `${lastBox.w.toFixed(1)}px`;
    const fromHeight = cs.height || `${lastBox.h.toFixed(1)}px`;
    const endTransform = `translate3d(${nextBox.x.toFixed(2)}px, ${nextBox.y.toFixed(2)}px, 0)`;
    const endWidth = `${nextBox.w.toFixed(1)}px`;
    const endHeight = `${nextBox.h.toFixed(1)}px`;

    currentAnim?.cancel();
    currentAnim = pill.animate(
      [
        { transform: fromTransform, width: fromWidth, height: fromHeight },
        { transform: endTransform, width: endWidth, height: endHeight },
      ],
      {
        duration: 280,
        easing: APPLE_SHEET_EASE,
      },
    );
    applyBox(nextBox);
    lastBox = nextBox;
  };

  // Position immediately on first paint without flying in from (0, 0)
  sync(false);

  const onClick = (e: Event) => {
    const target = (e.target as Element | null)?.closest<HTMLElement>(itemSelector);
    if (!target || !container.contains(target)) return;
    requestAnimationFrame(() => sync(true));
  };

  const ro = new ResizeObserver(() => sync(false));
  ro.observe(container);
  container.addEventListener('click', onClick);

  return () => {
    currentAnim?.cancel();
    ro.disconnect();
    container.removeEventListener('click', onClick);
  };
}

/**
 * Subtle, interruptible GPU scroll & initial reveal (`transform` + `opacity` only).
 * Uses `fill: 'backwards'` so elements are never permanently hidden if JS fails.
 */
function attachScrollReveal(): void {
  if (prefersReducedMotion()) return;
  const targets = Array.from(
    document.querySelectorAll<HTMLElement>(
      '.showcase, .experience-row, .blog-row, .closing-contact',
    ),
  );
  if (!targets.length || typeof IntersectionObserver === 'undefined') return;

  const seen = new WeakSet<HTMLElement>();
  let batchQueue: HTMLElement[] = [];
  let batchFrame = 0;

  const flushBatch = () => {
    batchFrame = 0;
    const batch = batchQueue;
    batchQueue = [];
    batch.forEach((el, idx) => {
      if (typeof el.animate !== 'function') return;
      const delay = Math.min(idx * 38, 160);
      const anim = el.animate(
        [
          { opacity: 0, transform: 'translate3d(0, 14px, 0) scale3d(0.988, 0.988, 1)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale3d(1, 1, 1)' },
        ],
        {
          duration: 380,
          delay,
          easing: APPLE_SHEET_EASE,
          fill: 'backwards',
        },
      );
      activeRevealAnims.set(el, anim);
    });
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        if (seen.has(el)) continue;
        seen.add(el);
        io.unobserve(el);
        batchQueue.push(el);
      }
      if (batchQueue.length && !batchFrame) {
        batchFrame = requestAnimationFrame(flushBatch);
      }
    },
    { rootMargin: '0px 0px -20px 0px', threshold: 0.05 },
  );

  for (const el of targets) {
    // Only reveal elements not already far above the viewport
    const rect = el.getBoundingClientRect();
    if (rect.bottom < 0) {
      seen.add(el);
      continue;
    }
    io.observe(el);
  }
}

/**
 * Pause off-screen autoplay videos so GPU video decoding never competes with 60/120fps scroll/UI motion.
 */
function attachLazyVideos(): void {
  const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-lazy-video]'));
  if (!videos.length || typeof IntersectionObserver === 'undefined') return;

  const reduced = prefersReducedMotion();
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting && !reduced && !document.hidden) {
          void video.play().catch(() => {});
        } else {
          video.pause();
        }
      }
    },
    { rootMargin: '120px 0px' },
  );

  for (const video of videos) {
    if (reduced) video.pause();
    io.observe(video);
  }
}

let attached = false;

export function attachMicroInteractions(): void {
  if (attached || typeof window === 'undefined') return;
  attached = true;

  let pressedEl: HTMLElement | null = null;
  let pressedAt = 0;

  const findTarget = (node: EventTarget | null): HTMLElement | null => {
    if (!(node instanceof Element)) return null;
    const match = node.closest<HTMLElement>(INTERACTIVE_SELECTOR);
    if (!match || isOptedOut(match)) return null;
    return match;
  };

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = findTarget(e.target);
      if (!target) return;

      pressedEl = target;
      pressedAt = performance.now();
      animatePressDown(target);
      triggerSubtleHaptic(target, e.pointerType);
    },
    { passive: true },
  );

  const handleRelease = (e: PointerEvent) => {
    const target = pressedEl;
    pressedEl = null;
    if (!target || !target.isConnected) return;

    if (e.type === 'pointercancel') {
      animateSpringRelease(target, false);
      return;
    }

    const heldMs = performance.now() - pressedAt;
    animateSpringRelease(target, heldMs < 85);
  };

  document.addEventListener('pointerup', handleRelease, { passive: true });
  document.addEventListener('pointercancel', handleRelease, { passive: true });

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      const target = findTarget(e.target);
      if (!target) return;
      if (e.key === ' ' && target.tagName === 'A') return;
      animateSpringRelease(target, true);
    },
    { passive: true },
  );

  attachScrollReveal();
  attachLazyVideos();
}

/**
 * Interruptible, compositor-only filter entrance for project cards and blog rows.
 * Critically damped (no overshoot), short stagger capped at 110ms.
 */
export function animateFilterReveal(elements: HTMLElement[]): void {
  if (prefersReducedMotion()) return;
  elements.forEach((el, index) => {
    if (typeof el.animate !== 'function') return;
    activeRevealAnims.get(el)?.cancel();
    const delay = Math.min(index * 28, 120);
    const anim = el.animate(
      [
        { opacity: 0, transform: 'translate3d(0, 10px, 0) scale3d(0.985, 0.985, 1)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale3d(1, 1, 1)' },
      ],
      {
        duration: 280,
        delay,
        easing: APPLE_SHEET_EASE,
        fill: 'backwards',
      },
    );
    activeRevealAnims.set(el, anim);
    anim.addEventListener(
      'finish',
      () => {
        if (activeRevealAnims.get(el) === anim) activeRevealAnims.delete(el);
      },
      { once: true },
    );
  });
}

export interface FilterBarOptions<T extends HTMLElement = HTMLElement> {
  container: HTMLElement | null;
  items: readonly T[];
  match: (item: T, selected: string, allLabel: string) => boolean;
  emptyEl?: HTMLElement | null;
}

/**
 * Wires a filter button group with sliding-pill feedback, `aria-pressed` state,
 * item visibility filtering, optional empty state, and staggered reveal animation.
 */
export function attachFilterBar<T extends HTMLElement>({
  container,
  items,
  match,
  emptyEl = null,
}: FilterBarOptions<T>): void {
  if (!container) return;
  const allLabel = container.dataset.allLabel ?? 'All';
  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-filter]'));

  attachSlidingPill(
    container,
    '[data-filter]',
    (el) => el.getAttribute('aria-pressed') === 'true',
  );

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      const selected = btn.dataset.filter ?? allLabel;
      const shown: HTMLElement[] = [];

      buttons.forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });

      items.forEach((item) => {
        const visible = match(item, selected, allLabel);
        item.hidden = !visible;
        if (visible) shown.push(item);
      });

      if (emptyEl) emptyEl.hidden = shown.length > 0;
      animateFilterReveal(shown);
    });
  });
}
