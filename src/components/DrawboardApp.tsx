import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Download,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Moon,
  PenTool,
  Redo2,
  Sun,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  INK_PALETTE,
  MAX_ARTIST_LENGTH,
  drawPaperBackground,
  drawStroke,
  type StrokeLine,
} from '../lib/drawboard-ink';
import {
  clampCanvasPoint,
  createStrokeHistory,
  parseDraft,
  serializeDraft,
  type PaperPreset,
} from '../lib/stroke-history';
import { postSketch } from '../lib/guestbook-store';
import { readCssMs } from '../lib/css-tokens';
import { attachTheme } from '../lib/theme';
import { siteConfig } from '../data/site';
import { localizePath, uiText, type Locale } from '../lib/i18n';

type ToolId = 0 | 1 | 2 | 3;
type DockPanel = 'pens' | 'widths' | 'inks';

const DRAFT_KEY = 'ddfrnnd-drawboard-draft';

function InstrumentSvg({ index, tipColor }: { index: ToolId; tipColor: string }) {
  const gradBarrel = `barrel-${index}`;
  const gradCollar = `collar-${index}`;
  const gradRubber = `rubber-${index}`;
  const gradFoil = `foil-${index}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 27 85"
      fill={`url(#${gradCollar})`}
      style={{ ['--tip' as string]: tipColor }}
    >
      <defs>
        <linearGradient id={gradBarrel}>
          <stop offset="0" stopColor="#d5d4d0" />
          <stop offset="0.25" stopColor="#f9f8f6" />
          <stop offset="0.5" stopColor="#ffffff" />
          <stop offset="0.75" stopColor="#f6f5f4" />
          <stop offset="1" stopColor="#d5d4d0" />
        </linearGradient>
        <linearGradient id={gradCollar}>
          <stop offset="0" stopColor="#101010" />
          <stop offset="0.33" stopColor="#484847" />
          <stop offset="0.67" stopColor="#252525" />
          <stop offset="1" stopColor="#141414" />
        </linearGradient>
        {index === 3 && (
          <>
            <linearGradient id={gradRubber}>
              <stop offset="0" stopColor="#d9a08f" />
              <stop offset="0.33" stopColor="#ffddce" />
              <stop offset="0.67" stopColor="#f4bcad" />
              <stop offset="1" stopColor="#cc9484" />
            </linearGradient>
            <linearGradient id={gradFoil}>
              <stop offset="0" stopColor="#777777" />
              <stop offset="0.25" stopColor="#ffffff" />
              <stop offset="0.5" stopColor="#888888" />
              <stop offset="0.75" stopColor="#dddddd" />
              <stop offset="1" stopColor="#777777" />
            </linearGradient>
          </>
        )}
      </defs>

      <path d="M3 34H24V85H3Z" fill={`url(#${gradBarrel})`} />

      {index === 0 && (
        <>
          <path fill="var(--tip)" d="M10.5 21 13.5 1 17 21Z" />
          <path d="M3 35Q4 26 10 19H17Q23 26 24 35Z" />
          <path fill="var(--tip)" d="M3 34H24V38H3Z" />
        </>
      )}

      {index === 1 && (
        <>
          <path fill="var(--tip)" d="M9 22 10 4Q13 1 17 4L18 22Z" />
          <path d="M3 35Q4 26 9 20H18Q23 26 24 35Z" />
          <path fill="var(--tip)" d="M3 34H24V38H3Z" />
        </>
      )}

      {index === 2 && (
        <>
          <path fill="var(--tip)" d="M6 23V12L21 6V23Z" />
          <path d="M3 35 6 21H21L24 35Z" />
          <path fill="var(--tip)" d="M3 34H24V38H3Z" />
        </>
      )}

      {index === 3 && (
        <>
          <rect x="5" y="5" width="17" height="29" rx="5" fill={`url(#${gradRubber})`} />
          <rect x="3" y="27" width="21" height="10" fill={`url(#${gradFoil})`} />
        </>
      )}
    </svg>
  );
}

