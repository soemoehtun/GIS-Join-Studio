// ============================================================
// SymbologyPanel — thematic mapping for a GIS layer
// Supports single, categorized, and graduated symbology
// with full user assignment of class ranges (custom min/max,
// add/remove ranges, custom colors and labels)
// ============================================================

import { useState, useEffect, useMemo } from "react";
import type {
  GisLayer,
  ThematicMap,
  SymbologyType,
  ClassMethod,
  ColorRamp,
  ColorBreak,
} from "@/types";
import { COLOR_RAMPS } from "@/types";
import {
  buildGraduatedBreaks,
  buildCategories,
  autoThematic,
  parseNumeric,
} from "@/lib/symbology";

interface Props {
  layer: GisLayer | null;
  layers?: GisLayer[];
  onSelectLayer?: (id: string) => void;
  onUpdate: (updated: GisLayer) => void;
  showLabels?: boolean;
  onToggleLabels?: (show: boolean) => void;
  labelColumn?: string | null;
  onSelectLabelColumn?: (col: string) => void;
}

const RAMPS: ColorRamp[] = [
  "blues",
  "greens",
  "reds",
  "purples",
  "oranges",
  "spectral",
  "rdylgn",
  "viridis",
];

function RampPreview({ ramp }: { ramp: ColorRamp }) {
  const colors = COLOR_RAMPS[ramp] ?? COLOR_RAMPS.blues;
  return (
    <div
      style={{
        display: "flex",
        height: 12,
        borderRadius: 2,
        overflow: "hidden",
        flex: 1,
      }}
    >
      {colors.map((c, i) => (
        <span key={i} style={{ flex: 1, background: c }} />
      ))}
    </div>
  );
}

function ColorSwatch({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label
      style={{
        position: "relative",
        width: 22,
        height: 22,
        display: "inline-block",
        cursor: "pointer",
        border: "1px solid #cbd5e1",
        borderRadius: 3,
        flexShrink: 0,
        overflow: "hidden",
      }}
      title="Click to change color"
    >
      <span style={{ position: "absolute", inset: 0, background: value }} />
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0,
          cursor: "pointer",
          border: "none",
          padding: 0,
          width: "100%",
          height: "100%",
        }}
      />
    </label>
  );
}

function formatNumberVal(v: number | undefined | null): string {
  if (v === null || v === undefined || isNaN(v)) return "";
  if (Number.isInteger(v)) return String(v);
  return v.toFixed(2);
}

