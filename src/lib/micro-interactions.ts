/**
 * Apple-style 60/120fps compositor-only micro-interactions.
 *
 * - Instant press feedback lives in CSS `:active` (0ms latency via individual `scale`).
 * - Release spring uses Web Animations API on the individual `scale` property so it
 *   runs on the GPU compositor thread without colliding with `transform` (translate/rotate).
 * - Every animation is 100% interruptible: re-clicking reads the live presentation scale
 *   and smoothly redirects from there.
 * - Respects `prefers-reduced-motion: reduce` and pauses during `.switching-theme`.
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
  '.draw-open',
].join(', ');

const activeAnimations = new WeakMap<HTMLElement, Animation>();

const APPLE_EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const APPLE_SPRING_SETTLE = 'cubic-bezier(0.18, 0.89, 0.32, 1.12)';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isOptedOut(el: HTMLElement): boolean {
  if (el.hasAttribute('data-no-tactile') || el.closest('[data-no-tactile]')) return true;
  if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') return true;
  if (el.tagName === 'A' && !el.closest('.nav, #contact, .project-note, .work-media, .blog-list, .search-results, .book-head, .footer-meta, .section-heading, .board-head, .hire-actions, .inset, nav, article, header')) {
    return false;
  }
  return false;
}

function readPresentationScale(el: HTMLElement, fallback: number): number {
  const raw = getComputedStyle(el).scale;
  if (!raw || raw === 'none') return fallback;
  const parsed = Number.parseFloat(raw.split(' ')[0] ?? '');
  return Number.isFinite(parsed) && parsed > 0.5 && parsed < 1.5 ? parsed : fallback;
}

function getTier(el: HTMLElement): { press: number; peak: number; duration: number; easing: string } {
  const rect = el.getBoundingClientRect();
  const maxDim = Math.max(rect.width, rect.height);

  // Large cards, media frames, and full-width rows: critically damped (no overshoot)
  if (maxDim > 260) {
    return { press: 0.986, peak: 1, duration: 220, easing: APPLE_EASE_OUT };
  }

  // Small square icon buttons, social tiles, and swatches: crisp tactile pop
  if (maxDim <= 52) {
    return { press: 0.91, peak: 1.028, duration: 250, easing: APPLE_SPRING_SETTLE };
  }

  // Standard buttons, pills, nav links, and chips: subtle responsive settle
  return { press: 0.96, peak: 1.012, duration: 230, easing: APPLE_EASE_OUT };
}

function triggerSubtleHaptic(el: HTMLElement, pointerType: string) {
  if (pointerType !== 'touch') return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (!el.matches(HAPTIC_SELECTOR)) return;
  try {
    navigator.vibrate(6);
  } catch {
    // Ignore on browsers that block vibration
  }
}

function runReleaseSpring(el: HTMLElement, fromPress?: number) {
  if (prefersReducedMotion()) return;
  if (document.documentElement.classList.contains('switching-theme')) return;
  if (typeof el.animate !== 'function') return;

  // Inline `display: inline` anchors cannot scale cleanly on the compositor
  const display = getComputedStyle(el).display;
  if (display === 'inline') return;

  const prev = activeAnimations.get(el);
  const tier = getTier(el);
  const startScale = readPresentationScale(el, fromPress ?? tier.press);
  prev?.cancel();

  const keyframes: Keyframe[] =
    tier.peak > 1
      ? [
          { scale: String(Math.min(startScale, tier.press)) },
          { scale: String(tier.peak), offset: 0.58 },
          { scale: '1' },
        ]
      : [{ scale: String(Math.min(startScale, tier.press)) }, { scale: '1' }];

  const anim = el.animate(keyframes, {
    duration: tier.duration,
    easing: tier.easing,
  });

  activeAnimations.set(el, anim);
  anim.addEventListener(
    'finish',
    () => {
      if (activeAnimations.get(el) === anim) activeAnimations.delete(el);
    },
    { once: true },
  );
  anim.addEventListener(
    'cancel',
    () => {
      if (activeAnimations.get(el) === anim) activeAnimations.delete(el);
    },
    { once: true },
  );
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

      // Interrupt any lingering release spring immediately so press feels 0ms-instant
      activeAnimations.get(target)?.cancel();
      pressedEl = target;
      pressedAt = performance.now();
      triggerSubtleHaptic(target, e.pointerType);
    },
    { passive: true },
  );

  const handleRelease = (e: PointerEvent) => {
    const target = pressedEl;
    pressedEl = null;
    if (!target || !target.isConnected) return;

    // On touch drags/scrolls (pointercancel), settle gently back without pop
    if (e.type === 'pointercancel') {
      runReleaseSpring(target, 0.985);
      return;
    }

    // Even very fast taps (< 70ms) get a crisp, visible compositor settle
    const heldMs = performance.now() - pressedAt;
    const tier = getTier(target);
    runReleaseSpring(target, heldMs < 70 ? tier.press : undefined);
  };

  document.addEventListener('pointerup', handleRelease, { passive: true });
  document.addEventListener('pointercancel', handleRelease, { passive: true });

  // Keyboard activation feedback (Enter / Space) so keyboard users get the same tactile feel
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      const target = findTarget(e.target);
      if (!target) return;
      if (e.key === ' ' && target.tagName === 'A') return;
      runReleaseSpring(target);
    },
    { passive: true },
  );
}

/**
 * Interruptible, compositor-only filter entrance for project cards and blog rows.
 * Critically damped (no bounce), short stagger capped at 110ms.
 */
export function animateFilterReveal(elements: HTMLElement[]): void {
  if (prefersReducedMotion()) return;
  elements.forEach((el, index) => {
    if (typeof el.animate !== 'function') return;
    activeAnimations.get(el)?.cancel();
    const delay = Math.min(index * 22, 110);
    const anim = el.animate(
      [
        { opacity: 0, translate: '0 8px', scale: '0.992' },
        { opacity: 1, translate: '0 0', scale: '1' },
      ],
      {
        duration: 240,
        delay,
        easing: APPLE_EASE_OUT,
        fill: 'backwards',
      },
    );
    activeAnimations.set(el, anim);
    anim.addEventListener(
      'finish',
      () => {
        if (activeAnimations.get(el) === anim) activeAnimations.delete(el);
      },
      { once: true },
    );
  });
}
