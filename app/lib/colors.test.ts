import { describe, expect, it } from "vitest";

import { classifyPixel, extractColors } from "./colors";

/** RGBA pixels from [r, g, b, count] runs. */
function pixels(...runs: [number, number, number, number][]): number[] {
  const out: number[] = [];
  for (const [r, g, b, n] of runs)
    for (let i = 0; i < n; i++) out.push(r, g, b, 255);
  return out;
}

describe("classifyPixel", () => {
  it.each([
    [200, 30, 30, "red"],
    [230, 130, 30, "orange"],
    [235, 215, 40, "yellow"],
    [235, 190, 50, "yellow"],
    [60, 160, 70, "green"],
    [40, 100, 200, "blue"],
    [120, 70, 170, "purple"],
    [235, 150, 180, "pink"],
    [120, 80, 50, "brown"],
    [10, 10, 10, "black"],
    [40, 45, 60, "black"],
    [55, 55, 60, "black"],
    [225, 215, 195, "white"],
    [140, 140, 140, "gray"],
    [250, 248, 240, "white"],
  ] as const)("(%i, %i, %i) is %s", (r, g, b, name) => {
    expect(classifyPixel(r, g, b)).toBe(name);
  });
});

describe("extractColors", () => {
  it("ignores the paper: a blue wash on white is blue, not white", () => {
    const img = pixels([250, 248, 240, 800], [40, 100, 200, 200]);
    expect(extractColors(img)).toEqual(["blue"]);
  });

  it("orders families by how much of the picture they cover", () => {
    const img = pixels(
      [200, 30, 30, 100],
      [60, 160, 70, 300],
      [40, 100, 200, 200],
    );
    expect(extractColors(img)).toEqual(["green", "blue", "red"]);
  });

  it("caps the result", () => {
    const img = pixels(
      [200, 30, 30, 100],
      [60, 160, 70, 100],
      [40, 100, 200, 100],
      [235, 215, 40, 100],
    );
    expect(extractColors(img)).toHaveLength(3);
    expect(extractColors(img, 2)).toHaveLength(2);
  });

  it("drops a family that is only a speck", () => {
    const img = pixels([250, 248, 240, 980], [200, 30, 30, 20]);
    expect(extractColors(img)).not.toContain("red");
  });

  it("calls black ink on a big white page black", () => {
    expect(
      extractColors(pixels([250, 248, 240, 850], [10, 10, 10, 150])),
    ).toEqual(["black"]);
  });

  it("does not call a few specks of ink black", () => {
    expect(
      extractColors(pixels([250, 248, 240, 980], [10, 10, 10, 20])),
    ).toEqual(["white"]);
  });

  it("does not let black outlines on a colourful work outweigh the colour", () => {
    expect(
      extractColors(
        pixels([40, 100, 200, 500], [10, 10, 10, 100], [250, 248, 240, 400]),
      ),
    ).toEqual(["blue"]);
  });

  it("falls back to the dominant neutral when nothing else qualifies", () => {
    expect(extractColors(pixels([250, 248, 240, 1000]))).toEqual(["white"]);
    expect(extractColors(pixels([140, 140, 140, 1000]))).toEqual(["gray"]);
  });

  it("skips transparent pixels and copes with an empty image", () => {
    expect(extractColors([40, 100, 200, 0])).toEqual([]);
    expect(extractColors([])).toEqual([]);
  });
});