function NumberInput({
  value,
  onChange,
  onCommit,
  min,
  max,
  step,
  title,
  style,
  className,
}: {
  value: number;
  onChange?: (val: number) => void;
  onCommit?: (val: number) => void;
  min?: number;
  max?: number;
  step?: number | string;
  title?: string;
  style?: React.CSSProperties;
  className?: string;
}) {
  const [text, setText] = useState<string>(formatNumberVal(value));

  useEffect(() => {
    setText(formatNumberVal(value));
  }, [value]);

  const commit = (str: string) => {
    if (str === "" || isNaN(Number(str))) {
      setText(formatNumberVal(value));
      return;
    }
    let num = parseFloat(str);
    if (!Number.isInteger(num)) {
      num = Number(num.toFixed(2));
    }
    if (min !== undefined && num < min) num = min;
    if (max !== undefined && num > max) num = max;
    setText(formatNumberVal(num));
    if (onCommit) onCommit(num);
    else if (onChange) onChange(num);
  };

  return (
    <input
      type="number"
      className={className ?? "field-control"}
      style={style}
      title={title}
      min={min}
      max={max}
      step={step ?? "any"}
      value={text}
      onChange={(e) => {
        const str = e.target.value;
        setText(str);
        if (str !== "" && !isNaN(Number(str))) {
          let num = parseFloat(str);
          if (!Number.isInteger(num)) {
            num = Number(num.toFixed(2));
          }
          if (onChange) onChange(num);
        }
      }}
      onBlur={() => commit(text)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          commit(text);
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

const DEFAULT_PREVIEW_THEMATIC: ThematicMap = {
  column: "",
  type: "categorized",
  singleColor: "#3b82f6",
  fillOpacity: 0.7,
  strokeColor: "#ffffff",
  strokeWidth: 1.5,
  pointSize: 8,
  noDataColor: "#94a3b8",
  unmatchedColor: "#e2e8f0",
  classMethod: "jenks",
  nClasses: 5,
  colorRamp: "blues",
  breaks: [
    { min: 0, max: 20, color: "#eff6ff", label: "0 – 20" },
    { min: 20, max: 40, color: "#bfdbfe", label: "20 – 40" },
    { min: 40, max: 60, color: "#60a5fa", label: "40 – 60" },
    { min: 60, max: 80, color: "#2563eb", label: "60 – 80" },
    { min: 80, max: 100, color: "#1e3a8a", label: "80 – 100" },
  ],
  manualBreaks: [],
  categories: [
    { value: "Sample Category A", color: "#3b82f6", label: "Sample Category A" },
    { value: "Sample Category B", color: "#10b981", label: "Sample Category B" },
    { value: "Sample Category C", color: "#f59e0b", label: "Sample Category C" },
  ],
};

const SINGLE_PALETTE = [
  "#6366f1",
  "#ec4899",
  "#14b8a6",
  "#f59e0b",
  "#8b5cf6",
  "#ef4444",
  "#0ea5e9",
  "#22c55e",
  "#f43f5e",
  "#a855f7",
];

export default function SymbologyPanel({
  layer,
  layers,
  onSelectLayer,
  onUpdate,
  showLabels,
  onToggleLabels,
  labelColumn,
  onSelectLabelColumn,
}: Props) {
  const [selColumn, setSelColumn] = useState<string>("");
  const [userThematic, setUserThematic] = useState<ThematicMap | null>(null);

  useEffect(() => {
    if (!layer) return;
    if (layer.activeThematic) {
      const t = layer.thematics.find((t) => t.column === layer.activeThematic);
      setSelColumn(layer.activeThematic);
      setUserThematic(t ?? null);
    } else if (layer.columns.length > 0) {
      // Auto-initialize active thematic for the first column
      const defaultCol = layer.columns[0];
      const initialThematic = autoThematic(layer, defaultCol);
      setSelColumn(defaultCol);
      setUserThematic(initialThematic);
      const others = layer.thematics.filter((x) => x.column !== defaultCol);
      onUpdate({
        ...layer,
        thematics: [...others, initialThematic],
        activeThematic: defaultCol,
      });
    } else {
      setSelColumn("");
      setUserThematic(null);
    }
  }, [layer?.id, layer?.activeThematic]); // eslint-disable-line react-hooks/exhaustive-deps

  const thematic: ThematicMap =
    userThematic ??
    (layer && layer.columns.length > 0
      ? autoThematic(layer, layer.columns[0])
      : DEFAULT_PREVIEW_THEMATIC);

  const save = (t: ThematicMap) => {
    setUserThematic(t);
    if (!layer) return;
    const others = layer.thematics.filter((x) => x.column !== t.column);
    onUpdate({
      ...layer,
      thematics: [...others, t],
      activeThematic: t.column,
    });
  };

  const applyColumn = (col: string) => {
    if (!col) {
      clearThematic();
      return;
    }
    setSelColumn(col);
    if (layer) {
      const existing = layer.thematics.find((t) => t.column === col);
      const t = existing ?? autoThematic(layer, col);
      save(t);
    } else {
      save({ ...thematic, column: col });
    }
  };

  const clearThematic = () => {
    if (layer) {
      onUpdate({ ...layer, activeThematic: null });
    }
    setSelColumn("");
    setUserThematic(null);
  };

  const rebuildGraduated = (t: ThematicMap) => {
    if (!layer || !t.column) {
      const colors = (COLOR_RAMPS[t.colorRamp] ?? COLOR_RAMPS.blues).slice(0, t.nClasses);
      const step = 100 / t.nClasses;
      const breaks: ColorBreak[] = colors.map((c, i) => ({
        min: Math.round(i * step),
        max: Math.round((i + 1) * step),
        color: c,
        label: `${Math.round(i * step)} – ${Math.round((i + 1) * step)}`,
      }));
      return { ...t, breaks, manualBreaks: t.classMethod === "manual" ? breaks : t.manualBreaks };
    }
    const breaks = buildGraduatedBreaks(
      layer.features,
      t.column,
      t.classMethod,
      t.nClasses,
      t.colorRamp,
      t.classMethod === "manual" && t.manualBreaks?.length > 0 ? t.manualBreaks : undefined
    );
    return {
      ...t,
      breaks,
      manualBreaks: t.classMethod === "manual" ? breaks : t.manualBreaks,
    };
  };

  const rebuildCategorized = (t: ThematicMap) => {
    if (!layer || !t.column) return t;
    const existing = new Map(t.categories.map((c) => [c.value, c.color]));
    const cats = buildCategories(layer.features, t.column).map((c) => ({
      ...c,
      color: existing.get(c.value) ?? c.color,
    }));
    return { ...t, categories: cats };
  };

  const changeType = (type: SymbologyType) => {
    if (!thematic) return;
    let t = { ...thematic, type };
    if (type === "graduated") {
      t = rebuildGraduated(t);
    } else if (type === "categorized") {
      t = rebuildCategorized(t);
    }
    save(t);
  };

  // ── User Self-Assignment of Class Ranges ─────────────────
  const handleRangeLimitChange = (
    index: number,
    field: "min" | "max",
    val: number
  ) => {
    if (!thematic) return;
    const roundFloat = (v: number) => (Number.isInteger(v) ? v : Number(v.toFixed(2)));
    const valRounded = roundFloat(val);
    const base = thematic.breaks.length > 0 ? thematic.breaks : (thematic.manualBreaks ?? []);
    const updatedBreaks = base.map((b, i) => {
      if (i !== index) return b;
      const updated = { ...b, [field]: valRounded };
      const minFmt = Number.isInteger(updated.min) ? String(updated.min) : updated.min.toFixed(2);
      const maxFmt = Number.isInteger(updated.max) ? String(updated.max) : updated.max.toFixed(2);
      return {
        ...updated,
        label: `${minFmt} – ${maxFmt}`,
      };
    });
    save({
      ...thematic,
      classMethod: "manual",
      breaks: updatedBreaks,
      manualBreaks: updatedBreaks,
      nClasses: updatedBreaks.length,
    });
  };

  const handleBreakColorChange = (index: number, color: string) => {
    if (!thematic) return;
    const base = thematic.breaks.length > 0 ? thematic.breaks : (thematic.manualBreaks ?? []);
    const updatedBreaks = base.map((b, i) => (i === index ? { ...b, color } : b));
    save({
      ...thematic,
      classMethod: "manual",
      breaks: updatedBreaks,
      manualBreaks: updatedBreaks,
    });
  };

  const handleAddRange = () => {
    if (!thematic) return;
    const base = thematic.breaks.length > 0 ? thematic.breaks : (thematic.manualBreaks ?? []);
    const last = base[base.length - 1];
    const prevDelta =
      base.length > 1
        ? Math.max(1, base[base.length - 1].max - base[base.length - 2].max)
        : last
        ? Math.max(1, last.max - last.min)
        : 100;

    const roundFloat = (v: number) => (Number.isInteger(v) ? v : Number(v.toFixed(2)));
    const newMin = roundFloat(last ? last.max : 0);
    const newMax = roundFloat(newMin + prevDelta);
    const ramp = COLOR_RAMPS[thematic.colorRamp] ?? COLOR_RAMPS.blues;
    const newColor = ramp[Math.min(ramp.length - 1, base.length)] ?? "#2563eb";

    const minFmt = Number.isInteger(newMin) ? String(newMin) : newMin.toFixed(2);
    const maxFmt = Number.isInteger(newMax) ? String(newMax) : newMax.toFixed(2);
    const newBreak: ColorBreak = {
      min: newMin,
      max: newMax,
      color: newColor,
      label: `${minFmt} – ${maxFmt}`,
    };

    const nextBreaks = [...base, newBreak];
    save({
      ...thematic,
      classMethod: "manual",
      breaks: nextBreaks,
      manualBreaks: nextBreaks,
      nClasses: nextBreaks.length,
    });
  };

  const handleRemoveRange = (index: number) => {
    if (!thematic) return;
    const base = thematic.breaks.length > 0 ? thematic.breaks : (thematic.manualBreaks ?? []);
    if (base.length <= 1) return; // Keep at least 1 class break
    const nextBreaks = base.filter((_, i) => i !== index);
    save({
      ...thematic,
      classMethod: "manual",
      breaks: nextBreaks,
      manualBreaks: nextBreaks,
      nClasses: nextBreaks.length,
    });
  };

  const handleRecalculateAuto = (method: ClassMethod) => {
    if (!thematic) return;
    const t = rebuildGraduated({
      ...thematic,
      classMethod: method,
    });
    save(t);
  };

  const activeBreaks =
    thematic?.type === "graduated"
      ? thematic.breaks.length > 0
        ? thematic.breaks
        : (thematic.manualBreaks ?? [])
      : [];

  const columnStats = useMemo(() => {
    if (!layer || !thematic.column) return null;
    const vals = layer.features
      .map((f) => parseNumeric(f.properties[thematic.column]))
      .filter((v): v is number => v !== null && !isNaN(v));
    if (vals.length === 0) return null;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    return {
      min,
      max,
      count: vals.length,
      minStr: Number.isInteger(min) ? min.toLocaleString() : min.toFixed(2),
      maxStr: Number.isInteger(max) ? max.toLocaleString() : max.toFixed(2),
    };
  }, [layer, thematic.column]);

  const dataMinStr = columnStats
    ? columnStats.minStr
    : activeBreaks.length > 0
    ? Number.isInteger(activeBreaks[0].min)
      ? String(activeBreaks[0].min)
      : activeBreaks[0].min.toFixed(2)
    : null;

  const dataMaxStr = columnStats
    ? columnStats.maxStr
    : activeBreaks.length > 0
    ? Number.isInteger(activeBreaks[activeBreaks.length - 1].max)
      ? String(activeBreaks[activeBreaks.length - 1].max)
      : activeBreaks[activeBreaks.length - 1].max.toFixed(2)
    : null;

  return (
    <div className="panel-enter">
      {/* ── STEP 03: STYLE THE MAP ── */}
      <section className="sidebar-section intro-section compact">
        <div className="section-kicker">STEP 03</div>
        <h1>Style the map.</h1>
        <p>Apply single color, categorized attributes, or graduated color ranges across your features.</p>
      </section>

      <section className="sidebar-section border-top">
        {/* Active Layer selector if multiple */}
      {layers && layers.length > 1 && (
        <div className="mapping-field" style={{ marginBottom: 14 }}>
          <div className="mapping-label"><label>Active GIS Layer</label></div>
          <select
            className="field-control"
            value={layer?.id ?? ""}
            onChange={(e) => onSelectLayer?.(e.target.value)}
          >
            {layers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.features.length.toLocaleString()} features)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Symbology Color mode tabs */}
      <div className="mapping-field" style={{ marginTop: 12 }}>
        <div style={{ marginBottom: 6 }}>
          <span style={{ fontSize: "9.5px", fontWeight: 750, letterSpacing: "0.06em", color: "#64748b", textTransform: "uppercase" }}>
            Color Mode
          </span>
        </div>
        <div className="analysis-tablist" role="tablist" aria-label="Color mode">
          <button
            type="button"
            role="tab"
            aria-selected={thematic.type === "single"}
            className={`analysis-tab ${thematic.type === "single" ? "active" : ""}`}
            onClick={() => changeType("single")}
          >
            <span>Single Color</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={thematic.type !== "single"}
            className={`analysis-tab ${thematic.type !== "single" ? "active" : ""}`}
            onClick={() => changeType("categorized")}
          >
            <span>Categorized</span>
          </button>
        </div>
      </div>

      {/* When Single Color is chosen: ONLY show single color swatches */}
      {thematic.type === "single" ? (
        <div style={{ marginTop: 16 }}>
          <span
            className="field-label"
            style={{
              display: "block",
              marginBottom: 8,
              fontSize: "11px",
              fontWeight: 750,
              color: "#16413e",
            }}
          >
            {layer?.geomType === "Point" || layer?.geomType === "MultiPoint"
              ? "Point Color"
              : layer?.geomType === "LineString" || layer?.geomType === "MultiLineString"
              ? "Line Color"
              : "Fill Color"}
          </span>
          <div className="sw-row">
            {SINGLE_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                className={`sw ${thematic.singleColor === c ? "active" : ""}`}
                title={c}
                style={{ background: c }}
                onClick={() => save({ ...thematic, singleColor: c })}
              />
            ))}
            <label className="sw sw-custom" title="Custom color">
              <input
                type="color"
                value={thematic.singleColor}
                onChange={(e) =>
                  save({ ...thematic, singleColor: e.target.value })
                }
              />
              <span style={{ background: thematic.singleColor }} />
            </label>
          </div>
        </div>
      ) : (
        <>
          {/* Column selector */}
          <div className="mapping-field">
            <div className="mapping-label">
              <label>Visualize Column<b>*</b></label>
              <span>{layer ? `from ${layer.name}` : "Attribute column"}</span>
            </div>
            <select
              className="field-control"
              value={selColumn || thematic.column}
              onChange={(e) => applyColumn(e.target.value)}
            >
              <option value="">— Select column —</option>
              {layer?.columns.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Common opacity & styling */}
          <div className="range-setting" style={{ marginTop: 6, marginBottom: 14 }}>
            <div>
              <label>Fill Opacity</label>
              <span>{Math.round(thematic.fillOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={thematic.fillOpacity}
              onChange={(e) =>
                save({
                  ...thematic,
                  fillOpacity: parseFloat(e.target.value),
                })
              }
            />
          </div>

          {/* Stroke Width Slider (Row 1) */}
          <div className="range-setting" style={{ marginTop: 14, marginBottom: 14 }}>
            <div>
              <label>Stroke Width</label>
              <span>{thematic.strokeWidth} px</span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={0.5}
              value={thematic.strokeWidth}
              onChange={(e) =>
                save({
                  ...thematic,
                  strokeWidth: parseFloat(e.target.value) || 0,
                })
              }
            />
          </div>

          {/* Point Size Slider (Row 2) */}
          <div className="range-setting" style={{ marginTop: 14, marginBottom: 14 }}>
            <div>
              <label>Point Size</label>
              <span>{thematic.pointSize} px</span>
            </div>
            <input
              type="range"
              min={2}
              max={30}
              step={1}
              value={thematic.pointSize}
              onChange={(e) =>
                save({
                  ...thematic,
                  pointSize: parseInt(e.target.value) || 6,
                })
              }
            />
          </div>

          {/* Color swatches: Stroke, No Data, Unmatched */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 6,
              marginBottom: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "#f8fafc",
                padding: "6px 8px",
                borderRadius: 4,
                border: "1px solid #d1dcda",
                minHeight: 34,
              }}
            >
              <span style={{ fontSize: 10, fontWeight: 700, color: "#334155" }}>Stroke</span>
              <ColorSwatch
                value={thematic.strokeColor}
                onChange={(v) => save({ ...thematic, strokeColor: v })}
              />
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "#f8fafc",
                padding: "6px 8px",
                borderRadius: 4,
                border: "1px solid #d1dcda",
                minHeight: 34,
              }}
            >
              <span style={{ fontSize: 10, fontWeight: 700, color: "#334155" }}>No Data</span>
              <ColorSwatch
                value={thematic.noDataColor}
                onChange={(v) => save({ ...thematic, noDataColor: v })}
              />
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "#f8fafc",
                padding: "6px 8px",
                borderRadius: 4,
                border: "1px solid #d1dcda",
                minHeight: 34,
              }}
            >
              <span style={{ fontSize: 10, fontWeight: 700, color: "#334155" }}>Unmatched</span>
              <ColorSwatch
                value={thematic.unmatchedColor}
                onChange={(v) => save({ ...thematic, unmatchedColor: v })}
              />
            </div>
          </div>
        </>
      )}

          {/* Graduated Symbology */}
          {thematic.type === "graduated" && (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <div>
                  <div className="mapping-label">
                    <label>Method</label>
                  </div>
                  <select
                    className="field-control"
                    value={thematic.classMethod}
                    onChange={(e) => {
                      const method = e.target.value as ClassMethod;
                      handleRecalculateAuto(method);
                    }}
                  >
                    <option value="jenks">Natural Breaks (Jenks)</option>
                    <option value="quantile">Quantile</option>
                    <option value="equal">Equal Interval</option>
                    <option value="manual">Manual Ranges</option>
                  </select>
                </div>
                <div>
                  <div className="mapping-label">
                    <label>Classes</label>
                  </div>
                  <NumberInput
                    min={2}
                    max={12}
                    value={thematic.nClasses}
                    onCommit={(n) => {
                      const t = rebuildGraduated({
                        ...thematic,
                        nClasses: n,
                      });
                      save(t);
                    }}
                  />
                </div>
              </div>

              <div className="mapping-field">
                <div className="mapping-label">
                  <label>Color Ramp</label>
                </div>
                <select
                  className="field-control"
                  value={thematic.colorRamp}
                  onChange={(e) => {
                    const t = rebuildGraduated({
                      ...thematic,
                      colorRamp: e.target.value as ColorRamp,
                    });
                    save(t);
                  }}
                >
                  {RAMPS.map((r) => (
                    <option key={r} value={r}>
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </option>
                  ))}
                </select>
                <div style={{ marginTop: 6 }}>
                  <RampPreview ramp={thematic.colorRamp} />
                </div>
              </div>

              {/* ── User Assignable Class Ranges ── */}
              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 800,
                      color: "#1d3a37",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <span>Class Ranges</span>
                    {thematic.classMethod === "manual" && (
                      <span
                        style={{
                          fontSize: "8.5px",
                          fontWeight: 700,
                          background: "#fef3c7",
                          color: "#92400e",
                          padding: "1px 5px",
                          borderRadius: 3,
                        }}
                      >
                        Custom / Manual
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 5 }}>
                    <button
                      type="button"
                      className="secondary-button"
                      style={{ height: 24, fontSize: 9.5, padding: "0 7px" }}
                      onClick={handleAddRange}
                      title="Add a new custom range"
                    >
                      + Add Range
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      style={{ height: 24, fontSize: 9.5, padding: "0 7px" }}
                      onClick={() => handleRecalculateAuto("jenks")}
                      title="Auto-recalculate ranges using Jenks Natural Breaks"
                    >
                      ↺ Auto
                    </button>
                  </div>
                </div>

                <p
                  className="field-help"
                  style={{ marginTop: 0, marginBottom: 8, fontSize: 9 }}
                >
                  Edit Min, Max, or Color directly below. Adjusting any value switches to Custom Ranges.
                </p>

                {/* Overall Data Min & Max Range Badge */}
                {dataMinStr !== null && dataMaxStr !== null && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: "#f0fdfa",
                      border: "1px solid #ccfbf1",
                      borderRadius: 4,
                      padding: "6px 9px",
                      marginBottom: 8,
                      fontSize: "10.5px",
                      color: "#0f766e",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontWeight: 700, color: "#115e59" }}>Data Range:</span>
                      <span>
                        Min <strong>{dataMinStr}</strong>
                      </span>
                      <span style={{ color: "#99f6e4" }}>–</span>
                      <span>
                        Max <strong>{dataMaxStr}</strong>
                      </span>
                    </div>
                    {columnStats && (
                      <span style={{ fontSize: "9px", color: "#14b8a6", fontWeight: 600 }}>
                        {columnStats.count.toLocaleString()} records
                      </span>
                    )}
                  </div>
                )}

                {/* Warning: data values below lowest class min */}
                {columnStats && activeBreaks.length > 0 && columnStats.min < activeBreaks[0].min && (
                  <div
                    style={{
                      background: "#fff1f2",
                      border: "1px solid #fecdd3",
                      borderRadius: 4,
                      padding: "6px 8px",
                      marginBottom: 8,
                      fontSize: "9.5px",
                      color: "#9f1239",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 6,
                    }}
                  >
                    <span>
                      ⚠ <strong>Lowest value is {columnStats.minStr}</strong>, but Min Range starts at {activeBreaks[0].min}. Features below {activeBreaks[0].min} are <strong>Unmatched</strong>.
                    </span>
                    <button
                      type="button"
                      className="secondary-button"
                      style={{ height: 22, fontSize: 9, padding: "0 6px", whiteSpace: "nowrap", flexShrink: 0 }}
                      onClick={() => handleRangeLimitChange(0, "min", columnStats.min)}
                    >
                      Fix to {columnStats.minStr}
                    </button>
                  </div>
                )}

                {/* Warning: data values above highest class max */}
                {columnStats && activeBreaks.length > 0 && columnStats.max > activeBreaks[activeBreaks.length - 1].max && (
                  <div
                    style={{
                      background: "#fff1f2",
                      border: "1px solid #fecdd3",
                      borderRadius: 4,
                      padding: "6px 8px",
                      marginBottom: 8,
                      fontSize: "9.5px",
                      color: "#9f1239",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 6,
                    }}
                  >
                    <span>
                      ⚠ <strong>Highest value is {columnStats.maxStr}</strong>, but Max Range ends at {activeBreaks[activeBreaks.length - 1].max}. Features above {activeBreaks[activeBreaks.length - 1].max} are <strong>Unmatched</strong>.
                    </span>
                    <button
                      type="button"
                      className="secondary-button"
                      style={{ height: 22, fontSize: 9, padding: "0 6px", whiteSpace: "nowrap", flexShrink: 0 }}
                      onClick={() => handleRangeLimitChange(activeBreaks.length - 1, "max", columnStats.max)}
                    >
                      Fix to {columnStats.maxStr}
                    </button>
                  </div>
                )}

                {activeBreaks.length === 0 && (
                  <p className="field-help">No numeric values found in this column.</p>
                )}

                {/* Min / Max / Color column headers */}
                {activeBreaks.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "2px 7px 4px 7px",
                      fontSize: "9px",
                      fontWeight: 700,
                      color: "#64748b",
                      textTransform: "uppercase",
                      letterSpacing: "0.03em",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      <span style={{ flex: 1, minWidth: 44, textAlign: "left" }}>Min Range</span>
                      <span style={{ width: 10 }}></span>
                      <span style={{ flex: 1, minWidth: 44, textAlign: "left" }}>Max Range</span>
                    </div>
                    <span style={{ width: 22, textAlign: "center" }}>Color</span>
                    <span style={{ width: 18 }}></span>
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  {activeBreaks.map((b, i) => (
                    <div
                      key={i}
                      className="cat-row"
                      style={{
                        gap: 8,
                        alignItems: "center",
                        padding: "5px 7px",
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: 3,
                        marginBottom: 0,
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      {/* User-editable Min & Max Range Inputs */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <NumberInput
                          style={{
                            height: 26,
                            fontSize: 10,
                            padding: "2px 5px",
                            flex: 1,
                            minWidth: 44,
                          }}
                          value={b.min}
                          onChange={(val) => handleRangeLimitChange(i, "min", val)}
                          title="Range Minimum"
                        />
                        <span style={{ fontSize: 10, color: "#94a3b8" }}>–</span>
                        <NumberInput
                          style={{
                            height: 26,
                            fontSize: 10,
                            padding: "2px 5px",
                            flex: 1,
                            minWidth: 44,
                          }}
                          value={b.max}
                          onChange={(val) => handleRangeLimitChange(i, "max", val)}
                          title="Range Maximum"
                        />
                      </div>

                      <ColorSwatch
                        value={b.color}
                        onChange={(c) => handleBreakColorChange(i, c)}
                      />

                      {/* Remove Range Button */}
                      {activeBreaks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRange(i)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#94a3b8",
                            cursor: "pointer",
                            fontSize: 12,
                            padding: "2px 4px",
                            lineHeight: 1,
                            borderRadius: 3,
                          }}
                          title="Delete this range"
                          onMouseEnter={(e) =>
                            (e.currentTarget.style.color = "#dc2626")
                          }
                          onMouseLeave={(e) =>
                            (e.currentTarget.style.color = "#94a3b8")
                          }
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Categorized Symbology */}
          {thematic.type === "categorized" && (
            <>
              {thematic.categories.length === 0 && (
                <button
                  className="connect-button"
                  style={{ marginBottom: 10 }}
                  onClick={() => save(rebuildCategorized(thematic))}
                >
                  Auto-detect Categories
                </button>
              )}
              <div style={{ maxHeight: 220, overflowY: "auto", marginTop: 8 }}>
                {thematic.categories.map((cat, i) => (
                  <div key={cat.value} className="cat-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span className="cat-name" title={cat.value}>
                      {cat.label}
                    </span>
                    <ColorSwatch
                      value={cat.color}
                      onChange={(c) => {
                        const cats = [...thematic.categories];
                        cats[i] = { ...cat, color: c };
                        save({ ...thematic, categories: cats });
                      }}
                    />
                  </div>
                ))}
              </div>
            </>
          )}

        {/* Feature labels Toggle & Column Selector */}
        {onToggleLabels && (
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #dfe7e4" }}>
            <label
              className="check-row"
              style={{
                marginTop: 0,
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={!!showLabels}
                onChange={(e) => onToggleLabels(e.target.checked)}
              />
              <span>
                <strong>Feature labels</strong>
                <small>Display attribute labels on map features</small>
              </span>
            </label>

            {showLabels && layer && layer.columns.length > 0 && (
              <div className="mapping-field" style={{ marginTop: 12, marginBottom: 4 }}>
                <div className="mapping-label">
                  <label>Label Column</label>
                  <span>Choose field to show</span>
                </div>
                <select
                  className="field-control"
                  value={labelColumn || ""}
                  onChange={(e) => onSelectLabelColumn?.(e.target.value)}
                >
                  <option value="">— Auto-detect best name —</option>
                  {layer.columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
