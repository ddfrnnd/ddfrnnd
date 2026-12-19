import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { renderSketch, type SketchEntry } from '../lib/drawboard-ink';
import { deleteSketch, loadSketches } from '../lib/guestbook-store';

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
}

export default function GuestbookStrip({ mode = 'strip' }: Props) {
  const [sketches, setSketches] = useState<SketchEntry[]>([]);
  const [selected, setSelected] = useState<SketchEntry | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setSketches(loadSketches());
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selected]);

  const handleDelete = (id: string) => {
    setSketches(deleteSketch(id));
    setSelected(null);
  };

  return (
    <section id="guestbook" className={mode === 'strip' ? 'inset pt-[var(--section-gap)] pb-14' : 'inset pb-14'}>
      {mode === 'strip' && (
        <div className="mb-6 flex items-center gap-4 border-t border-[var(--line)] pt-5 text-[15px] text-[var(--type-muted)]">
          <h2 className="mr-auto font-normal text-[var(--type-muted)]">Guestbook</h2>
          <a
            href="/drawboard"
            className="font-[550] text-[var(--ink)] hover:underline hover:underline-offset-4"
          >
            Leave a drawing
          </a>
          <a
            href="/drawboard/gallery"
            className="hover:text-[var(--ink)] hover:underline hover:underline-offset-4"
          >
            View all →
          </a>
        </div>
      )}

      {mode === 'strip' ? (
        <div className="guest-strip">
          <div className="sketches flex w-max gap-3">
            {sketches.map((entry) => (
              <figure key={entry.id} className="m-0 w-[184px] sm:w-[200px]">
                <button
                  type="button"
                  onClick={() => setSelected(entry)}
                  aria-label={`View drawing by ${entry.artist}`}
                  className="block aspect-[8/5] w-full cursor-zoom-in overflow-hidden rounded-[10px] transition-[filter] hover:brightness-[0.97]"
                >
                  <SketchCanvas entry={entry} />
                </button>
                <figcaption className="mt-1.5 flex items-center justify-between gap-2 text-[13px] text-[var(--type-muted)]">
                  <span className="truncate font-[family-name:var(--hand)] text-[16px] text-[var(--type-body)]">
                    {entry.artist}
                  </span>
                  {entry.mine && (
                    <span className="font-[family-name:var(--mono)] text-[10px] opacity-70">you</span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      ) : (
        <div className="sketches grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
          {sketches.map((entry) => (
            <figure key={entry.id} className="m-0">
              <button
                type="button"
                onClick={() => setSelected(entry)}
                aria-label={`View drawing by ${entry.artist}`}
                className="block aspect-[8/5] w-full cursor-zoom-in overflow-hidden rounded-[12px] transition-[filter] hover:brightness-[0.97]"
              >
                <SketchCanvas entry={entry} width={480} height={300} />
              </button>
              <figcaption className="mt-2 flex items-center justify-between gap-2 text-[13px] text-[var(--type-muted)]">
                <span className="truncate font-[family-name:var(--hand)] text-[18px] text-[var(--type-body)]">
                  {entry.artist}
                </span>
                <span className="font-[family-name:var(--mono)] text-[11px]">{entry.createdAt}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="editorial-dialog !w-[min(760px,calc(100%-24px))] !p-3"
        onClose={() => setSelected(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setSelected(null);
        }}
      >
        {selected && (
          <div>
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <div className="flex items-baseline gap-2.5">
                <span className="font-[family-name:var(--hand)] text-[22px] text-[var(--type-foreground)]">
                  {selected.artist}
                </span>
                <span className="font-[family-name:var(--mono)] text-[11px] text-[var(--type-muted)]">
                  {selected.createdAt}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {selected.mine && (
                  <button
                    type="button"
                    onClick={() => handleDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-[12.5px] font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close viewer"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--line)] text-[var(--type-muted)] hover:bg-[var(--gutter)] hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="aspect-[8/5] overflow-hidden rounded-[10px]">
              <SketchCanvas entry={selected} width={1280} height={800} />
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
