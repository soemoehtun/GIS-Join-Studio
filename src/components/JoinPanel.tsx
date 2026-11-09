// ============================================================
// JoinPanel — configure & execute GIS-to-Excel left join
// ============================================================

import { useEffect, useState } from "react";
import type { GisLayer, ExcelDataset, JoinConfig, DuplicateStrategy } from "@/types";
import { performJoin, applyJoin } from "@/lib/join";

interface Props {
  layer: GisLayer | null;
  layers?: GisLayer[];
  onSelectLayer?: (id: string) => void;
  excelDatasets: ExcelDataset[];
  onJoinDone: (updated: GisLayer) => void;
  onFlash: (msg: string) => void;
  onToggleTable?: () => void;
  showTable?: boolean;
}

export default function JoinPanel({
  layer,
  layers,
  onSelectLayer: _onSelectLayer,
  excelDatasets,
  onJoinDone,
  onFlash,
  onToggleTable,
  showTable,
}: Props) {
  const activeLayer = layer ?? (layers && layers.length > 0 ? layers[0] : null);
  const excel = excelDatasets.length > 0 ? excelDatasets[0] : null;

  const [gisKey, setGisKey] = useState(activeLayer?.joinConfig?.gisKey ?? "");
  const [excelKey, setExcelKey] = useState(activeLayer?.joinConfig?.excelKey ?? "");
  const [busy, setBusy] = useState(false);

  // Default strategy is always Keep First record
  const dupStrategy: DuplicateStrategy = "first";

  useEffect(() => {
    if (activeLayer?.joinConfig?.gisKey && !gisKey) {
      setGisKey(activeLayer.joinConfig.gisKey);
    }
    if (activeLayer?.joinConfig?.excelKey && !excelKey) {
      setExcelKey(activeLayer.joinConfig.excelKey);
    }
  }, [activeLayer]);

  const handleJoin = async () => {
    if (!activeLayer) {
      onFlash("Please import a GIS layer first.");
      return;
    }
    if (!excel || !gisKey || !excelKey) {
      onFlash("Please select both GIS and Excel join keys first.");
      return;
    }
    setBusy(true);
    try {
      const config: JoinConfig = {
        gisKey,
        excelDatasetId: excel.fileName,
        excelKey,
        duplicateStrategy: dupStrategy,
      };
      const result = performJoin(activeLayer, excel, config);
      const updated = applyJoin(activeLayer, result, config);
      onJoinDone(updated);
      const pct = Math.round(result.diagnostics.matchRate * 100);
      onFlash(`Join complete — ${result.diagnostics.matched.toLocaleString()} matched (${pct}%)`);
    } finally {
      setBusy(false);
    }
  };

  const diag = activeLayer?.joinResult?.diagnostics;

  return (
    <div className="panel-enter">
      {/* ── STEP 02: JOIN DATASETS ── */}
      <section className="sidebar-section intro-section compact">
        <div className="section-kicker">STEP 02</div>
        <h1>Join your datasets.</h1>
        <p>Select matching join keys from your GIS layer and spreadsheet to merge attributes together.</p>
      </section>

      <section className="sidebar-section border-top">
        {/* GIS Join Key */}
        <div className="mapping-field" style={{ marginBottom: 14 }}>
          <div className="mapping-label">
            <label>GIS Join Key<b>*</b></label>
            <span>{activeLayer ? `from ${activeLayer.name}` : "GIS attribute"}</span>
          </div>
          <select
            className="field-control"
            disabled={!activeLayer}
            value={gisKey}
            onChange={(e) => setGisKey(e.target.value)}
          >
            <option value="">{activeLayer ? "— Select GIS column —" : "— Import GIS layer first —"}</option>
            {activeLayer?.columns.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

      {/* Excel Join Key */}
      <div className="mapping-field" style={{ marginBottom: 14 }}>
        <div className="mapping-label">
          <label>Excel Join Key<b>*</b></label>
          <span>{excel ? `from ${excel.fileName}` : "Tabular key"}</span>
        </div>
        <select
          className="field-control"
          disabled={!excel}
          value={excelKey}
          onChange={(e) => setExcelKey(e.target.value)}
        >
          <option value="">{excel ? "— Select Excel column —" : "— Select or drop Excel file first —"}</option>
          {excel?.columns.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Run Left Join Button */}
      <button
        type="button"
        className="connect-button"
        disabled={!activeLayer || !excel || !gisKey || !excelKey || busy}
        onClick={handleJoin}
        style={{ width: "100%", marginTop: 8, marginBottom: 16 }}
      >
        {busy ? "Joining…" : "Run Left Join"}
      </button>

      {/* Diagnostics Card — Always visible */}
      <div className="join-diag" style={{ marginTop: 16 }}>
        <div className="diag-title">Join Diagnostics</div>
        <div className="diag-row">
          <span>Total GIS features</span>
          <strong>{layer ? layer.features.length.toLocaleString() : "0"}</strong>
        </div>
        <div className="diag-row matched">
          <span>✓ Matched</span>
          <strong>{diag ? `${diag.matched.toLocaleString()} (${Math.round(diag.matchRate * 100)}%)` : "0 (0%)"}</strong>
        </div>
        <div className="diag-row unmatched">
          <span>✗ Unmatched</span>
          <strong>{diag ? diag.unmatched.toLocaleString() : (layer ? layer.features.length.toLocaleString() : "0")}</strong>
        </div>
        <div className="diag-row">
          <span>Empty GIS keys</span>
          <strong>{diag ? diag.emptyGisKeys : "0"}</strong>
        </div>
        <div className="diag-row">
          <span>Empty Excel keys</span>
          <strong>{diag ? diag.emptyExcelKeys : "0"}</strong>
        </div>
        {diag && diag.duplicateExcelKeys.length > 0 && (
          <div className="diag-warn">
            ⚠ {diag.duplicateExcelKeys.length} duplicate key{diag.duplicateExcelKeys.length > 1 ? "s" : ""} in Excel:&nbsp;
            {diag.duplicateExcelKeys.slice(0, 5).join(", ")}{diag.duplicateExcelKeys.length > 5 ? "…" : ""}
          </div>
        )}
      </div>

      {/* Show Excel / Attribute Table Checkbox — below Diagnostics card */}
      {onToggleTable && (
        <label
          className="check-row"
          style={{
            marginTop: 14,
            marginBottom: 16,
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={!!showTable}
            onChange={onToggleTable}
          />
          <span>
            <strong>Show Excel / Attribute Table</strong>
            <small>Display spreadsheet data viewer below the map</small>
          </span>
        </label>
      )}
      </section>
    </div>
  );
}
