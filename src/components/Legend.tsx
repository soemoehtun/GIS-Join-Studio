// ============================================================
// Legend — dynamic thematic legend overlay
// Always shown on the right side above zoom buttons
// Height dynamically adapts based on data items
// Title prominently displays the selected column name
// ============================================================

import type { GisLayer } from "@/types";

interface Props {
  layers: GisLayer[];
  position?: "bottom-left" | "bottom-right" | "top-left" | "top-right";
  onPositionChange?: (p: "bottom-left" | "bottom-right" | "top-left" | "top-right") => void;
}

export default function Legend({ layers }: Props) {
  const activeLayers = layers.filter(
    (l) => l.visible && (l.activeThematic || l.thematics.length > 0)
  );
  if (activeLayers.length === 0) return null;

  return (
    <div
      className="legend-panel"
      style={{
        position: "absolute",
        zIndex: 400,
        right: 14,
        bottom: 14,
        height: "fit-content",
        maxHeight: "calc(100% - 30px)",
        overflowY: "auto",
      }}
    >
      {activeLayers.map((layer) => {
        const thematic =
          (layer.activeThematic
            ? layer.thematics.find((t) => t.column === layer.activeThematic)
            : null) ??
          layer.thematics[0] ??
          null;
        if (!thematic) return null;

        const titleName = thematic.column || layer.name || "Legend";

        return (
          <div key={layer.id} className="legend-layer">
            <div
              className="legend-toolbar"
              style={{
                borderBottom: "1px solid #edf2f0",
                paddingBottom: 5,
                marginBottom: 7,
              }}
            >
              <span
                className="legend-title-label"
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  color: "#113432",
                  textTransform: "none",
                  letterSpacing: "0.01em",
                }}
              >
                {titleName}
              </span>
            </div>

            {thematic.type === "single" && (
              <div className="legend-row">
                <span className="legend-swatch" style={{ background: thematic.singleColor, borderRadius: 2 }} />
                <span>All features</span>
              </div>
            )}

            {thematic.type === "graduated" &&
              (thematic.breaks.length > 0 ? thematic.breaks : (thematic.manualBreaks ?? [])).map((b, i) => (
                <div key={i} className="legend-row">
                  <span className="legend-swatch" style={{ background: b.color, borderRadius: 2 }} />
                  <span>{b.label}</span>
                </div>
              ))}

            {thematic.type === "categorized" &&
              thematic.categories.map((cat) => (
                <div key={cat.value} className="legend-row">
                  <span className="legend-swatch" style={{ background: cat.color, borderRadius: 2 }} />
                  <span title={cat.label}>
                    {cat.label.length > 22 ? cat.label.slice(0, 20) + "…" : cat.label}
                  </span>
                </div>
              ))}
          </div>
        );
      })}
    </div>
  );
}
