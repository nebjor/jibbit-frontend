"use client";

import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { buildIndex, search, type SearchDoc } from "@/lib/search/engine";
import { displayTitle } from "@/lib/search/display";
import { formatMoney } from "@/lib/format";
import { useScrollLock } from "../useScrollLock";
import styles from "./SearchBox.module.css";

/**
 * Combobox nach ARIA 1.2 (Fokus bleibt im Eingabefeld, `aria-activedescendant` zeigt auf
 * den Treffer). Unter 900 px öffnet die Lupe eine Suche über den ganzen Bildschirm,
 * darüber steht das Feld im Header; beides ist derselbe DOM-Baum.
 * Der Index liegt im Browser, darum ohne Verzögerung gesucht. Ohne JavaScript führt das
 * GET-Formular auf /suche.
 */

const MIN_QUERY = 2;
const MAX_SUGGESTIONS = 8;
const ANNOUNCE_DELAY_MS = 400;

/** Für die Ansage im Screenreader, die nicht bei jedem Tastendruck kommen soll. */
function useDebouncedValue<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function SearchBox({ docs }: { docs: SearchDoc[] }) {
  const router = useRouter();
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (i: number) => `${baseId}-option-${i}`;

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  /** Ab 900 px nie true. */
  const [layerOpen, setLayerOpen] = useState(false);
  // An die Suchanfrage gebunden: eine neue ergibt -1, der Cursor zeigt also nie auf eine
  // alte Zeile.
  const [cursor, setCursor] = useState<{ q: string; i: number }>({
    q: "",
    i: -1,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Tippen bleibt flüssig, die Liste folgt über den verzögerten Wert.
  const deferredQuery = useDeferredValue(query);
  const trimmed = deferredQuery.trim();
  const ready = trimmed.length >= MIN_QUERY;

  const index = useMemo(() => buildIndex(docs), [docs]);
  const hits = useMemo(
    () => (ready ? search(index, trimmed) : []),
    [index, trimmed, ready],
  );

  const suggestions = hits.slice(0, MAX_SUGGESTIONS);
  // Auch «alle anzeigen» ist mit den Pfeiltasten erreichbar.
  const optionCount = suggestions.length + (hits.length > 0 ? 1 : 0);
  const expanded = open && ready;
  const allUrl = `/suche?q=${encodeURIComponent(trimmed)}`;

  const active = cursor.q === trimmed ? cursor.i : -1;
  const setActive = (next: number | ((prev: number) => number)) =>
    setCursor((prev) => {
      const prevIdx = prev.q === trimmed ? prev.i : -1;
      return {
        q: trimmed,
        i: typeof next === "function" ? next(prevIdx) : next,
      };
    });

  const announcement = useDebouncedValue(
    expanded
      ? hits.length === 0
        ? "Keine Treffer"
        : hits.length === 1
          ? "1 Treffer"
          : `${hits.length} Treffer`
      : "",
    ANNOUNCE_DELAY_MS,
  );

  useEffect(() => {
    if (active < 0) return;
    document
      .getElementById(optionId(active))
      ?.scrollIntoView({ block: "nearest" });
    // optionId ist stabil (aus useId).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Höhe folgt `visualViewport`: sonst läge die Trefferliste unter der
  // Bildschirmtastatur.
  useEffect(() => {
    if (!layerOpen) return;
    const vv = window.visualViewport;
    const el = shellRef.current;
    if (!vv || !el) return;
    const update = () =>
      el.style.setProperty("--search-vh", `${Math.round(vv.height)}px`);
    update();
    vv.addEventListener("resize", update);
    return () => {
      vv.removeEventListener("resize", update);
      el.style.removeProperty("--search-vh");
    };
  }, [layerOpen]);

  useScrollLock(layerOpen);

  // Beim Drehen oder Vergrössern über 900 px schliessen, die Lupe ist dort versteckt.
  useEffect(() => {
    if (!layerOpen) return;
    const mq = window.matchMedia("(min-width: 900px)");
    const onChange = () => {
      if (mq.matches) setLayerOpen(false);
    };
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [layerOpen]);

  function openLayer() {
    // iOS öffnet die Tastatur nur, wenn `.focus()` im selben Ereignis wie das Antippen
    // läuft. flushSync sorgt dafür, dass das Feld dann schon da ist.
    flushSync(() => {
      setLayerOpen(true);
      setOpen(true);
    });
    inputRef.current?.focus();
  }

  function closeLayer() {
    setLayerOpen(false);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function go(href: string) {
    setOpen(false);
    setLayerOpen(false);
    setActive(-1);
    inputRef.current?.blur();
    router.push(href);
  }

  function hrefFor(i: number): string {
    return i < suggestions.length
      ? `/products/${suggestions[i].doc.handle}`
      : allUrl;
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) setOpen(true);
        if (optionCount > 0) setActive((a) => (a + 1) % optionCount);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (optionCount > 0)
          setActive((a) => (a <= 0 ? optionCount - 1 : a - 1));
        break;
      case "Enter":
        if (expanded && active >= 0) {
          e.preventDefault();
          go(hrefFor(active));
        }
        // Sonst übernimmt onSubmit des Formulars.
        break;
      case "Escape":
        if (layerOpen) {
          // In der mobilen Suche schliesst Escape alles auf einmal.
          e.preventDefault();
          closeLayer();
        } else if (open) {
          e.preventDefault();
          setOpen(false);
        } else if (query) {
          setQuery("");
        }
        break;
      case "Tab":
        if (!layerOpen) setOpen(false);
        // Dort fängt der Dialog Tab ab.
        break;
    }
  }

  // Nur zwei Tab-Stopps (Feld, Abbrechen); der Fokus darf nicht auf die Seite dahinter.
  function onLayerKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeLayer();
      return;
    }
    if (e.key !== "Tab") return;
    e.preventDefault();
    const target =
      document.activeElement === inputRef.current
        ? cancelRef.current
        : inputRef.current;
    target?.focus();
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (ready) go(allUrl);
  }

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onBlur={(e) => {
        // In der mobilen Suche verliert das Feld den Fokus schon beim Schliessen der
        // Tastatur; die Treffer müssen dann stehen bleiben.
        if (layerOpen) return;
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        aria-label="Suchen"
        aria-haspopup="dialog"
        aria-expanded={layerOpen}
        onClick={openLayer}
      >
        <svg
          className={styles.triggerIcon}
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <line x1="15.5" y1="15.5" x2="21" y2="21" />
        </svg>
      </button>

      <div
        ref={shellRef}
        className={styles.shell}
        data-open={layerOpen || undefined}
        role={layerOpen ? "dialog" : undefined}
        aria-modal={layerOpen ? true : undefined}
        aria-label={layerOpen ? "Produktsuche" : undefined}
        onKeyDown={layerOpen ? onLayerKeyDown : undefined}
      >
        <div className={styles.shellBar}>
          <form
            action="/suche"
            role="search"
            onSubmit={onSubmit}
            className={styles.form}
          >
            <input
              ref={inputRef}
              type="search"
              name="q"
              className={styles.input}
              placeholder="Suchen …"
              aria-label="Produkte suchen"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              role="combobox"
              aria-expanded={expanded}
              aria-controls={listboxId}
              aria-activedescendant={active >= 0 ? optionId(active) : undefined}
              aria-autocomplete="list"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
            />
          </form>
          <button
            ref={cancelRef}
            type="button"
            className={styles.cancel}
            onClick={closeLayer}
          >
            Abbrechen
          </button>
        </div>

        <p role="status" aria-live="polite" className="srOnly">
          {announcement}
        </p>

        {expanded && (
          <div className={styles.panel}>
            {hits.length === 0 ? (
              <div className={styles.empty}>
                <p>
                  Keine Treffer für <strong>«{trimmed}»</strong>.
                </p>
                <p className={styles.emptyHint}>
                  Tippfehler sind okay — wir suchen unscharf. Vielleicht führen
                  wir den Artikel aber schlicht nicht.
                </p>
              </div>
            ) : (
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Suchvorschläge"
                className={styles.list}
              >
                {suggestions.map((hit, i) => (
                  <li
                    key={hit.doc.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    className={styles.option}
                    // Hält den Fokus im Feld, sonst schlösse sich die Liste vor dem
                    // Klick.
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => go(hrefFor(i))}
                    onMouseEnter={() => setActive(i)}
                  >
                    <span className={styles.optionText}>
                      {hit.doc.brand && (
                        <span className={styles.optionBrand}>
                          {hit.doc.brand}
                        </span>
                      )}
                      {/* Marke gekürzt und umbrechend: am Ende abgeschnitten fehlte genau
                          der Teil, der die Namen unterscheidet. */}
                      <span className={styles.optionTitle}>
                        {displayTitle(hit.doc.title, hit.doc.brand)}
                      </span>
                    </span>
                    <span className={`${styles.optionPrice} tnum`}>
                      {formatMoney(hit.doc.price, hit.doc.currency)}
                    </span>
                  </li>
                ))}
                <li
                  id={optionId(suggestions.length)}
                  role="option"
                  aria-selected={active === suggestions.length}
                  className={styles.showAll}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => go(allUrl)}
                  onMouseEnter={() => setActive(suggestions.length)}
                >
                  Alle {hits.length} Treffer anzeigen
                </li>
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
