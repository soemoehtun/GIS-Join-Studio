// ============================================================
// ExportPanel — Step 04: Render layers and export KMZ / CSV
// Clicking "Export CSV Table" opens a popup modal via createPortal
// ============================================================

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { GisLayer } from "@/types";

interface Props {
  layers: GisLayer[];
  selectedLayer: GisLayer | null;
  onDraw: () => void;
  onExportKmz: () => void;
  onExportCsv?: (columns?: string[]) => void;
}

export default function ExportPanel({
  layers,
  selectedLayer,
  onDraw,
  onExportKmz,
  onExportCsv,
}: Props) {
  const hasLayers = layers.length > 0;
  const targetLayer = selectedLayer ?? layers.find((l) => l.visible) ?? layers[0] ?? null;

  // Modal & column selection state
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [selectedCols, setSelectedCols] = useState<string[]>([]);
  const [colSearch, setColSearch] = useState("");

  const allColumns = useMemo(() => {
    return targetLayer ? targetLayer.columns : [];
  }, [targetLayer]);

  // Default all columns to selected whenever target layer changes
  useEffect(() => {
    if (allColumns.length > 0) {
      setSelectedCols(allColumns);
    } else {
      setSelectedCols([]);
    }
  }, [targetLayer?.id, allColumns]);

  const filteredColumns = useMemo(() => {
    const q = colSearch.trim().toLowerCase();
    if (!q) return allColumns;
    return allColumns.filter((c) => c.toLowerCase().includes(q));
  }, [allColumns, colSearch]);

  const toggleColumn = (col: string) => {
    setSelectedCols((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const handleSelectAll = () => {
    setSelectedCols(allColumns);
  };

  const handleClear = () => {
    setSelectedCols([]);
  };

  const handleConfirmExportCsv = () => {
    if (selectedCols.length === 0) return;
    onExportCsv?.(selectedCols);
    setShowCsvModal(false);
  };

  return (
    <div className="panel-enter">
      <section className="sidebar-section intro-section compact">
        <div className="section-kicker">STEP 04</div>
        <h1>Draw &amp; export.</h1>
        <p>Render your joined map layers, visualize attributes, and export KMZ or CSV datasets.</p>
      </section>

      <section className="sidebar-section border-top">
        {/* Draw & Render button */}
        <button
          className="connect-button"
          disabled={!hasLayers}
          onClick={onDraw}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          Calculate &amp; Draw
        </button>

        {/* Export Buttons */}
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
          <button
            className="action-button action-blue"
            disabled={!hasLayers}
            onClick={onExportKmz}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export KMZ
          </button>

          {onExportCsv && (
            <button
              className="action-button"
              disabled={!hasLayers}
              onClick={() => setShowCsvModal(true)}
              style={{
                background: "#ffffff",
                color: "#1e3a37",
                border: "1px solid #c9d8d5",
                boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <polyline points="10 9 9 9 8 9" />
              </svg>
              Export CSV Table
            </button>
          )}
        </div>
      </section>

      {/* ══════════════ CSV COLUMN SELECTOR POPUP MODAL (PORTAL) ══════════════ */}
      {showCsvModal && typeof document !== "undefined" && createPortal(
        <div
          className="modal-backdrop"
          onClick={() => setShowCsvModal(false)}
        >
          <div
            className="guide-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(480px, 92vw)",
              maxHeight: "min(86vh, 600px)",
              background: "#ffffff",
              borderRadius: 10,
              boxShadow: "0 25px 60px -10px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(0, 0, 0, 0.08)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              position: "relative",
            }}
          >
            {/* Modal Header */}
            <div
              className="guide-head"
              style={{
                padding: "16px 20px 14px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                background: "#f8fafc",
              }}
            >
              <div>
                <h2 style={{ fontSize: "16px", fontWeight: 750, color: "#0f172a", margin: 0, letterSpacing: "-0.01em" }}>
                  Select Columns to Export
                </h2>
                <p style={{ fontSize: "11px", color: "#64748b", margin: "4px 0 0", lineHeight: 1.4 }}>
                  Choose which attribute columns to include in your CSV export.
                </p>
              </div>
              <button
                type="button"
                className="guide-close"
                onClick={() => setShowCsvModal(false)}
                title="Close"
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "#64748b",
                  padding: "4px",
                  borderRadius: "4px",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div
              className="guide-body"
              style={{
                padding: "16px 20px",
                flex: 1,
                overflowY: "auto",
                minHeight: 0,
              }}
            >
              {/* Filter & Selection toolbar */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                  gap: 12,
                }}
              >
                {allColumns.length > 5 ? (
                  <div style={{ position: "relative", flex: 1 }}>
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)" }}
                    >
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search columns…"
                      value={colSearch}
                      onChange={(e) => setColSearch(e.target.value)}
                      style={{
                        width: "100%",
                        height: 30,
                        padding: "0 26px 0 28px",
                        fontSize: 11.5,
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        background: "#ffffff",
                        outline: "none",
                      }}
                    />
                    {colSearch && (
                      <button
                        type="button"
                        onClick={() => setColSearch("")}
                        style={{
                          position: "absolute",
                          right: 7,
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "#94a3b8",
                          fontSize: 12,
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, fontWeight: 600, color: "#475569" }}>Available Columns</div>
                )}

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    style={{
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: 5,
                      color: "#0f766e",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                      padding: "4px 10px",
                    }}
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    style={{
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: 5,
                      color: "#64748b",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                      padding: "4px 10px",
                    }}
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Column list */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 6,
                  padding: "4px 8px",
                  maxHeight: 250,
                  overflowY: "auto",
                }}
              >
                {filteredColumns.map((col) => {
                  const isChecked = selectedCols.includes(col);
                  return (
                    <label
                      key={col}
                      className="check-row"
                      style={{
                        marginTop: 0,
                        padding: "7px 6px",
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        cursor: "pointer",
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleColumn(col)}
                      />
                      <span
                        style={{
                          fontSize: "12px",
                          color: isChecked ? "#0f172a" : "#64748b",
                          fontWeight: isChecked ? 650 : 400,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={col}
                      >
                        {col}
                      </span>
                    </label>
                  );
                })}
                {filteredColumns.length === 0 && (
                  <div style={{ fontSize: 11, color: "#94a3b8", padding: "20px 0", textAlign: "center" }}>
                    No matching columns found
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              className="guide-footer"
              style={{
                padding: "12px 20px",
                borderTop: "1px solid #e2e8f0",
                background: "#f8fafc",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span className="guide-count" style={{ fontSize: "11.5px", color: "#64748b" }}>
                <strong style={{ color: "#0f172a" }}>{selectedCols.length}</strong> of {allColumns.length} columns selected
              </span>
              <div className="guide-actions" style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowCsvModal(false)}
                  style={{ height: 34, padding: "0 14px", fontSize: 11.5, borderRadius: 6 }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={selectedCols.length === 0}
                  onClick={handleConfirmExportCsv}
                  style={{
                    height: 34,
                    padding: "0 16px",
                    fontSize: 11.5,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 6,
                    fontWeight: 650,
                  }}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Export CSV ({selectedCols.length})
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
