import { useEffect, useRef, useState } from 'react';
import { readCssMs } from '../lib/css-tokens';
import { renderSketch, type SketchEntry } from '../lib/drawboard-ink';
import {
  fetchSketches,
  getSavedAdminKey,
  readCachedSketches,
  removeSketch,
  setSavedAdminKey,
  verifyAdminKey,
} from '../lib/guestbook-store';
import { localizePath, uiText, type Locale } from '../lib/i18n';

function SketchCanvas({
  entry,
  width = 400,
  height = 250,
}: {
  entry: SketchEntry;
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current) renderSketch(ref.current, entry);
  }, [entry]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className="block h-full w-full rounded-[inherit] bg-[#fbf9f2] shadow-[inset_0_0_0_1px_rgba(33,33,30,0.08)]"
    />
  );
}

interface Props {
  mode?: 'strip' | 'grid';
  locale?: Locale;
}

export default function GuestbookStrip({ mode = 'strip', locale = 'en' }: Props) {
  const t = uiText[locale].guestbook;
  const drawboardHref = localizePath('/drawboard', locale);
  const galleryHref = localizePath('/drawboard/gallery', locale);
  const [sketches, setSketches] = useState<SketchEntry[]>([]);
  const [canModerate, setCanModerate] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [showAdminPrompt, setShowAdminPrompt] = useState(false);
  const [adminInput, setAdminInput] = useState('');
  const [adminError, setAdminError] = useState('');
  const [loading, setLoading] = useState(true);
  const [instantReveal, setInstantReveal] = useState(false);

  const [selected, setSelected] = useState<SketchEntry | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [moving, setMoving] = useState(true);
  const [canLoop, setCanLoop] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const movingRef = useRef(true);
  const adminWrapRef = useRef<HTMLDivElement>(null);
  const adminInputBoxRef = useRef<HTMLDivElement>(null);
  const adminShakeTimerRef = useRef<number | undefined>(undefined);
  const adminRevertTimerRef = useRef<number | undefined>(undefined);

  const reload = async (keyOverride?: string) => {
    const activeKey = keyOverride ?? getSavedAdminKey();
    setAdminKey(activeKey);
    const result = await fetchSketches(activeKey);
    setSketches(result.entries);
    setCanModerate(result.canModerate);
    setIsAdmin(result.isAdmin);
    setLoading(false);
  };

  useEffect(() => {
    // Hydrate from last real D1 response in this tab (if any) without flashing seed doodles.
    const cached = readCachedSketches();
    if (cached) {
      setSketches(cached);
      setInstantReveal(true);
      setLoading(false);
    }
    void reload();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const initial = !reduced.matches;
    movingRef.current = initial;
    setMoving(initial);

    if (mode !== 'grid') return;

    // Hidden admin trigger: open /drawboard/gallery?admin (or #admin) or press Shift+Alt+A.
    const url = new URL(window.location.href);
    if (url.searchParams.has('admin') || url.hash === '#admin') {
      setShowAdminPrompt(true);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setShowAdminPrompt(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(adminShakeTimerRef.current);
      window.clearTimeout(adminRevertTimerRef.current);
    };
  }, [mode]);

  useEffect(() => {
    movingRef.current = moving;
  }, [moving]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected) {
      setConfirmingDelete(false);
      setDeleteError('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
    rootRef.current?.dispatchEvent(new CustomEvent('guestbook-sync'));
  }, [selected]);

  // GPU-composited 60/120fps infinite marquee with seamless native touch/wheel scroll handoff
  useEffect(() => {
    if (mode !== 'strip' || !sketches.length) return;
    const strip = stripRef.current;
    const track = trackRef.current;
    const root = rootRef.current;
    if (!strip || !track || !root) return;

    const PX_PER_MS = 0.028;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let span = 0;
    let offset = 0;
    let anim: Animation | null = null;
    let manual = false;
    let near = true;
    let hovered = false;
    let focused = false;
    let touching = false;
    let resumeTimer: number | undefined;

    const normalize = (x: number) => {
      if (!span) return 0;
      return ((x % span) + span) % span;
    };

    const readAnimOffset = () => {
      if (!anim || !span) return offset;
      const t = Number(anim.currentTime ?? 0);
      if (!Number.isFinite(t)) return offset;
      return normalize(t * PX_PER_MS);
    };

    const shouldPlay = () =>
      Boolean(
        span &&
          canLoop &&
          !manual &&
          movingRef.current &&
          near &&
          !hovered &&
          !focused &&
          !touching &&
          !resumeTimer &&
          !reduced.matches &&
          !document.hidden &&
          !document.querySelector('.switching-theme,dialog[open]')
      );

    const stopAnim = () => {
      if (!anim) return;
      offset = readAnimOffset();
      anim.cancel();
      anim = null;
    };

    const ensureAnim = () => {
      if (!span || !canLoop || manual || typeof track.animate !== 'function') return;
      if (!anim) {
        strip.scrollLeft = span;
        anim = track.animate(
          [
            { transform: 'translate3d(0, 0, 0)' },
            { transform: `translate3d(${-span}px, 0, 0)` },
          ],
          {
            duration: span / PX_PER_MS,
            iterations: Infinity,
            easing: 'linear',
          }
        );
        anim.currentTime = offset / PX_PER_MS;
      }
      if (shouldPlay()) {
        if (anim.playState !== 'running') anim.play();
      } else if (anim.playState === 'running') {
        offset = readAnimOffset();
        anim.pause();
      }
    };

    const sync = () => {
      if (!span || !canLoop) {
        stopAnim();
        return;
      }
      if (manual) return;
      ensureAnim();
    };

    const enterManual = () => {
      if (!span || !canLoop || manual) return;
      manual = true;
      stopAnim();
      strip.scrollLeft = span + offset;
    };

    const exitManual = () => {
      if (!manual || touching) return;
      manual = false;
      if (span && canLoop) {
        offset = normalize(strip.scrollLeft - span);
        strip.scrollLeft = span;
      }
      sync();
    };

    const scheduleResume = () => {
      window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        resumeTimer = undefined;
        exitManual();
      }, 1100);
    };

    const measure = () => {
      const firstCard = track.firstElementChild as HTMLElement | null;
      const cardWidth = firstCard?.getBoundingClientRect().width || 200;
      const secondCopyCard = track.children[sketches.length] as HTMLElement | undefined;
      const measuredSpan =
        canLoop && secondCopyCard && firstCard
          ? secondCopyCard.getBoundingClientRect().left - firstCard.getBoundingClientRect().left
          : sketches.length * cardWidth;
      const viewport = strip.clientWidth;
      const shouldLoop = measuredSpan > viewport + 1;

      if (shouldLoop !== canLoop) {
        stopAnim();
        setCanLoop(shouldLoop);
        return;
      }

      if (!shouldLoop) {
        span = 0;
        offset = 0;
        stopAnim();
        return;
      }

      if (Math.abs(measuredSpan - span) > 0.5) {
        offset = readAnimOffset();
        stopAnim();
        span = measuredSpan;
        offset = normalize(offset);
        if (!manual) strip.scrollLeft = span;
      }
      sync();
    };

    const onPointerEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        hovered = true;
        sync();
      }
    };

    const onPointerLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        hovered = false;
        sync();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      focused = (e.target as HTMLElement | null)?.matches(':focus-visible') ?? false;
      sync();
    };

    const onFocusOut = () => {
      focused = false;
      sync();
    };

    const onTouchStart = () => {
      if (!span || !canLoop) return;
      touching = true;
      window.clearTimeout(resumeTimer);
      resumeTimer = undefined;
      enterManual();
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!touching || Array.from(e.touches).some((t) => strip.contains(t.target as Node))) return;
      touching = false;
      scheduleResume();
    };

    const onWheel = (e: WheelEvent) => {
      if (!span || !canLoop) return;
      if (Math.abs(e.deltaX) > 0 || (e.shiftKey && Math.abs(e.deltaY) > 0)) {
        enterManual();
        scheduleResume();
      }
    };

    const onScroll = () => {
      if (!manual || touching) return;
      if (span) {
        const minX = span * 0.25;
        const maxX = span * 1.75;
        if (strip.scrollLeft < minX) strip.scrollLeft += span;
        else if (strip.scrollLeft > maxX) strip.scrollLeft -= span;
      }
      scheduleResume();
    };

    const onReducedChange = () => {
      const next = !reduced.matches;
      movingRef.current = next;
      setMoving(next);
      sync();
    };

    const onTogglePlay = () => {
      window.clearTimeout(resumeTimer);
      resumeTimer = undefined;
      if (manual && !touching) {
        exitManual();
        return;
      }
      sync();
    };

    const ro = new ResizeObserver(measure);
    ro.observe(strip);

    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        sync();
      },
      { rootMargin: '200px 0px' }
    );
    io.observe(root);

    strip.addEventListener('pointerenter', onPointerEnter);
    strip.addEventListener('pointerleave', onPointerLeave);
    strip.addEventListener('focusin', onFocusIn);
    strip.addEventListener('focusout', onFocusOut);
    strip.addEventListener('touchstart', onTouchStart, { passive: true });
    strip.addEventListener('touchend', onTouchEnd, { passive: true });
    strip.addEventListener('touchcancel', onTouchEnd, { passive: true });
    strip.addEventListener('wheel', onWheel, { passive: true });
    strip.addEventListener('scroll', onScroll, { passive: true });
    root.addEventListener('guestbook-sync', onTogglePlay);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', onReducedChange);

    measure();

    return () => {
      stopAnim();
      window.clearTimeout(resumeTimer);
      ro.disconnect();
      io.disconnect();
      strip.removeEventListener('pointerenter', onPointerEnter);
      strip.removeEventListener('pointerleave', onPointerLeave);
      strip.removeEventListener('focusin', onFocusIn);
      strip.removeEventListener('focusout', onFocusOut);
      strip.removeEventListener('touchstart', onTouchStart);
      strip.removeEventListener('touchend', onTouchEnd);
      strip.removeEventListener('touchcancel', onTouchEnd);
      strip.removeEventListener('wheel', onWheel);
      strip.removeEventListener('scroll', onScroll);
      root.removeEventListener('guestbook-sync', onTogglePlay);
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', onReducedChange);
    };
  }, [mode, sketches, canLoop]);

  const handleTogglePause = () => {
    const next = !moving;
    movingRef.current = next;
    setMoving(next);
    rootRef.current?.dispatchEvent(new CustomEvent('guestbook-sync'));
  };

  const handleDelete = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    const ok = await removeSketch(id, adminKey);
    setDeleting(false);
    if (!ok) {
      setDeleteError(t.deleteFailed);
      return;
    }
    setSketches((prev) => prev.filter((item) => item.id !== id));
    setConfirmingDelete(false);
    setSelected(null);
  };

  const clearAdminErrorVisuals = () => {
    window.clearTimeout(adminRevertTimerRef.current);
    adminRevertTimerRef.current = undefined;
    adminWrapRef.current?.classList.remove('is-error');
    adminInputBoxRef.current?.classList.remove('is-error');
  };

  const triggerAdminShake = (message: string) => {
    setAdminError(message);
    const wrap = adminWrapRef.current;
    const box = adminInputBoxRef.current;
    if (!wrap || !box) return;

    wrap.classList.add('is-error');
    box.classList.add('is-error');

    box.classList.remove('is-shaking');
    void box.offsetWidth;
    box.classList.add('is-shaking');

    const shakeMs = readCssMs('--shake-dur-a', 80) * 2 + readCssMs('--shake-dur-b', 60) * 2;
    window.clearTimeout(adminShakeTimerRef.current);
    adminShakeTimerRef.current = window.setTimeout(() => {
      box.classList.remove('is-shaking');
    }, shakeMs + 20);

    window.clearTimeout(adminRevertTimerRef.current);
    const hold = readCssMs('--revert-hold', 3000);
    adminRevertTimerRef.current = window.setTimeout(() => {
      adminRevertTimerRef.current = undefined;
      wrap.classList.remove('is-error');
      box.classList.remove('is-error');
    }, shakeMs + hold);
  };

  const handleAdminSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const candidate = adminInput.trim();
    if (!candidate) {
      triggerAdminShake(t.wrongPassword);
      return;
    }
    clearAdminErrorVisuals();
    setAdminError('');
    const valid = await verifyAdminKey(candidate);
    if (!valid) {
      triggerAdminShake(t.wrongPassword);
      return;
    }
    setSavedAdminKey(candidate);
    setAdminInput('');
    setShowAdminPrompt(false);
    const cleanUrl = new URL(window.location.href);
    if (cleanUrl.searchParams.has('admin') || cleanUrl.hash === '#admin') {
      cleanUrl.searchParams.delete('admin');
      if (cleanUrl.hash === '#admin') cleanUrl.hash = '';
      window.history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    }
    await reload(candidate);
  };

  const handleAdminLogout = async () => {
    setSavedAdminKey('');
    await reload('');
  };

  const canDeleteSelected = Boolean(selected && (selected.canDelete || selected.mine || isAdmin));

  // Render 3 copies when looping in strip mode so scrolling wraps seamlessly in either direction
  const stripCopies = canLoop
    ? [
        ...sketches.map((entry) => ({ entry, copy: true, key: `pre-${entry.id}` })),
        ...sketches.map((entry) => ({ entry, copy: false, key: `main-${entry.id}` })),
        ...sketches.map((entry) => ({ entry, copy: true, key: `post-${entry.id}` })),
      ]
    : sketches.map((entry) => ({ entry, copy: false, key: `main-${entry.id}` }));

  const revealed = !loading;
  const skelClass = [
    't-skel',
    'guest-skel',
    mode === 'grid' ? 'guest-skel-grid' : '',
    revealed ? 'is-revealed' : '',
    instantReveal ? 'is-resetting' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={rootRef} id="guestbook" className={mode === 'strip' ? 'inset' : 'inset pb-14'}>
      {mode === 'strip' && (
        <div className="book-head">
          <h2>{t.heading}</h2>
          <a href={drawboardHref} className="draw-open">
            {t.drawOne}
          </a>
          <a href={galleryHref}>{t.viewGallery}</a>
        </div>
      )}

      {mode === 'strip' ? (
        <>
          <div className={skelClass} data-state={revealed ? 'revealed' : 'loading'} aria-busy={loading ? 'true' : undefined}>
            <div className={`t-skel-skeleton${!revealed ? ' is-pulsing' : ''}`} aria-hidden="true">
              <div className="guest-strip">
                <div className="sketches">
                  {[0, 1, 2, 3].map((slot) => (
                    <figure key={`skeleton-${slot}`}>
                      <div className="aspect-[8/5] w-full rounded-[10px] border border-[var(--line)] bg-[var(--gutter)]" />
                      <figcaption>
                        <span className="inline-block h-[12px] w-16 rounded bg-[var(--gutter)] align-middle" />
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            </div>
            <div className="t-skel-content">
              <div ref={stripRef} className="guest-strip">
                <div ref={trackRef} className={canLoop ? 'sketches is-looping' : 'sketches'}>
                  {stripCopies.map(({ entry, copy, key }) => (
                    <figure key={key} aria-hidden={copy ? 'true' : undefined}>
                      <button
                        type="button"
                        tabIndex={copy ? -1 : undefined}
                        onClick={() => setSelected(entry)}
                        aria-label={t.openSketch(entry.artist)}
                        className="block aspect-[8/5] w-full cursor-zoom-in overflow-hidden rounded-[10px] transition-[filter] hover:brightness-[0.97]"
                      >
                        <SketchCanvas entry={entry} />
                      </button>
                      <figcaption>{entry.artist}</figcaption>
                    </figure>
                  ))}
                </div>
              </div>

              {!loading && sketches.length === 0 && (
                <p className="mt-2 text-[13px] text-[var(--type-muted)]">{t.emptyStrip}</p>
              )}
            </div>
          </div>

          {canLoop && (
            <div className="book-foot">
              <button type="button" className="pause-strip" onClick={handleTogglePause}>
                {moving ? t.pauseGallery : t.playGallery}
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className={skelClass} data-state={revealed ? 'revealed' : 'loading'} aria-busy={loading ? 'true' : undefined}>
            <div className={`t-skel-skeleton${!revealed ? ' is-pulsing' : ''}`} aria-hidden="true">
              <div className="sketches grid grid-cols-1 gap-5 sm:grid-cols-2">
                {[0, 1, 2, 3].map((slot) => (
                  <figure key={`grid-skeleton-${slot}`} className="m-0">
                    <div className="aspect-[8/5] w-full rounded-[12px] border border-[var(--line)] bg-[var(--gutter)]" />
                    <figcaption className="mt-2 flex items-center justify-between gap-2">
                      <span className="inline-block h-[16px] w-24 rounded bg-[var(--gutter)]" />
                      <span className="inline-block h-[12px] w-16 rounded bg-[var(--gutter)]" />
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
            <div className="t-skel-content">
              {!loading && sketches.length === 0 ? (
                <p className="py-12 text-center text-[14px] text-[var(--type-muted)]">
                  {t.emptyGrid}
                </p>
              ) : (
                <div className="sketches grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {sketches.map((entry) => (
                    <figure key={entry.id} className="m-0">
                      <button
                        type="button"
                        onClick={() => setSelected(entry)}
                        aria-label={t.openSketch(entry.artist)}
                        className="block aspect-[8/5] w-full cursor-zoom-in overflow-hidden rounded-[12px] transition-[filter] hover:brightness-[0.97]"
                      >
                        <SketchCanvas entry={entry} width={480} height={300} />
                      </button>
                      <figcaption className="mt-2 flex items-center justify-between gap-2 text-[13px] text-[var(--type-muted)]">
                        <span className="truncate font-[family-name:var(--hand)] text-[20px] leading-[22px] text-[var(--type-body)]">
                          {entry.artist}
                        </span>
                        <span className="font-[family-name:var(--mono)] text-[11px]">{entry.createdAt}</span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </div>
          </div>

          {canModerate && (isAdmin || showAdminPrompt) && (
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-5 text-[12.5px] text-[var(--type-muted)]">
              {isAdmin ? (
                <>
                  <span>{t.adminActive}</span>
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="font-medium text-[var(--ink)] hover:underline hover:underline-offset-4"
                  >
                    {t.exitAdmin}
                  </button>
                </>
              ) : (
                <form onSubmit={handleAdminSubmit} className="w-full">
                  <div ref={adminWrapRef} className="t-input-wrap flex w-full flex-wrap items-center gap-2">
                    <div
                      ref={adminInputBoxRef}
                      className="t-input admin-shake border border-[var(--line)] bg-[var(--gutter)]"
                    >
                      <input
                        type="password"
                        value={adminInput}
                        onChange={(e) => {
                          setAdminInput(e.target.value);
                          clearAdminErrorVisuals();
                        }}
                        placeholder={t.adminPlaceholder}
                        autoFocus
                        className="h-8 w-48 border-0 bg-transparent px-2.5 text-[13px] text-[var(--ink)] outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-8 bg-[var(--ink)] px-3 text-[12.5px] font-medium text-[var(--paper)]"
                    >
                      {t.unlock}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearAdminErrorVisuals();
                        setShowAdminPrompt(false);
                        setAdminError('');
                        const cleanUrl = new URL(window.location.href);
                        if (cleanUrl.searchParams.has('admin') || cleanUrl.hash === '#admin') {
                          cleanUrl.searchParams.delete('admin');
                          if (cleanUrl.hash === '#admin') cleanUrl.hash = '';
                          window.history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
                        }
                      }}
                      className="h-8 px-2 hover:text-[var(--ink)]"
                    >
                      {t.cancel}
                    </button>
                    <span className="t-error-msg text-[#b4232a] dark:text-[#ff8989]" role="alert">
                      {adminError || '\u00a0'}
                    </span>
                  </div>
                </form>
              )}
            </div>
          )}
        </>
      )}

      <dialog
        ref={dialogRef}
        className="sketch-viewer"
        aria-label={t.previewAria}
        onClose={() => {
          setConfirmingDelete(false);
          setDeleteError('');
          setSelected(null);
          rootRef.current?.dispatchEvent(new CustomEvent('guestbook-sync'));
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current && !deleting) dialogRef.current?.close();
        }}
      >
        {selected && (
          <>
            <div className="sketch-head">
              <span>{selected.artist}</span>
              {canDeleteSelected && !confirmingDelete && (
                <button
                  type="button"
                  className="remove-sketch"
                  onClick={() => setConfirmingDelete(true)}
                >
                  {t.delete}
                </button>
              )}
              <button
                type="button"
                className="close-sketch"
                disabled={deleting}
                onClick={() => dialogRef.current?.close()}
              >
                {t.close}
              </button>
            </div>
            <section>
              <SketchCanvas entry={selected} width={1600} height={1000} />
            </section>
            {confirmingDelete && (
              <div className="confirm-sketch">
                <p role="status">
                  {deleting ? t.deleting : deleteError || t.confirmDelete}
                </p>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  className="remove-sketch"
                  onClick={() => void handleDelete(selected.id)}
                >
                  {t.delete}
                </button>
              </div>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
