"use client";

import { useTranslations } from "next-intl";
import { type CSSProperties, useId, useState } from "react";

import { COLOR_SWATCH, type ColorName } from "@/app/lib/colors";
import {
  EMPTY_FILTER,
  SIZE_STEP_CM,
  type SizeBounds,
  type WorkFilter,
  activeCount,
  isFilterActive,
} from "@/app/lib/work-filter";

import styles from "../works.module.css";

type Tab = "size" | "color";

type Props = {
  filter: WorkFilter;
  onChange: (next: WorkFilter) => void;
  /** Colours that occur in this medium, with how many works carry each. */
  colors: { color: ColorName; count: number }[];
  /** What each size slider spans; null when no work has a recorded size. */
  bounds: SizeBounds | null;
  /** Whether the panel is open. Owned by the grid, because opening it starts a search. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shown: number;
  total: number;
};

// The row between the section nav and the grid: how many works are showing on the
// left, the filter button on the right, and the controls opening beneath it in flow.
// In flow rather than floating, so it cannot fight the sticky header and nav for
// stacking, and does not change the nav height the tile anchors are measured from.
export default function GridFilters({
  filter,
  onChange,
  colors,
  bounds,
  open,
  onOpenChange,
  shown,
  total,
}: Props) {
  const t = useTranslations("Gallery");
  const panelId = useId();
  const active = isFilterActive(filter);
  const tabs: Tab[] = [
    ...(bounds ? (["size"] as const) : []),
    ...(colors.length > 0 ? (["color"] as const) : []),
  ];
  const [picked, setPicked] = useState<Tab>("size");
  const tab = tabs.includes(picked) ? picked : tabs[0];
  const isSet: Record<Tab, boolean> = {
    size: filter.maxWidthCm !== undefined || filter.maxHeightCm !== undefined,
    color: filter.colors.length > 0,
  };

  function toggleColor(color: ColorName) {
    const has = filter.colors.includes(color);
    onChange({
      ...filter,
      colors: has
        ? filter.colors.filter((c) => c !== color)
        : [...filter.colors, color],
    });
  }

  return (
    <div className={styles.filters}>
      <div className={styles.filterSection}>
        <div className={styles.filterRow}>
          <span className={styles.filterLine} aria-hidden="true" />
          <div className={styles.filterTools}>
            <button
              type="button"
              className={styles.filterToggle}
              aria-expanded={open}
              aria-controls={panelId}
              // The icon is the whole visible label, so the name is spelled out for
              // screen readers — including how many filters are on.
              aria-label={
                active
                  ? t("filterCount", { count: activeCount(filter) })
                  : t("filter")
              }
              title={t("filter")}
              onClick={() => onOpenChange(!open)}
            >
              <FilterIcon />
            </button>
            {active && (
              <button
                type="button"
                className={styles.filterBadge}
                aria-label={t("reset")}
                title={t("reset")}
                onClick={() => onChange(EMPTY_FILTER)}
              >
                <span className={styles.filterBadgeCount}>
                  {activeCount(filter)}
                </span>
                <span className={styles.filterBadgeX} aria-hidden="true">
                  ×
                </span>
              </button>
            )}
          </div>
        </div>

        {open && (
          <div id={panelId} className={styles.filterPanel}>
            <div
              className={styles.filterTabs}
              role="tablist"
              aria-label={t("filter")}
            >
              {tabs.map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  id={`${panelId}-${name}`}
                  aria-selected={tab === name}
                  aria-controls={`${panelId}-panel`}
                  className={`${styles.filterTab} ${
                    tab === name ? styles.filterTabOn : ""
                  }`}
                  onClick={() => setPicked(name)}
                >
                  {name === "size" ? t("sizeLabel") : t("colorLabel")}
                  {isSet[name] && (
                    <span className={styles.filterTabDot} aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>

            <div
              id={`${panelId}-panel`}
              role="tabpanel"
              aria-labelledby={`${panelId}-${tab}`}
              className={styles.filterDrawer}
            >
              {bounds && tab === "size" && (
                <div
                  className={styles.filterSizes}
                  role="group"
                  aria-label={t("fitsWithin")}
                >
                  <SizeSlider
                    label={t("width")}
                    min={bounds.width.min}
                    max={bounds.width.max}
                    value={filter.maxWidthCm}
                    onCommit={(maxWidthCm) =>
                      onChange({ ...filter, maxWidthCm })
                    }
                  />
                  <SizeSlider
                    label={t("height")}
                    min={bounds.height.min}
                    max={bounds.height.max}
                    value={filter.maxHeightCm}
                    onCommit={(maxHeightCm) =>
                      onChange({ ...filter, maxHeightCm })
                    }
                  />
                </div>
              )}
              {tab === "color" && colors.length > 0 && (
                <div
                  className={styles.filterColors}
                  style={
                    {
                      "--count": colors.length,
                      background: `linear-gradient(to right, ${colors
                        .map(({ color }) => COLOR_SWATCH[color])
                        .join(", ")})`,
                    } as CSSProperties
                  }
                >
                  {colors.map(({ color, count }) => {
                    const on = filter.colors.includes(color);
                    return (
                      <button
                        key={color}
                        type="button"
                        className={`${styles.filterSwatch} ${
                          on ? styles.filterSwatchOn : ""
                        }`}
                        aria-pressed={on}
                        aria-label={`${t(`colorNames.${color}`)} (${count})`}
                        title={`${t(`colorNames.${color}`)} (${count})`}
                        onClick={() => toggleColor(color)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <div className={styles.filterMeta}>
        <span className={styles.filterCount} aria-live="polite">
          {
            // Only when something has actually been narrowed down: "103 of 103" says
            // nothing, and shown can only be smaller than total because of a filter.
            shown < total ? t("showing", { shown, total }) : ""
          }
        </span>
        {active && (
          <button
            type="button"
            className={styles.filterReset}
            onClick={() => onChange(EMPTY_FILTER)}
          >
            {t("reset")}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * One size limit as a slider. The right-hand end is "any": a limit equal to the
 * largest work in the medium excludes nothing, so it is stored as no limit at all
 * rather than as a number that happens to be big. Steps are SIZE_STEP_CM, and being a
 * native range input it works with the arrow keys and screen readers unchanged.
 */
function SizeSlider({
  label,
  min,
  max,
  value,
  onCommit,
}: {
  label: string;
  min: number;
  max: number;
  value: number | undefined;
  onCommit: (next: number | undefined) => void;
}) {
  const t = useTranslations("Gallery");
  const labelId = useId();
  // A limit from an old link can sit outside this medium's range; show it clamped.
  const current =
    value === undefined ? max : Math.min(Math.max(value, min), max);
  const unlimited = value === undefined || value >= max;
  const reading = unlimited ? t("any") : t("upTo", { value: current });

  return (
    <div className={styles.filterField}>
      <span className={styles.filterFieldHead}>
        <span id={labelId} className={styles.filterFieldLabel}>
          {label}
        </span>
        <span className={styles.filterReadout}>{reading}</span>
      </span>
      <input
        className={styles.filterRange}
        type="range"
        min={min}
        max={max}
        step={SIZE_STEP_CM}
        value={current}
        // How far along the track the thumb is, for painting the filled part.
        style={
          {
            "--pos": `${((current - min) / (max - min)) * 100}%`,
          } as CSSProperties
        }
        aria-labelledby={labelId}
        aria-valuetext={reading}
        onChange={(e) => {
          const next = Number(e.target.value);
          onCommit(next >= max ? undefined : next);
        }}
      />
    </div>
  );
}

/** Two sliders: reads as "adjust what is shown", and stays legible at this size. */
function FilterIcon() {
  return (
    <svg
      className={styles.filterIcon}
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 8h8M17 8h4M3 16h2M11 16h10" />
      <circle cx="14" cy="8" r="2.25" />
      <circle cx="8" cy="16" r="2.25" />
    </svg>
  );
}