interface DrawboardProps {
  locale?: Locale;
}

export default function DrawboardApp({ locale = 'en' }: DrawboardProps) {
  const t = uiText[locale].drawboard;
  const navT = uiText[locale].nav;
  const homeGuestbookHref = localizePath('/#guestbook', locale);
  const galleryHref = localizePath('/drawboard/gallery', locale);
  const enDrawboardHref = localizePath('/drawboard', 'en');
  const idDrawboardHref = localizePath('/drawboard', 'id');

  const paperRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLCanvasElement>(null);
  const themeBtnRef = useRef<HTMLButtonElement>(null);
  const artistInputRef = useRef<HTMLInputElement>(null);
  const postBtnRef = useRef<HTMLButtonElement>(null);

  const [dark, setDark] = useState(false);
  const [paper, setPaper] = useState<0 | 1 | 2>(2);
  const [tool, setTool] = useState<ToolId>(0);
  const [colors, setColors] = useState<[number, number, number, number]>([0, 0, 8, 0]);
  const [sizes, setSizes] = useState<[number, number, number, number]>([6, 20, 42, 36]);
  const [dockVisible, setDockVisible] = useState(true);
  const [panel, setPanel] = useState<DockPanel>('pens');
  const [focusMode, setFocusMode] = useState(false);

  const [artist, setArtist] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [postState, setPostState] = useState<'idle' | 'loading' | 'done'>('idle');

  // Use a single ref-backed stroke history to guarantee zero dropped points and zero stale closures
  const historyRef = useRef(createStrokeHistory());
  const rafRef = useRef(0);
  const pointerRef = useRef<{
    id: number;
    type: string;
    rect: DOMRect;
    line: StrokeLine;
  } | null>(null);

  // Synced UI flags updated whenever strokes/history change
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [hasLines, setHasLines] = useState(false);
  const [hasVisibleInk, setHasVisibleInk] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);

  // Keep latest tool/color/size/paper/busy in refs for window pointer listeners
  const stateRef = useRef({ tool, colors, sizes, paper, busy });
  stateRef.current = { tool, colors, sizes, paper, busy };

  const repaint = useCallback(() => {
    rafRef.current = 0;
    const pad = padRef.current;
    if (!pad) return;
    const ctx = pad.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    for (const line of historyRef.current.lines) drawStroke(ctx, line);
    if (pointerRef.current) drawStroke(ctx, pointerRef.current.line);
  }, []);

  const checkHasInk = useCallback((): boolean => {
    const lines = historyRef.current.lines;
    if (!lines.length) return false;
    // If last stroke isn't an eraser, there's definitely visible ink
    if (lines[lines.length - 1][1] !== 3) return true;
    const pad = padRef.current;
    if (!pad) return false;
    const ctx = pad.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      repaint();
    }
    const pixels = ctx.getImageData(0, 0, pad.width, pad.height).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i]) return true;
    }
    return false;
  }, [repaint]);

  const stashDraft = useCallback((nextPaper?: PaperPreset) => {
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        serializeDraft(nextPaper ?? stateRef.current.paper, historyRef.current.lines),
      );
    } catch {}
  }, []);

  const syncControls = useCallback(() => {
    const history = historyRef.current;
    setCanUndo(history.canUndo);
    setCanRedo(history.canRedo);
    setHasLines(history.hasLines);
    setIsDrawing(pointerRef.current !== null);
    setHasVisibleInk(pointerRef.current === null ? checkHasInk() : false);
  }, [checkHasInk]);

  const commit = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setNotice('');
    setStatus('');
    repaint();
    syncControls();
    stashDraft();
  }, [repaint, syncControls, stashDraft]);

  // Restore saved draft & attach Symbiote theme button once on mount
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark');

    let controller: { destroy: () => void } | undefined;
    if (themeBtnRef.current) {
      controller = attachTheme(themeBtnRef.current, (isDark) => {
        setDark(isDark);
      });
    }

    try {
      const saved = parseDraft(sessionStorage.getItem(DRAFT_KEY));
      if (saved.strokes) {
        historyRef.current.restoreStrokes(saved.strokes);
      }
      if (saved.paper !== undefined) {
        setPaper(saved.paper);
        stateRef.current.paper = saved.paper;
      }
    } catch {}

    commit();

    return () => {
      controller?.destroy();
    };
  }, [commit]);

  // Draw paper background whenever paper style changes
  useEffect(() => {
    const canvas = paperRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) drawPaperBackground(ctx, paper);
  }, [paper]);

  // Toggle focus-mode class on root
  useEffect(() => {
    document.documentElement.classList.toggle('focus-mode', focusMode);
    if (focusMode) window.scrollTo({ top: 0, behavior: 'instant' });
    return () => {
      document.documentElement.classList.remove('focus-mode');
    };
  }, [focusMode]);

  const handlePaperChange = (nextPaper: 0 | 1 | 2) => {
    if (busy) return;
    setPaper(nextPaper);
    stateRef.current.paper = nextPaper;
    stashDraft(nextPaper);
  };

  const handleUndo = useCallback(() => {
    if (pointerRef.current || stateRef.current.busy || !historyRef.current.undo()) return;
    commit();
  }, [commit]);

  const handleRedo = useCallback(() => {
    if (pointerRef.current || stateRef.current.busy || !historyRef.current.redo()) return;
    commit();
  }, [commit]);

  const handleClear = useCallback(() => {
    if (pointerRef.current || stateRef.current.busy || !historyRef.current.clear()) return;
    commit();
  }, [commit]);

  // Pointer drawing engine (coalesced events, RAF paint, clean release on blur/cancel)
  useEffect(() => {
    const pad = padRef.current;
    if (!pad) return;

    const appendEvent = (event: PointerEvent) => {
      const active = pointerRef.current;
      if (!active) return;
      const { rect, line } = active;
      const samples =
        event.type === 'pointermove' && typeof event.getCoalescedEvents === 'function'
          ? event.getCoalescedEvents()
          : [];
      const list = samples.length ? samples : [event];

      for (const p of list) {
        const [x, y] = clampCanvasPoint(p.clientX, p.clientY, rect);
        if (!historyRef.current.appendPoint(line, x, y)) {
          setNotice(t.drawingFull);
          break;
        }
      }

      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(repaint);
      }
    };

    const finishStroke = (keep = true) => {
      const active = pointerRef.current;
      if (!active) return;
      pointerRef.current = null;
      if (keep && historyRef.current.pushStroke(active.line)) {
        stashDraft();
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      repaint();
      syncControls();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button > 0 || stateRef.current.busy) return;
      if (pointerRef.current) {
        if (e.pointerType === 'pen' && pointerRef.current.type === 'touch') {
          finishStroke(false);
        } else if (e.pointerId === pointerRef.current.id || e.isPrimary) {
          finishStroke(true);
        } else {
          return;
        }
      }

      if (!historyRef.current.canStartStroke()) {
        setNotice(t.drawingFull);
        return;
      }

      const { tool: curTool, colors: curColors, sizes: curSizes } = stateRef.current;
      if (curTool === 3 && !historyRef.current.hasLines) {
        setNotice(t.choosePen);
        return;
      }

      e.preventDefault();
      setPanel('pens');
      setNotice('');
      setStatus('');

      pointerRef.current = {
        id: e.pointerId,
        type: e.pointerType,
        rect: pad.getBoundingClientRect(),
        line: [curColors[curTool], curTool, curSizes[curTool]],
      };

      try {
        pad.setPointerCapture(e.pointerId);
      } catch {}

      appendEvent(e);
      syncControls();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointerRef.current || e.pointerId !== pointerRef.current.id) return;
      if (e.pointerType === 'mouse' && !e.buttons) {
        finishStroke(true);
        return;
      }
      appendEvent(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerRef.current || e.pointerId !== pointerRef.current.id) return;
      appendEvent(e);
      finishStroke(true);
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (pointerRef.current && e.pointerId === pointerRef.current.id) finishStroke(true);
    };

    const onInterrupt = () => finishStroke(true);
    const onVisibility = () => {
      if (document.hidden) finishStroke(true);
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    pad.addEventListener('pointerdown', onPointerDown);
    pad.addEventListener('lostpointercapture', onPointerCancel);
    pad.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('blur', onInterrupt);
    window.addEventListener('resize', onInterrupt);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      pad.removeEventListener('pointerdown', onPointerDown);
      pad.removeEventListener('lostpointercapture', onPointerCancel);
      pad.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onInterrupt);
      window.removeEventListener('resize', onInterrupt);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [repaint, stashDraft, syncControls]);

  // Keyboard shortcuts: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dockVisible && panel !== 'pens') {
          setPanel('pens');
        } else if (focusMode) {
          setFocusMode(false);
        }
        return;
      }
      if (document.activeElement === artistInputRef.current) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) {
        e.preventDefault();
        if (key === 'y' || e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dockVisible, panel, focusMode, handleUndo, handleRedo]);

  const handleDownload = () => {
    const pad = padRef.current;
    const surface = paperRef.current;
    if (!pad || !surface) return;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      repaint();
    }
    const image = document.createElement('canvas');
    image.width = pad.width;
    image.height = pad.height;
    const output = image.getContext('2d');
    if (!output) return;
    output.drawImage(surface, 0, 0);
    output.drawImage(pad, 0, 0);
    image.toBlob((blob) => {
      if (!blob) {
        setStatus(t.exportFailed);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ddfrnnd-sketch-${Date.now()}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  };

  const handlePublish = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || !hasVisibleInk) return;
    const btn = postBtnRef.current ?? document.documentElement;
    const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

    setBusy(true);
    setStatus(t.posting);

    let shownAt: number | null = null;
    const revealTimer = window.setTimeout(() => {
      setPostState('loading');
      shownAt = performance.now();
    }, readCssMs('--loading-btn-delay', 300, btn));

    let errorMessage = '';
    try {
      await postSketch({
        artist: artist.trim() || t.anonymous,
        paper,
        strokes: historyRef.current.lines,
      });
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : t.saveFailed;
    }

    if (shownAt === null) {
      window.clearTimeout(revealTimer);
    } else {
      const left = readCssMs('--loading-btn-min', 500, btn) - (performance.now() - shownAt);
      if (left > 0) await sleep(left);
    }

    if (errorMessage) {
      setPostState('idle');
      setStatus(errorMessage);
      setBusy(false);
      return;
    }

    setPostState('done');
    setStatus('');
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
    historyRef.current.reset();
    setArtist('');
    repaint();
    await sleep(650);
    window.location.assign(homeGuestbookHref);
  };

  const currentColorHex = INK_PALETTE[colors[tool]] ?? '#161616';
  const currentSize = sizes[tool];
  const dotPx = `${Math.min(23, 6 + currentSize * 0.35)}px`;
  const controlsDisabled = busy || isDrawing;
  const emptyCanvas = controlsDisabled || !hasVisibleInk;

  return (
    <div className="drawboard-root">
      <header className="board-head">
        <a href={homeGuestbookHref} className="board-brand brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>{siteConfig.brand}</span>
          <span className="slash">/</span>
          <em>drawboard</em>
        </a>
        <div className="lang-switch" data-locale={locale} role="group" aria-label={navT.languageLabel}>
          <span className="lang-thumb" aria-hidden="true" />
          <a
            href={enDrawboardHref}
            hrefLang="en"
            aria-current={locale === 'en' ? 'page' : undefined}
            aria-label="English"
            title="English"
          >
            <svg className="lang-flag" viewBox="0 0 24 18" aria-hidden="true">
              <rect width="24" height="18" fill="#ffffff" />
              <path fill="#c82333" d="M0 0h24v2.6H0zm0 5.14h24v2.6H0zm0 5.14h24v2.6H0zm0 5.14h24V18H0z" />
              <rect width="11" height="10.28" fill="#2b4580" />
              <g fill="#ffffff">
                <circle cx="2.75" cy="2.6" r="0.8" />
                <circle cx="5.5" cy="2.6" r="0.8" />
                <circle cx="8.25" cy="2.6" r="0.8" />
                <circle cx="4.1" cy="5.14" r="0.8" />
                <circle cx="6.9" cy="5.14" r="0.8" />
                <circle cx="2.75" cy="7.68" r="0.8" />
                <circle cx="5.5" cy="7.68" r="0.8" />
                <circle cx="8.25" cy="7.68" r="0.8" />
              </g>
            </svg>
          </a>
          <a
            href={idDrawboardHref}
            hrefLang="id"
            aria-current={locale === 'id' ? 'page' : undefined}
            aria-label="Bahasa Indonesia"
            title="Bahasa Indonesia"
          >
            <svg className="lang-flag" viewBox="0 0 24 18" aria-hidden="true">
              <rect width="24" height="9" fill="#ce1126" />
              <rect y="9" width="24" height="9" fill="#ffffff" />
            </svg>
          </a>
        </div>
        <a className="chip" href={galleryHref}>
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          <span>{t.gallery}</span>
        </a>
        <button
          ref={themeBtnRef}
          type="button"
          className="chip theme"
          aria-label={dark ? t.switchLight : t.switchDark}
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <a className="chip exit" href={homeGuestbookHref} aria-label={t.exit}>
          ×
        </a>
      </header>

      <main className="board">
        <div className="desk">
          <div className="surface" role="group" aria-label={t.surfaceAria}>
            <button
              type="button"
              data-paper="0"
              aria-pressed={paper === 0}
              onClick={() => handlePaperChange(0)}
            >
              {t.paper}
            </button>
            <button
              type="button"
              data-paper="1"
              aria-pressed={paper === 1}
              onClick={() => handlePaperChange(1)}
            >
              {t.white}
            </button>
            <button
              type="button"
              data-paper="2"
              aria-pressed={paper === 2}
              onClick={() => handlePaperChange(2)}
            >
              {t.cream}
            </button>
            <span className="sep" aria-hidden="true" />
            <button
              type="button"
              className="icon-only"
              aria-label={t.tools}
              aria-pressed={dockVisible}
              title={t.toggleTools}
              onClick={() => {
                setDockVisible((v) => {
                  const next = !v;
                  if (!next) setPanel('pens');
                  return next;
                });
              }}
            >
              <PenTool className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="icon-only"
              aria-label={t.downloadPng}
              title={t.downloadPng}
              disabled={emptyCanvas}
              onClick={handleDownload}
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="icon-only"
              aria-label={focusMode ? t.exitFullscreen : t.fullscreen}
              aria-pressed={focusMode}
              title={focusMode ? t.exitFullscreen : t.fullscreen}
              onClick={() => setFocusMode((f) => !f)}
            >
              {focusMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>

          <div className={`sheet ${dockVisible ? 'dock-visible' : ''}`}>
            <canvas
              ref={paperRef}
              className="paper"
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              aria-hidden="true"
            />
            <canvas
              ref={padRef}
              id="pad"
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              aria-label={t.padAria}
            />

            {dockVisible && (
              <div
                className="dock"
                role="group"
                aria-label={t.tools}
                style={{
                  ['--paint' as string]: currentColorHex,
                  ['--dot' as string]: dotPx,
                }}
              >
                {panel === 'pens' && (
                  <div className="pens">
                    <button
                      type="button"
                      aria-label={t.undo}
                      title={`${t.undo} (Ctrl+Z)`}
                      disabled={controlsDisabled || !canUndo}
                      onClick={handleUndo}
                    >
                      <Undo2 className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      aria-label={t.redo}
                      title={`${t.redo} (Ctrl+Y)`}
                      disabled={controlsDisabled || !canRedo}
                      onClick={handleRedo}
                    >
                      <Redo2 className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      aria-label={t.clear}
                      title={t.clear}
                      disabled={controlsDisabled || !hasLines}
                      onClick={handleClear}
                    >
                      <Trash2 className="h-[18px] w-[18px]" />
                    </button>

                    <i aria-hidden="true" />

                    {(
                      [
                        [0, t.pen],
                        [1, t.marker],
                        [2, t.highlighter],
                        [3, t.eraser],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        data-pen={id}
                        aria-label={label}
                        title={label}
                        aria-pressed={tool === id}
                        onClick={() => setTool(id)}
                      >
                        <InstrumentSvg
                          index={id}
                          tipColor={INK_PALETTE[colors[id]] ?? '#161616'}
                        />
                      </button>
                    ))}

                    <i aria-hidden="true" />

                    <button
                      type="button"
                      className="size"
                      aria-label={t.brushSize}
                      title={t.brushSize}
                      onClick={() => setPanel('widths')}
                    >
                      <b />
                    </button>
                    <button
                      type="button"
                      className="color"
                      aria-label={t.inkColor}
                      title={t.inkColor}
                      disabled={tool === 3}
                      onClick={() => setPanel('inks')}
                    >
                      <b />
                    </button>
                  </div>
                )}

                {panel === 'widths' && (
                  <div className="widths">
                    <button
                      type="button"
                      aria-label={t.backToTools}
                      title={t.backToTools}
                      onClick={() => setPanel('pens')}
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <i aria-hidden="true" />
                    <label>
                      {t.size} <output>{currentSize}</output>
                      <input
                        type="range"
                        min={1}
                        max={100}
                        value={currentSize}
                        aria-label={t.brushSize}
                        onChange={(e) => {
                          const val = e.target.valueAsNumber;
                          setSizes((prev) => {
                            const next = [...prev] as [number, number, number, number];
                            next[tool] = val;
                            return next;
                          });
                        }}
                      />
                    </label>
                  </div>
                )}

                {panel === 'inks' && (
                  <div className="inks">
                    <button
                      type="button"
                      aria-label={t.backToTools}
                      title={t.backToTools}
                      onClick={() => setPanel('pens')}
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <i aria-hidden="true" />
                    <div className="swatches">
                      {INK_PALETTE.map((hex, idx) => (
                        <button
                          key={hex}
                          type="button"
                          style={{ background: hex }}
                          title={hex}
                          aria-label={hex}
                          aria-pressed={colors[tool] === idx}
                          onClick={() => {
                            setColors((prev) => {
                              const next = [...prev] as [number, number, number, number];
                              next[tool] = idx;
                              return next;
                            });
                            setPanel('pens');
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
        </div>

        <form className="publish" onSubmit={handlePublish}>
          {(!emptyCanvas || artist.length > 0) && (
            <input
              ref={artistInputRef}
              name="artist"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder={t.namePlaceholder}
              maxLength={MAX_ARTIST_LENGTH}
              autoComplete="off"
              aria-label={t.namePlaceholder}
            />
          )}
          <button
            ref={postBtnRef}
            type="submit"
            className="t-loading-btn"
            data-state={postState}
            aria-busy={busy ? 'true' : undefined}
            disabled={isDrawing || (!hasVisibleInk && !busy)}
          >
            <span className="t-loading-btn-label">{t.postButton}</span>
            <span className="t-loading-btn-icon t-loading-btn-spin" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
            </span>
            <span className="t-loading-btn-icon t-loading-btn-done" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13l4 4L19 7" />
              </svg>
            </span>
          </button>
          {status && <p role="status">{status}</p>}
        </form>
      </main>
    </div>
  );
}
