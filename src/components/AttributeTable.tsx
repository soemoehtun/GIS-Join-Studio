// ============================================================
// AttributeTable — view joined data, GIS features, Excel
// High-performance tabular data inspector with clean UI
// ============================================================

import { useMemo, useState } from "react";
import type { GisLayer, GisFeature, ExcelDataset } from "@/types";
import { exportTableToCsv } from "@/lib/export-csv";

type TableTab = "joined" | "gis" | "excel";

interface Props {
  layer: GisLayer | null;
  excelDatasets: ExcelDataset[];
  selectedFeatureId: string | null;
  onFeatureSelect: (layerId: string, fid: string) => void;
  onClose: () => void;
}

const SortIcon = ({ dir }: { dir: "asc" | "desc" | null }) => (
  <span className={`attr-sort-icon ${dir ? "active" : ""}`}>
    {dir === "asc" ? (
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="18 15 12 9 6 15" />
      </svg>
    ) : dir === "desc" ? (
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    ) : (
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 15l5 5 5-5M7 9l5-5 5 5" />
      </svg>
    )}
  </span>
);

export default function AttributeTable({
  layer,
  excelDatasets,
  selectedFeatureId,
  onFeatureSelect,
  onClose,
}: Props) {
  const [tab, setTab] = useState<TableTab>("joined");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 100;

  const excelDs = layer?.joinConfig
    ? excelDatasets.find((d) => d.fileName === layer.joinConfig!.excelDatasetId) ?? null
    : null;

  const { cols, rows } = useMemo(() => {
    if (!layer) return { cols: [], rows: [] };
    if (tab === "joined") {
      return { cols: layer.columns, rows: layer.features };
    }
    if (tab === "gis") {
      const baseCols = layer.joinResult
        ? layer.columns.filter((c) => !layer.joinResult!.extraColumns.includes(c))
        : layer.columns;
      return { cols: baseCols, rows: layer.features };
    }
    // excel
    if (excelDs) {
      const fakeFeatures: GisFeature[] = excelDs.rows.map((r, i) => ({
        id: String(i),
        geometry: null,
        properties: r as Record<string, string | number | boolean | null>,
      }));
      return { cols: excelDs.columns, rows: fakeFeatures };
    }
    return { cols: [], rows: [] };
  }, [layer, tab, excelDs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((f) =>
      cols.some((c) => String(f.properties[c] ?? "").toLowerCase().includes(q))
    );
  }, [rows, cols, search]);

  const sorted = useMemo(() => {
    if (!sortCol) return filtered;
    return [...filtered].sort((a, b) => {
      const av = a.properties[sortCol] ?? "";
      const bv = b.properties[sortCol] ?? "";
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      return sortDir === "asc"
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [filtered, sortCol, sortDir]);

  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
    setPage(0);
  };

  return (
    <div className="attr-table-panel">
      {/* ── Table Header Toolbar ── */}
      <div className="attr-table-header">
        {/* Tab Group */}
        <div className="attr-tab-group">
          {(["joined", "gis", "excel"] as TableTab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`attr-tab-btn ${tab === t ? "active" : ""}`}
              onClick={() => {
                setTab(t);
                setPage(0);
              }}
            >
              {t === "joined" ? "Joined Data" : t === "gis" ? "GIS Features" : "Excel Table"}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="attr-search-box">
          <svg
            className="attr-search-icon"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className="attr-search-input"
            placeholder="Search rows or attributes…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          {search && (
            <button
              type="button"
              className="attr-search-clear"
              onClick={() => {
                setSearch("");
                setPage(0);
              }}
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Right Actions */}
        <div className="attr-actions">
          <span className="attr-count-pill">{sorted.length.toLocaleString()} rows</span>
          <button
            type="button"
            className="attr-export-btn"
            onClick={() => {
              const name = `${layer?.name ?? "dataset"}_${tab}_export.csv`;
              exportTableToCsv(cols, sorted, name);
            }}
            title="Export this table to CSV"
            disabled={sorted.length === 0}
          >
            <svg
              width="12"
              height="12"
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
            Export CSV
          </button>
          <button
            type="button"
            className="attr-close-button"
            onClick={onClose}
            title="Close attribute table"
          >
            <svg
              width="15"
              height="15"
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
      </div>

      {/* ── Table Content ── */}
      <div className="attr-table-wrap">
        {!layer ? (
          <div className="attr-empty">Select a layer to view its attribute table.</div>
        ) : cols.length === 0 ? (
          <div className="attr-empty">No columns available for this view.</div>
        ) : (
          <table className="attr-table">
            <thead>
              <tr>
                <th className="th-idx">#</th>
                {cols.map((c) => (
                  <th key={c} onClick={() => handleSort(c)}>
                    {c} <SortIcon dir={sortCol === c ? sortDir : null} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paged.map((f, i) => (
                <tr
                  key={f.id}
                  className={selectedFeatureId === f.id ? "selected-row" : ""}
                  onClick={() => layer && onFeatureSelect(layer.id, f.id)}
                >
                  <td className="td-idx">{page * PAGE_SIZE + i + 1}</td>
                  {cols.map((c) => (
                    <td key={c} title={String(f.properties[c] ?? "")}>
                      {String(f.properties[c] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div className="attr-pagination">
          <button disabled={page === 0} onClick={() => setPage(0)}>
            «
          </button>
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            ‹
          </button>
          <span>
            Page {page + 1} of {totalPages}
          </span>
          <button disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
            ›
          </button>
          <button disabled={page >= totalPages - 1} onClick={() => setPage(totalPages - 1)}>
            »
          </button>
        </div>
      )}
    </div>
  );
}
