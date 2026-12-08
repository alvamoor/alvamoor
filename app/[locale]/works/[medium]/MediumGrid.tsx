"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { type Artwork, altFor, tileId } from "@/app/lib/artworks";
import { TILE_TINTS } from "@/app/lib/palette";
import {
  EMPTY_FILTER,
  type WorkFilter,
  colorCounts,
  isFilterActive,
  isSearching,
  matchesFilter,
  parseFilter,
  serializeFilter,
  sizeBounds,
} from "@/app/lib/work-filter";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import styles from "../works.module.css";
import GridFilters from "./GridFilters";

type Props = {
  works: Artwork[];
  locale: Locale;
  medium: string;
  soldLabel: string;
};

// Roughly the above-the-fold grid rows (3 cols mobile, 4 desktop). These load
// eagerly at high priority for a fast LCP; everything below stays lazy.
const EAGER_COUNT = 8;

// The filter outlives a visit to a single work: leaving one lands back here through a
// link that carries no query, so the last filter for this medium is kept for the tab.
const storageKey = (medium: string) => `works-filter:${medium}`;

/** "100 × 80" — width × height in the page language's number format (14,8 in German). */
function sizeText(
  a: Pick<Artwork, "widthCm" | "heightCm">,
  locale: Locale,
): string {
  const n = new Intl.NumberFormat(locale);
  return `${n.format(a.widthCm)} × ${n.format(a.heightCm)}`;
}

export default function MediumGrid({
  works,
  locale,
  medium,
  soldLabel,
}: Props) {
  const t = useTranslations("Gallery");
  const [filter, setFilter] = useState<WorkFilter>(EMPTY_FILTER);
  // Opening the panel starts a search, which leaves sold works out of the grid.
  const [panelOpen, setPanelOpen] = useState(false);
  const searching = isSearching(filter, panelOpen);
  // False until the saved filter has been read, so the first render matches the
  // server's (unfiltered) markup and the write-back below cannot erase what is
  // about to be restored.
  const restored = useRef(false);

  useEffect(() => {
    let next = parseFilter(window.location.search);
    if (!isFilterActive(next)) {
      try {
        next = parseFilter(sessionStorage.getItem(storageKey(medium)) ?? "");
      } catch {
        // Storage can be unavailable (private windows, blocked site data).
      }
    }
    restored.current = true;
    if (!isFilterActive(next)) return;
    setFilter(next);
    // The browser scrolled to the tile anchor before the grid was filtered, and the
    // filter moves tiles around, so go to the anchor again once it has laid out.
    const { hash } = window.location;
    if (hash.length > 1)
      requestAnimationFrame(() =>
        document
          .getElementById(decodeURIComponent(hash.slice(1)))
          ?.scrollIntoView(),
      );
  }, [medium]);

  useEffect(() => {
    if (!restored.current) return;
    const qs = serializeFilter(filter);

    // Immediate: this is what "back" restores from, and it must be right even if the
    // visitor taps a tile a moment after moving a slider.
    try {
      if (qs) sessionStorage.setItem(storageKey(medium), qs);
      else sessionStorage.removeItem(storageKey(medium));
    } catch {
      // Not worth failing the filter over.
    }

    // Debounced: dragging a slider fires an event per step, and Safari throws once
    // history.replaceState has been called about 100 times in 30 seconds.
    const timer = setTimeout(() => {
      const { pathname, hash } = window.location;
      window.history.replaceState(
        window.history.state,
        "",
        `${pathname}${qs ? `?${qs}` : ""}${hash}`,
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [filter, medium]);

  const bounds = useMemo(() => sizeBounds(works), [works]);

  // What the count is "of". The count only shows while searching, when sold works
  // are already out of the grid, so counting them would make "103 of 107" read as if
  // four works had gone missing.
  const available = useMemo(
    () => works.filter((w) => w.status !== "sold").length,
    [works],
  );

  const shown = useMemo(
    () => works.filter((w) => matchesFilter(w, filter, searching)),
    [works, filter, searching],
  );
  // Counts follow the size limits, so a chip promises what picking it will show. A
  // colour that is already selected stays listed even at zero, so it can be undone.
  const colors = useMemo(() => {
    // Sold works are never counted: choosing a chip turns the filter on, and a
    // filter leaves them out, so a count that included them would promise too many.
    const fitting = works.filter(
      (w) =>
        w.status !== "sold" &&
        matchesFilter(w, { ...filter, colors: [] }, true),
    );
    const counts = colorCounts(fitting);
    for (const color of filter.colors)
      if (!counts.some((c) => c.color === color))
        counts.push({ color, count: 0 });
    return counts;
  }, [works, filter]);

  return (
    <>
      <GridFilters
        filter={filter}
        onChange={setFilter}
        colors={colors}
        bounds={bounds}
        open={panelOpen}
        onOpenChange={setPanelOpen}
        shown={shown.length}
        total={available}
      />
      {shown.length === 0 && (
        <p className={styles.noMatches}>{t("noMatches")}</p>
      )}
      <div className={styles.grid}>
        {shown.map((a, i) => (
          <Link
            key={a.id}
            // The anchor "back" returns to, so leaving a work lands on its tile
            // rather than at the top of the grid — see backHref in WorkScroller.
            id={tileId(a.base)}
            href={`/works/${medium}/${a.base}`}
            className={styles.thumb}
            prefetch={false}
            scroll={false}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={styles.thumbImg}
              src={a.src}
              srcSet={a.webpSrcSet}
              // The column is ~267px above 56rem and ~30vw below; these are
              // inflated ~12% because object-fit: cover crops, so a landscape
              // source needs more pixels than the box and `sizes` cannot say so.
              sizes="(min-width: 56rem) 300px, 34vw"
              alt={altFor(a, locale)}
              loading={i < EAGER_COUNT ? "eager" : "lazy"}
              fetchPriority={i < EAGER_COUNT ? "high" : "auto"}
              decoding="async"
              style={{ backgroundColor: TILE_TINTS[i % TILE_TINTS.length] }}
            />
            {searching && a.widthCm > 0 && a.heightCm > 0 && (
              // Only while searching: the plain grid stays just pictures. Shown in the
              // visitor's own number format, and spoken with its unit.
              <span
                className={styles.thumbSize}
                aria-label={`${sizeText(a, locale)} cm`}
              >
                {sizeText(a, locale)}
              </span>
            )}
            {a.status === "sold" && (
              <span
                className={styles.thumbSold}
                role="img"
                aria-label={soldLabel}
                title={soldLabel}
              />
            )}
          </Link>
        ))}
      </div>
    </>
  );
}
