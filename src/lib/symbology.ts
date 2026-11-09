// ============================================================
// Symbology helpers — build breaks & classify features
// ============================================================

import type {
  GisFeature,
  GisLayer,
  ThematicMap,
  ColorBreak,
  CategoryColor,
  ClassMethod,
  ColorRamp,
} from "@/types";
import { COLOR_RAMPS, defaultThematic } from "@/types";
import { jenksBreaks, classifyQuantile, classifyEqual } from "./jenks";

// ─── Numeric parser ───────────────────────────────────────

export function parseNumeric(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return isFinite(v) ? v : null;
  const s = String(v).trim().replace(/,/g, "");
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}

// ─── Color interpolation ──────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) =>
        Math.round(Math.max(0, Math.min(255, v)))
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

export function interpolateRamp(ramp: string[], t: number): string {
  if (!ramp || ramp.length === 0) return "#888888";
  if (ramp.length === 1) return ramp[0];
  t = Math.max(0, Math.min(1, t));
  const scaledT = t * (ramp.length - 1);
  const idx = Math.floor(scaledT);
  const frac = scaledT - idx;
  if (idx >= ramp.length - 1) return ramp[ramp.length - 1];
  const c1 = hexToRgb(ramp[idx]);
  const c2 = hexToRgb(ramp[idx + 1]);
  return rgbToHex(
    c1[0] + (c2[0] - c1[0]) * frac,
    c1[1] + (c2[1] - c1[1]) * frac,
    c1[2] + (c2[2] - c1[2]) * frac
  );
}

// ─── Formatting ───────────────────────────────────────────

function fmt(v: number): string {
  if (v === null || v === undefined || isNaN(v)) return "";
  if (Number.isInteger(v)) return String(v);
  return v.toFixed(2);
}

// ─── Build graduated breaks ───────────────────────────────

export function buildGraduatedBreaks(
  features: GisFeature[],
  column: string,
  method: ClassMethod,
  nClasses: number,
  colorRamp: ColorRamp,
  existingManualBreaks?: ColorBreak[]
): ColorBreak[] {
  const values = features
    .map((f) => parseNumeric(f.properties[column]))
    .filter((v): v is number => v !== null);

  if (values.length === 0) return [];

  const min = Math.min(...values);
  const max = Math.max(...values);
  const ramp = COLOR_RAMPS[colorRamp] ?? COLOR_RAMPS.blues;

  if (method === "manual" && existingManualBreaks && existingManualBreaks.length > 0) {
    // Retain user's manual bounds with updated ramp colors
    return existingManualBreaks.map((b, i) => {
      const t = existingManualBreaks.length > 1 ? i / (existingManualBreaks.length - 1) : 0;
      return {
        ...b,
        color: interpolateRamp(ramp, t),
        label: `${fmt(b.min)} – ${fmt(b.max)}`,
      };
    });
  }

  let bounds: number[] = [];
  if (method === "jenks") {
    bounds = jenksBreaks(values, nClasses);
  } else if (method === "quantile") {
    bounds = classifyQuantile(values, nClasses);
  } else if (method === "equal") {
    bounds = classifyEqual(values, nClasses);
  } else {
    // Fallback to equal interval
    bounds = classifyEqual(values, nClasses);
  }

  if (bounds.length < 2) {
    bounds = [min, max];
  }

  const breaks: ColorBreak[] = [];
  const numSteps = bounds.length - 1;
  for (let i = 0; i < numSteps; i++) {
    const t = numSteps > 1 ? i / (numSteps - 1) : 0;
    const rawMin = bounds[i];
    const rawMax = bounds[i + 1];
    const bMin = Number.isInteger(rawMin) ? rawMin : Number(rawMin.toFixed(2));
    const bMax = Number.isInteger(rawMax) ? rawMax : Number(rawMax.toFixed(2));
    breaks.push({
      min: bMin,
      max: bMax,
      color: interpolateRamp(ramp, t),
      label: `${fmt(bMin)} – ${fmt(bMax)}`,
    });
  }
  return breaks;
}

// ─── Build categorized colors ─────────────────────────────

const CAT_PALETTE = [
  "#3b82f6", "#ef4444", "#22c55e", "#f59e0b", "#8b5cf6",
  "#ec4899", "#06b6d4", "#f97316", "#14b8a6", "#84cc16",
  "#a855f7", "#6366f1", "#f43f5e", "#2563eb",
];

export function buildCategories(features: GisFeature[], column: string): CategoryColor[] {
  const actualCol =
    features.length > 0
      ? Object.keys(features[0].properties).find(
          (k) => k.toLowerCase() === column.toLowerCase()
        ) ?? column
      : column;

  const unique = Array.from(
    new Set(
      features.map((f) => {
        const v = f.properties[actualCol];
        return v === null || v === undefined ? "(no data)" : String(v).trim();
      })
    )
  ).slice(0, 50); // cap at 50 unique categories

  return unique.map((v, i) => ({
    value: v,
    color: CAT_PALETTE[i % CAT_PALETTE.length],
    label: v,
  }));
}

// ─── Classify a single feature ────────────────────────────

export function getFeatureColor(feature: GisFeature, thematic: ThematicMap): string {
  if (thematic.type === "single") return thematic.singleColor;

  // Case-insensitive & trimmed property lookup
  let raw = feature.properties[thematic.column];
  if (raw === undefined) {
    const key = Object.keys(feature.properties).find(
      (k) => k.toLowerCase() === thematic.column.toLowerCase()
    );
    if (key) raw = feature.properties[key];
  }

  if (thematic.type === "categorized") {
    if (raw === null || raw === undefined) return thematic.noDataColor;
    const str = String(raw).trim();
    const strLower = str.toLowerCase();
    let cat = thematic.categories.find(
      (c) => c.value === str || c.value.trim() === str || c.value.trim().toLowerCase() === strLower
    );
    return cat ? cat.color : (thematic.unmatchedColor ?? thematic.noDataColor ?? "#94a3b8");
  }

  // Graduated or Manual
  const val = parseNumeric(raw);
  if (val === null) return thematic.noDataColor;

  const breaks =
    thematic.classMethod === "manual" && thematic.manualBreaks?.length > 0
      ? thematic.manualBreaks
      : thematic.breaks;

  if (!breaks || breaks.length === 0) return thematic.singleColor;

  // Check intervals
  for (let i = 0; i < breaks.length; i++) {
    const b = breaks[i];
    const isFirst = i === 0;
    const isLast = i === breaks.length - 1;
    const matches =
      (isFirst ? val >= b.min : val > b.min) &&
      (isLast ? val <= b.max : val <= b.max);
    if (matches) return b.color;
  }

  // Values outside the defined classification breaks are unmatched
  return thematic.unmatchedColor ?? thematic.noDataColor;
}

// ─── Auto-build a thematic from scratch ───────────────────

export function autoThematic(layer: GisLayer, column: string): ThematicMap {
  const t = defaultThematic(column);
  const rawValues = layer.features
    .map((f) => f.properties[column])
    .filter((v) => v !== null && v !== undefined && String(v).trim() !== "");

  const numericCount = rawValues.filter((v) => parseNumeric(v) !== null).length;
  const isNumeric = rawValues.length > 0 && numericCount / rawValues.length >= 0.8;

  if (isNumeric) {
    t.type = "graduated";
    t.breaks = buildGraduatedBreaks(
      layer.features,
      column,
      t.classMethod,
      t.nClasses,
      t.colorRamp
    );
  } else {
    t.type = "categorized";
    t.categories = buildCategories(layer.features, column);
  }
  return t;
}
