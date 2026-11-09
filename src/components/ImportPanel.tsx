// ============================================================
// ImportPanel — GIS file + Excel/CSV import and layer manager
// ============================================================

import { useState } from "react";
import type { GisLayer, ExcelDataset } from "@/types";
import { importGisFile } from "@/lib/gis-import";
import { importExcelFile } from "@/lib/excel-import";
import Dropzone from "@/components/Dropzone";

interface Props {
  layers: GisLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onRenameLayer: (id: string, name: string) => void;
  onMoveUpLayer: (id: string) => void;
  onMoveDownLayer: (id: string) => void;
  onZoomToLayer: (id: string) => void;
  excelDatasets: ExcelDataset[];
  onGisImported: (layer: GisLayer) => void;
  onExcelImported: (ds: ExcelDataset) => void;
  onExcelRemoved: (fileName: string) => void;
  onFlash: (msg: string) => void;
}

const EyeOn = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
  </svg>
);
const EyeOff = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);
const TrashIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);
const ZoomIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line>
  </svg>
);
const SheetIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
    <rect x="3" y="3" width="18" height="18" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="9" x2="9" y2="21" />
  </svg>
);

export default function ImportPanel({
  layers,
  selectedLayerId: _selectedLayerId,
  onSelectLayer,
  onToggleVisible,
  onDeleteLayer,
  onRenameLayer: _onRenameLayer,
  onMoveUpLayer: _onMoveUpLayer,
  onMoveDownLayer: _onMoveDownLayer,
  onZoomToLayer,
  excelDatasets,
  onGisImported,
  onExcelImported,
  onExcelRemoved,
  onFlash,
}: Props) {
  const [gisLoading, setGisLoading] = useState(false);
  const [excelLoading, setExcelLoading] = useState(false);
  const [gisError, setGisError] = useState<string | null>(null);
  const [excelError, setExcelError] = useState<string | null>(null);

  const handleGisFile = async (file: File) => {
    setGisLoading(true);
    setGisError(null);
    try {
      const layer = await importGisFile(file);
      if (layer.features.length === 0) throw new Error("No features found in this file.");
      onGisImported(layer);
      onFlash(`Imported ${layer.features.length.toLocaleString()} features from ${file.name}`);
    } catch (err) {
      setGisError(err instanceof Error ? err.message : "Could not read this GIS file.");
    } finally {
      setGisLoading(false);
    }
  };

  const handleExcelFile = async (file: File) => {
    setExcelLoading(true);
    setExcelError(null);
    try {
      const ds = await importExcelFile(file);
      if (ds.rows.length === 0) throw new Error("No data rows found.");
      onExcelImported(ds);
      onFlash(`Loaded ${ds.rows.length.toLocaleString()} rows from ${file.name}`);
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : "Could not read this file.");
    } finally {
      setExcelLoading(false);
    }
  };

  return (
    <div className="panel-enter">
      {/* ── STEP 01: IMPORT DATA ── */}
      <section className="sidebar-section intro-section compact">
        <div className="section-kicker">STEP 01</div>
        <h1>Import your spatial &amp; tabular data.</h1>
        <p>Drop GIS layers (SHP, GeoJSON, KML) and Excel/CSV spreadsheets. All files are parsed privately in your browser.</p>
      </section>

      <section className="sidebar-section border-top">
        <Dropzone
          accept=".shp,.zip,.geojson,.json,.kml,.kmz"
          label="Drop GIS file to import"
          hint="SHP (ZIP) · GeoJSON · JSON · KML · KMZ"
          loading={gisLoading}
          onFile={handleGisFile}
        />
        {gisError && <div className="error-note">{gisError}</div>}

      {/* ── GIS LAYERS LIST (Clean source-summary layout matching Excel) ── */}
      {layers.map((layer) => {
        return (
          <div
            key={layer.id}
            className="source-summary"
            style={{ marginTop: 14 }}
            onClick={() => onSelectLayer(layer.id)}
          >
            <div className="source-icon upload">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                <line x1="8" y1="2" x2="8" y2="18" />
                <line x1="16" y1="6" x2="16" y2="22" />
              </svg>
            </div>
            <div style={{ flex: "1 1 0%", minWidth: 0 }}>
              <strong>{layer.name}</strong>
              <span>
                {layer.fileName} · {layer.features.length.toLocaleString()} features · {layer.columns.length} cols
              </span>
            </div>
            <button
              title={layer.visible ? "Hide layer" : "Show layer"}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: layer.visible ? "#0d9488" : "#94a3b8",
                padding: "4px 5px",
                display: "grid",
                placeItems: "center",
              }}
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisible(layer.id);
              }}
            >
              {layer.visible ? <EyeOn /> : <EyeOff />}
            </button>
            <button
              title="Zoom to layer"
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "#475569",
                padding: "4px 5px",
                display: "grid",
                placeItems: "center",
              }}
              onClick={(e) => {
                e.stopPropagation();
                onZoomToLayer(layer.id);
              }}
            >
              <ZoomIcon />
            </button>
            <button
              title="Remove layer"
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "#b0392c",
                padding: "4px 6px",
                display: "grid",
                placeItems: "center",
              }}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteLayer(layer.id);
              }}
            >
              <TrashIcon />
            </button>
          </div>
        );
      })}

      <div style={{ marginTop: 16 }}></div>

      <Dropzone
        accept=".xlsx,.xls,.csv,.txt"
        label="Drop Excel or CSV file"
        hint="XLSX · XLS · CSV"
        loading={excelLoading}
        onFile={handleExcelFile}
      />
      {excelError && <div className="error-note">{excelError}</div>}

      {/* ── LOADED EXCEL DATASETS (Directly below Excel dropzone) ── */}
      {excelDatasets.map((ds) => (
        <div key={ds.fileName} className="source-summary" style={{ marginTop: 14 }}>
          <div className="source-icon sheet"><SheetIcon /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong>{ds.fileName}</strong>
            <span>
              {ds.sheetName ? `${ds.sheetName} · ` : ""}
              {ds.rows.length.toLocaleString()} rows · {ds.columns.length} cols
            </span>
          </div>
          <button
            style={{ background: "none", border: "none", cursor: "pointer", color: "#b0392c", padding: "4px 6px" }}
            title="Remove dataset"
            onClick={() => onExcelRemoved(ds.fileName)}
          >
            <TrashIcon />
          </button>
        </div>
      ))}
      </section>
    </div>
  );
}
