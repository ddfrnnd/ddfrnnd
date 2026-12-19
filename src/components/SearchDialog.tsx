import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, FileText, Paintbrush, Search, X } from 'lucide-react';

export interface SearchEntry {
  title: string;
  subtitle: string;
  href: string;
  group: 'Projects' | 'Pages';
}

interface Props {
  items: SearchEntry[];
}

export default function SearchDialog({ items }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const openDialog = () => {
      const el = dialogRef.current;
      if (!el || el.open) return;
      setQuery('');
      setActiveIndex(0);
      el.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const el = dialogRef.current;
        if (!el) return;
        if (el.open) el.close();
        else openDialog();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('open-portfolio-search', openDialog);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('open-portfolio-search', openDialog);
    };
  }, []);

  const navigate = (href: string) => {
    dialogRef.current?.close();
    window.location.href = href;
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      navigate(filtered[activeIndex].href);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="editorial-dialog"
      aria-labelledby="search-dialog-label"
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="flex items-center gap-2.5 border-b border-[var(--line)] px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-[var(--type-muted)]" />
        <label id="search-dialog-label" htmlFor="portfolio-search-input" className="sr-only">
          Search portfolio
        </label>
        <input
          ref={inputRef}
          id="portfolio-search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder="Search projects, case studies, pages..."
          autoComplete="off"
          className="w-full bg-transparent text-[14px] text-[var(--ink)] placeholder:text-[var(--type-muted)] focus:outline-none"
        />
        <button
          type="button"
          aria-label="Close search"
          onClick={() => dialogRef.current?.close()}
          className="grid h-7 w-7 place-items-center rounded-md border border-[var(--line)] text-[var(--type-muted)] hover:bg-[var(--gutter)] hover:text-[var(--ink)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="max-h-[min(58dvh,420px)] overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <p className="px-3 py-8 text-center text-[13px] text-[var(--type-muted)]">
            No matches for &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <li key={`${item.group}-${item.href}-${item.title}`}>
                  <a
                    href={item.href}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => dialogRef.current?.close()}
                    className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-[var(--gutter)] text-[var(--ink)]'
                        : 'text-[var(--type-body)] hover:bg-[var(--gutter)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {item.group === 'Projects' ? (
                        <FileText className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      ) : (
                        <Paintbrush className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-medium text-[var(--type-foreground)]">
                          {item.title}
                        </div>
                        <div className="truncate text-[12px] text-[var(--type-muted)]">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded border border-[var(--line)] px-1.5 py-0.5 font-[family-name:var(--mono)] text-[10px] text-[var(--type-muted)]">
                        {item.group}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--type-muted)]" />
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--line)] px-4 py-2 text-[11px] text-[var(--type-muted)]">
        <span>↑↓ navigate · ↵ open · esc close</span>
        <span className="font-[family-name:var(--mono)]">{filtered.length} items</span>
      </div>
    </dialog>
  );
}
