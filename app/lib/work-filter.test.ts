import { describe, expect, it } from "vitest";

import {
  EMPTY_FILTER,
  activeCount,
  colorCounts,
  isFilterActive,
  isSearching,
  matchesFilter,
  parseFilter,
  parseLimitCm,
  serializeFilter,
  sizeBounds,
} from "./work-filter";

const work = (
  widthCm: number,
  heightCm: number,
  colors?: never[] | string[],
  status: "available" | "sold" = "available",
) =>
  ({ widthCm, heightCm, colors, status }) as Parameters<
    typeof matchesFilter
  >[0];

describe("matchesFilter", () => {
  it("lets everything through with no filter", () => {
    expect(matchesFilter(work(100, 80), EMPTY_FILTER, true)).toBe(true);
    expect(matchesFilter(work(0, 0), EMPTY_FILTER, true)).toBe(true);
  });

  it("fits when both sides are within the limits, edges included", () => {
    const f = { maxWidthCm: 100, maxHeightCm: 80, colors: [] };
    expect(matchesFilter(work(100, 80), f, true)).toBe(true);
    expect(matchesFilter(work(101, 80), f, true)).toBe(false);
    expect(matchesFilter(work(100, 81), f, true)).toBe(false);
  });

  it("does not rotate: a landscape work does not fit a portrait space", () => {
    expect(
      matchesFilter(
        work(120, 60),
        {
          maxWidthCm: 70,
          maxHeightCm: 130,
          colors: [],
        },
        true,
      ),
    ).toBe(false);
  });

  it("treats a single limit as the only constraint", () => {
    expect(
      matchesFilter(work(50, 500), { maxWidthCm: 60, colors: [] }, true),
    ).toBe(true);
    expect(
      matchesFilter(work(500, 50), { maxHeightCm: 60, colors: [] }, true),
    ).toBe(true);
  });

  it("leaves out works with no recorded size while a size limit is set", () => {
    expect(
      matchesFilter(work(0, 0), { maxWidthCm: 100, colors: [] }, true),
    ).toBe(false);
  });

  it("matches a work carrying any chosen colour, and not an untagged one", () => {
    const f = { colors: ["blue", "red"] as const };
    expect(
      matchesFilter(
        work(1, 1, ["green", "red"]),
        { colors: [...f.colors] },
        true,
      ),
    ).toBe(true);
    expect(
      matchesFilter(work(1, 1, ["green"]), { colors: [...f.colors] }, true),
    ).toBe(false);
    expect(matchesFilter(work(1, 1), { colors: [...f.colors] }, true)).toBe(
      false,
    );
  });

  it("needs size and colour to both pass", () => {
    const f = { maxWidthCm: 50, colors: ["blue" as const] };
    expect(matchesFilter(work(40, 40, ["blue"]), f, true)).toBe(true);
    expect(matchesFilter(work(60, 40, ["blue"]), f, true)).toBe(false);
    expect(matchesFilter(work(40, 40, ["red"]), f, true)).toBe(false);
  });
});

describe("sold works", () => {
  const sold = work(40, 40, ["blue"], "sold");

  it("stay in the plain grid", () => {
    expect(matchesFilter(sold, EMPTY_FILTER, false)).toBe(true);
  });

  it("drop out once the visitor is searching, even before any limit is set", () => {
    expect(matchesFilter(sold, EMPTY_FILTER, true)).toBe(false);
    expect(matchesFilter(sold, { maxWidthCm: 100, colors: [] }, true)).toBe(
      false,
    );
    expect(matchesFilter(sold, { colors: ["blue"] }, true)).toBe(false);
  });

  it("do not take an available work with them", () => {
    expect(matchesFilter(work(40, 40), EMPTY_FILTER, true)).toBe(true);
  });
});

describe("isSearching", () => {
  it("is true when the panel is open or any filter is on, else false", () => {
    expect(isSearching(EMPTY_FILTER, false)).toBe(false);
    expect(isSearching(EMPTY_FILTER, true)).toBe(true);
    expect(isSearching({ colors: ["red"] }, false)).toBe(true);
    expect(isSearching({ maxWidthCm: 50, colors: [] }, true)).toBe(true);
  });
});

describe("colorCounts", () => {
  it("counts works per colour, most common first", () => {
    expect(
      colorCounts([{ colors: ["blue", "red"] }, { colors: ["blue"] }, {}]),
    ).toEqual([
      { color: "blue", count: 2 },
      { color: "red", count: 1 },
    ]);
  });
});

describe("active state", () => {
  it("counts size as one filter however many limits it has, and colour as one", () => {
    expect(isFilterActive(EMPTY_FILTER)).toBe(false);
    expect(
      activeCount({ maxWidthCm: 1, maxHeightCm: 2, colors: ["red"] }),
    ).toBe(2);
    expect(activeCount({ maxHeightCm: 2, colors: [] })).toBe(1);
    expect(activeCount({ colors: ["red", "blue"] })).toBe(1);
  });
});

describe("parseFilter / serializeFilter", () => {
  it("round-trips", () => {
    const f = {
      maxWidthCm: 100,
      maxHeightCm: 80.5,
      colors: ["blue" as const, "green" as const],
    };
    expect(serializeFilter(f)).toBe("width=100&height=80.5&colors=blue,green");
    expect(parseFilter(serializeFilter(f))).toEqual(f);
  });

  it("serialises an empty filter to nothing", () => {
    expect(serializeFilter(EMPTY_FILTER)).toBe("");
  });

  it("ignores junk, unknown colours and absurd sizes", () => {
    expect(
      parseFilter("width=abc&height=-5&colors=blue,nonsense,blue"),
    ).toEqual({
      maxWidthCm: undefined,
      maxHeightCm: undefined,
      colors: ["blue"],
    });
    expect(parseFilter("width=99999").maxWidthCm).toBeUndefined();
  });

  it("accepts a decimal comma", () => {
    expect(parseFilter("width=80,5").maxWidthCm).toBe(80.5);
  });
});

describe("parseLimitCm", () => {
  it("reads a typed size", () => {
    expect(parseLimitCm("100")).toBe(100);
    expect(parseLimitCm(" 80,5 ")).toBe(80.5);
  });

  it("treats empty, zero, negative, huge and non-numeric as no limit", () => {
    for (const v of ["", "  ", "0", "-3", "1001", "abc", "1e9", null])
      expect(parseLimitCm(v)).toBeUndefined();
  });
});

describe("sizeBounds", () => {
  it("covers each side's own range, rounded out to the step", () => {
    expect(
      sizeBounds([
        { widthCm: 22, heightCm: 41 },
        { widthCm: 101, heightCm: 63 },
      ]),
    ).toEqual({
      width: { min: 20, max: 105 },
      height: { min: 40, max: 65 },
    });
  });

  it("ignores works with no recorded size", () => {
    expect(
      sizeBounds([
        { widthCm: 0, heightCm: 0 },
        { widthCm: 30, heightCm: 40 },
      ]),
    ).toEqual({ width: { min: 30, max: 35 }, height: { min: 40, max: 45 } });
  });

  it("is null when nothing has a size", () => {
    expect(sizeBounds([])).toBeNull();
    expect(sizeBounds([{ widthCm: 0, heightCm: 0 }])).toBeNull();
  });
});
