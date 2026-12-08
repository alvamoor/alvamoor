// Colour families a work can be filtered by, and the detection that suggests them.
//
// Deliberately free of imports and of non-erasable TypeScript, so that
// scripts/backfill-colors.mjs can load this file directly under Node and use the
// exact code /admin uses at upload time. One detector, not two that drift apart.

export const COLOR_NAMES = [
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "brown",
  "black",
  "gray",
  "white",
] as const;

export type ColorName = (typeof COLOR_NAMES)[number];

/** Swatch shown in the filter and the admin picker — a stand-in for the family, not a measurement. */
export const COLOR_SWATCH: Record<ColorName, string> = {
  red: "#c8312b",
  orange: "#e07b22",
  yellow: "#e8c53a",
  green: "#4f9a50",
  blue: "#2f6fbf",
  purple: "#7b4fa8",
  pink: "#e58aae",
  brown: "#7a5232",
  black: "#1c1c1c",
  gray: "#8c8c8c",
  white: "#f4f1ea",
};

export function isColorName(v: unknown): v is ColorName {
  return (
    typeof v === "string" && (COLOR_NAMES as readonly string[]).includes(v)
  );
}

/** The most families a single work is tagged with. */
export const MAX_COLORS = 3;

/** A chromatic family must cover at least this share of the picture to count. */
const CHROMATIC_MIN_SHARE = 0.06;
/** Black must cover at least this much of the whole picture, so a few specks of ink do not count. */
const BLACK_MIN_SHARE = 0.06;
/**
 * ...and at least this share of what is not white paper. Judged against the whole
 * sheet, a bold black shape on a big white page would never reach a quarter; judged
 * against the ink it is plainly black.
 */
const BLACK_MIN_INK_SHARE = 0.3;

/**
 * Which family one pixel belongs to. Hue picks the family; saturation and value
 * separate the neutrals (black, gray, white) and split brown and pink off the
 * orange/yellow and red hues they are really darker or paler versions of.
 */
export function classifyPixel(r: number, g: number, b: number): ColorName {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const delta = max - min;
  const v = max;
  const s = max === 0 ? 0 : delta / max;

  // Ink and shadow are rarely pure: near-black with a blue or brown cast is still black.
  if (v < 0.22) return "black";
  // Below this saturation a pixel reads as a neutral whatever its hue — warm paper,
  // cool shadow — which keeps a tinted white from being called orange or blue.
  if (s < 0.2) return v < 0.3 ? "black" : v > 0.8 ? "white" : "gray";
  if (v < 0.42 && s < 0.4) return "black";

  let h: number;
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  if (max === rn) h = 60 * (((gn - bn) / delta + 6) % 6);
  else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
  else h = 60 * ((rn - gn) / delta + 4);

  if (h < 15 || h >= 345) return v > 0.75 && s < 0.5 ? "pink" : "red";
  if (h < 40) return v < 0.6 ? "brown" : "orange";
  if (h < 70) return v < 0.55 ? "brown" : "yellow";
  if (h < 165) return "green";
  if (h < 260) return "blue";
  if (h < 300) return "purple";
  return "pink";
}

/**
 * Suggests up to MAX_COLORS families for an image, from its RGBA pixels.
 *
 * Paper works are mostly paper, so "white" would otherwise be the answer for half
 * the gallery and a filter on it useless. Chromatic families are therefore judged
 * on their own share of the picture, white and gray are only a fallback for a work
 * that has nothing else, and black is judged against the ink, not the paper.
 *
 * Pass a small image (about 64px on the long side) — this counts every pixel.
 */
export function extractColors(
  rgba: ArrayLike<number>,
  max: number = MAX_COLORS,
): ColorName[] {
  const counts = new Map<ColorName, number>();
  let total = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue; // transparent
    const name = classifyPixel(rgba[i], rgba[i + 1], rgba[i + 2]);
    counts.set(name, (counts.get(name) ?? 0) + 1);
    total++;
  }
  if (total === 0) return [];

  const share = (c: ColorName) => (counts.get(c) ?? 0) / total;
  const byShare = (a: ColorName, b: ColorName) => share(b) - share(a);

  const ink = total - (counts.get("white") ?? 0);
  const isBlack =
    share("black") >= BLACK_MIN_SHARE &&
    ink > 0 &&
    (counts.get("black") ?? 0) / ink >= BLACK_MIN_INK_SHARE;

  const picked = COLOR_NAMES.filter((c) =>
    c === "black"
      ? isBlack
      : c === "gray" || c === "white"
        ? false
        : share(c) >= CHROMATIC_MIN_SHARE,
  )
    .sort(byShare)
    .slice(0, max);

  if (picked.length > 0) return picked;

  // Nothing qualified: an all-neutral work. Say what it mostly is.
  const dominant = [...COLOR_NAMES].sort(byShare)[0];
  return share(dominant) > 0 ? [dominant] : [];
}
