import type { ManifestEntry } from "./artworks";
import { type ColorName, isColorName } from "./colors";

export type WorkFilter = {
  maxWidthCm?: number;
  maxHeightCm?: number;
  colors: ColorName[];
};

export const EMPTY_FILTER: WorkFilter = { colors: [] };

const MAX_CM = 1000;

export function isFilterActive(f: WorkFilter): boolean {
  return (
    f.maxWidthCm !== undefined ||
    f.maxHeightCm !== undefined ||
    f.colors.length > 0
  );
}

export function activeCount(f: WorkFilter): number {
  const size = f.maxWidthCm !== undefined || f.maxHeightCm !== undefined;
  return (size ? 1 : 0) + (f.colors.length > 0 ? 1 : 0);
}

type Filterable = Pick<
  ManifestEntry,
  "widthCm" | "heightCm" | "colors" | "status"
>;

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
  if (f.colors.length > 0) {
    if (!work.colors?.some((c) => f.colors.includes(c))) return false;
  }
  return true;
}

export function isSearching(f: WorkFilter, panelOpen: boolean): boolean {
  return panelOpen || isFilterActive(f);
}

export function colorCounts(
  works: Pick<ManifestEntry, "colors">[],
): { color: ColorName; count: number }[] {
  const counts = new Map<ColorName, number>();
  for (const w of works)
    for (const c of w.colors ?? []) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts]
    .map(([color, count]) => ({ color, count }))
    .sort((a, b) => b.count - a.count);
}

export function parseLimitCm(v: string | null): number | undefined {
  if (v === null || v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= MAX_CM ? n : undefined;
}

export function parseFilter(search: string): WorkFilter {
  const p = new URLSearchParams(search);
  const seen = new Set<ColorName>();
  for (const c of (p.get("colors") ?? "").split(","))
    if (isColorName(c)) seen.add(c);
  return {
    maxWidthCm: parseLimitCm(p.get("width")),
    maxHeightCm: parseLimitCm(p.get("height")),
    colors: [...seen],
  };
}

export function serializeFilter(f: WorkFilter): string {
  const p = new URLSearchParams();
  if (f.maxWidthCm !== undefined) p.set("width", String(f.maxWidthCm));
  if (f.maxHeightCm !== undefined) p.set("height", String(f.maxHeightCm));
  if (f.colors.length > 0) p.set("colors", f.colors.join(","));
  return p.toString().replaceAll("%2C", ",");
}

export const SIZE_STEP_CM = 5;

export type SizeBounds = {
  width: { min: number; max: number };
  height: { min: number; max: number };
};

const floorTo = (n: number, step: number) => Math.floor(n / step) * step;
const ceilTo = (n: number, step: number) => Math.ceil(n / step) * step;

export function sizeBounds(
  works: Pick<ManifestEntry, "widthCm" | "heightCm">[],
): SizeBounds | null {
  const sized = works.filter((w) => w.widthCm > 0 && w.heightCm > 0);
  if (sized.length === 0) return null;
  const range = (pick: (w: (typeof sized)[number]) => number) => {
    const values = sized.map(pick);
    const min = floorTo(Math.min(...values), SIZE_STEP_CM);
    const max = ceilTo(Math.max(...values), SIZE_STEP_CM);
    return { min, max: max > min ? max : min + SIZE_STEP_CM };
  };
  return { width: range((w) => w.widthCm), height: range((w) => w.heightCm) };
}
