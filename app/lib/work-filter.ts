// The grid's filter: "does it fit my wall". Pure, so it can be tested and so the URL
// format lives in one place.
import type { ManifestEntry } from "./artworks";

export type WorkFilter = {
  /** Widest the work may be, in cm. Unset = no limit. */
  maxWidthCm?: number;
  /** Tallest the work may be, in cm. Unset = no limit. */
  maxHeightCm?: number;
};

export const EMPTY_FILTER: WorkFilter = {};

/** Large enough for any real wall, small enough to catch a stray extra zero. */
const MAX_CM = 1000;

export function isFilterActive(f: WorkFilter): boolean {
  return f.maxWidthCm !== undefined || f.maxHeightCm !== undefined;
}

/** How many kinds of filter are set — what the "filter (n)" button shows. */
export function activeCount(f: WorkFilter): number {
  return isFilterActive(f) ? 1 : 0;
}

type Filterable = Pick<ManifestEntry, "widthCm" | "heightCm" | "status">;

/**
 * Whether a work passes the filter.
 *
 * `searching` is whether the visitor is looking for something rather than browsing:
 * the filter panel is open, or a filter is on. The plain grid is the whole body of
 * work, sold pieces included; once someone is searching, sold works drop out, because
 * a search is for something that can still be bought. Not searching, everything passes.
 *
 * Size is a plain fit: width within the width limit and height within the height
 * limit, in the orientation the work is hung. A limit left empty does not
 * constrain. A work with no recorded size (0 × 0) cannot be shown to fit, so it
 * is left out while a size limit is set rather than guessed at.
 */
export function matchesFilter(
  work: Filterable,
  f: WorkFilter,
  searching: boolean,
): boolean {
  if (!searching) return true;
  if (work.status === "sold") return false;

  if (f.maxWidthCm !== undefined || f.maxHeightCm !== undefined) {
    if (!(work.widthCm > 0) || !(work.heightCm > 0)) return false;
    if (f.maxWidthCm !== undefined && work.widthCm > f.maxWidthCm) return false;
    if (f.maxHeightCm !== undefined && work.heightCm > f.maxHeightCm)
      return false;
  }
  return true;
}

/** Browsing or searching: the panel is open, or something is filtered. */
export function isSearching(f: WorkFilter, panelOpen: boolean): boolean {
  return panelOpen || isFilterActive(f);
}

/** One size limit as typed or read from the URL: a positive number up to MAX_CM, comma or point, else unset. */
export function parseLimitCm(v: string | null): number | undefined {
  if (v === null || v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= MAX_CM ? n : undefined;
}

/**
 * Reads a filter from a query string (`?width=100&height=80`). Anything unrecognised
 * is ignored. The keys are spelled out in full because `w` is taken: next.config.ts
 * redirects the old `?w=<n>` single-work links, and a filter link using it would be
 * sent to a work page instead.
 */
export function parseFilter(search: string): WorkFilter {
  const p = new URLSearchParams(search);
  return {
    maxWidthCm: parseLimitCm(p.get("width")),
    maxHeightCm: parseLimitCm(p.get("height")),
  };
}

/** The query string for a filter, without the leading "?" — empty when the filter is. */
export function serializeFilter(f: WorkFilter): string {
  const p = new URLSearchParams();
  if (f.maxWidthCm !== undefined) p.set("width", String(f.maxWidthCm));
  if (f.maxHeightCm !== undefined) p.set("height", String(f.maxHeightCm));
  return p.toString();
}

/** Slider step, in cm. Finer than this is false precision for a "will it fit" question. */
export const SIZE_STEP_CM = 5;

export type SizeBounds = {
  width: { min: number; max: number };
  height: { min: number; max: number };
};

const floorTo = (n: number, step: number) => Math.floor(n / step) * step;
const ceilTo = (n: number, step: number) => Math.ceil(n / step) * step;

/**
 * The range each size slider covers: this medium's own smallest to largest work,
 * rounded out to the step. Paper tops out near 160 cm and canvas near 250, so one
 * fixed range would waste most of the track on one of them. Null when no work has a
 * recorded size, so there is nothing to slide over.
 */
export function sizeBounds(
  works: Pick<ManifestEntry, "widthCm" | "heightCm">[],
): SizeBounds | null {
  const sized = works.filter((w) => w.widthCm > 0 && w.heightCm > 0);
  if (sized.length === 0) return null;
  const range = (pick: (w: (typeof sized)[number]) => number) => {
    const values = sized.map(pick);
    const min = floorTo(Math.min(...values), SIZE_STEP_CM);
    const max = ceilTo(Math.max(...values), SIZE_STEP_CM);
    // A medium whose works are all one size still needs a track to slide along.
    return { min, max: max > min ? max : min + SIZE_STEP_CM };
  };
  return { width: range((w) => w.widthCm), height: range((w) => w.heightCm) };
}
