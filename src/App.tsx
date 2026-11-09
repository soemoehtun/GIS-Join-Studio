import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GisLayer, ExcelDataset, GisProject } from "@/types";
import { DEFAULT_MAP_LAYER } from "@/types";
import MapView from "@/components/MapView";
import ImportPanel from "@/components/ImportPanel";
import JoinPanel from "@/components/JoinPanel";
import SymbologyPanel from "@/components/SymbologyPanel";
import ExportPanel from "@/components/ExportPanel";
import AttributeTable from "@/components/AttributeTable";
import Legend from "@/components/Legend";
import { exportLayersKmz } from "@/lib/export-kmz";
import { exportLayerCsv } from "@/lib/export-csv";

function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }

type SideTab = "source" | "join" | "style" | "export";

const SourceIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const JoinIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M9 3v18" />
    <path d="M15 3v18" />
  </svg>
);

const StyleIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="13.5" cy="6.5" r=".7" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r=".7" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r=".7" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r=".7" fill="currentColor" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
  </svg>
);

const ExportIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
);

const SIDE_TABS = [
  { id: "source" as const, label: "Source", icon: SourceIcon },
  { id: "join" as const, label: "Join", icon: JoinIcon },
  { id: "style" as const, label: "Style", icon: StyleIcon },
  { id: "export" as const, label: "Export", icon: ExportIcon },
];

const MenuIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);
const XIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

function newProject(): GisProject {
  return { id: uid(), name: "Untitled Project", createdAt: Date.now(), updatedAt: Date.now(), layers: [], excelDatasets: [], mapLayer: DEFAULT_MAP_LAYER };
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(typeof window === "undefined" ? true : window.innerWidth > 860);
  const [tab, setTab] = useState<SideTab>("source");
  const [project, setProject] = useState<GisProject>(newProject);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<{ layerId: string; featureId: string } | null>(null);
  const [focusLayerId, setFocusLayerId] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const [legendPos, setLegendPos] = useState<"bottom-left" | "bottom-right" | "top-left" | "top-right">("bottom-left");
  const [toast, setToast] = useState<string | null>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  /* ── Layer helpers ───────────────────────────────────── */
  const updateLayer = useCallback((updated: GisLayer) => {
    setProject((p) => ({ ...p, layers: p.layers.map((l) => l.id === updated.id ? updated : l) }));
  }, []);

  const selectedLayer = project.layers.find((l) => l.id === selectedLayerId) ?? project.layers[0] ?? null;

  /* ── Import ──────────────────────────────────────────── */
  const handleGisImported = useCallback((layer: GisLayer) => {
    setProject((p) => ({ ...p, layers: [...p.layers, layer] }));
    setSelectedLayerId(layer.id);
    setHasDrawn(false);
  }, []);

  const handleExcelImported = useCallback((ds: ExcelDataset) => {
    setProject((p) => {
      const others = p.excelDatasets.filter((d) => d.fileName !== ds.fileName);
      return { ...p, excelDatasets: [...others, ds] };
    });
  }, []);

  const handleExcelRemoved = useCallback((fileName: string) => {
    setProject((p) => ({ ...p, excelDatasets: p.excelDatasets.filter((d) => d.fileName !== fileName) }));
    flash(`Removed dataset "${fileName}"`);
  }, [flash]);

  /* ── Layer management ────────────────────────────────── */
  const handleToggleVisible = useCallback((id: string) => {
    setProject((p) => ({ ...p, layers: p.layers.map((l) => l.id === id ? { ...l, visible: !l.visible } : l) }));
  }, []);

  const handleDelete = useCallback((id: string) => {
    setProject((p) => ({ ...p, layers: p.layers.filter((l) => l.id !== id) }));
    setSelectedLayerId((sel) => sel === id ? null : sel);
    flash("Layer removed");
  }, [flash]);

  const handleRename = useCallback((id: string, name: string) => {
    setProject((p) => ({ ...p, layers: p.layers.map((l) => l.id === id ? { ...l, name } : l) }));
  }, []);

  const handleMoveUp = useCallback((id: string) => {
    setProject((p) => {
      const idx = p.layers.findIndex((l) => l.id === id);
      if (idx >= p.layers.length - 1) return p;
      const next = [...p.layers];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return { ...p, layers: next };
    });
  }, []);

  const handleMoveDown = useCallback((id: string) => {
    setProject((p) => {
      const idx = p.layers.findIndex((l) => l.id === id);
      if (idx <= 0) return p;
      const next = [...p.layers];
      [next[idx], next[idx - 1]] = [next[idx - 1], next[idx]];
      return { ...p, layers: next };
    });
  }, []);

  const handleZoomTo = useCallback((id: string) => {
    setFocusLayerId(id);
    setTimeout(() => setFocusLayerId(null), 1000);
  }, []);

  /* ── Map interaction ─────────────────────────────────── */
  const handleFeatureClick = useCallback((layerId: string, featureId: string, _props: Record<string, unknown>) => {
    setSelectedFeature({ layerId, featureId });
    setSelectedLayerId(layerId);
  }, []);

  const handleMapClick = useCallback(() => {
    setSelectedFeature(null);
  }, []);

  /* ── KMZ Export ──────────────────────────────────────── */
  const handleExportKmz = useCallback(async (columns?: string[]) => {
    const visible = project.layers.filter((l) => l.visible);
    if (!visible.length) { flash("No visible layers to export"); return; }
    await exportLayersKmz(visible, `${project.name}.kmz`, columns);
    flash("KMZ exported");
  }, [project.layers, project.name, flash]);

  /* ── Draw & CSV Export ────────────────────────────────── */
  const handleDraw = useCallback(() => {
    const visible = project.layers.filter((l) => l.visible);
    if (!visible.length) {
      flash("No visible GIS layers to draw.");
      return;
    }
    setHasDrawn(true);
    const target = selectedLayer ?? visible[0];
    setFocusLayerId(target.id);
    setTimeout(() => setFocusLayerId(null), 800);
  }, [project.layers, selectedLayer, flash]);

  const handleExportCsv = useCallback((columns?: string[]) => {
    const target = selectedLayer ?? project.layers.find((l) => l.visible);
    if (!target) {
      flash("No layer available to export");
      return;
    }
    exportLayerCsv(target, undefined, columns);
    flash(`Exported ${target.name}_export.csv`);
  }, [selectedLayer, project.layers, flash]);


  /* ── Keyboard shortcuts ──────────────────────────────── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === "b") { e.preventDefault(); setSidebarOpen((v) => !v); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ── Search & Filter state (matching reference repo) ─── */
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCol, setFilterCol] = useState("");
  const [filterVals, setFilterVals] = useState<string[]>([]);
  const [searchResults, setSearchResults] = useState<{ fid: string; layerId: string; label: string; value: string }[]>([]);
  const [showSearchDrop, setShowSearchDrop] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [labelColumn, setLabelColumn] = useState<string>("");
  const searchRef = useRef<HTMLDivElement>(null);

  const searchableColumns = useMemo(() => {
    const active = selectedLayer ?? project.layers.find((l) => l.visible) ?? project.layers[0] ?? null;
    return active ? active.columns : [];
  }, [selectedLayer, project.layers]);

  const uniqueFilterVals = useMemo(() => {
    if (!filterCol) return [];
    const active = selectedLayer ?? project.layers.find((l) => l.visible) ?? project.layers[0] ?? null;
    if (!active) return [];
    const set = new Set<string>();
    for (const f of active.features) {
      const v = String(f.properties[filterCol] ?? "").trim() || "(blank)";
      set.add(v);
    }
    return Array.from(set).slice(0, 300);
  }, [filterCol, selectedLayer, project.layers]);

  const displayLayers = useMemo(() => {
    if (!hasDrawn) return [];
    let layers = project.layers;

    // Filter ONLY via status-filter (Column + Value dropdowns)
    if (filterCol && filterVals.length > 0) {
      const wanted = new Set(filterVals);
      layers = layers.map((layer) => {
        if (!layer.visible) return layer;
        const kept = layer.features.filter((f) => {
          const v = String(f.properties[filterCol] ?? "").trim() || "(blank)";
          return wanted.has(v);
        });
        return { ...layer, features: kept };
      });
    }

    return layers;
  }, [hasDrawn, project.layers, filterCol, filterVals]);

  const totalPoints = useMemo(() => {
    if (!hasDrawn) return 0;
    return project.layers.reduce((sum, l) => sum + (l.visible ? l.features.length : 0), 0);
  }, [project.layers, hasDrawn]);

  const currentPoints = useMemo(() => {
    if (!hasDrawn) return 0;
    return displayLayers.reduce((sum, l) => sum + (l.visible ? l.features.length : 0), 0);
  }, [displayLayers, hasDrawn]);

  useEffect(() => {
    if (!searchTerm.trim()) { setSearchResults([]); return; }
    const q = searchTerm.toLowerCase();
    const results: typeof searchResults = [];
    for (const layer of project.layers) {
      if (!layer.visible) continue;
      for (const f of layer.features) {
        let matches = false;
        let matchVal = "";
        if (filterCol) {
          const val = String(f.properties[filterCol] ?? "");
          matches = val.toLowerCase().includes(q);
          matchVal = val;
        } else {
          const label = String(f.properties[layer.columns[0]] ?? f.id);
          matches = label.toLowerCase().includes(q) ||
            Object.values(f.properties).some((v) => String(v ?? "").toLowerCase().includes(q));
          matchVal = label;
        }
        if (matches) {
          const mainLabel = String(f.properties[layer.columns[0]] ?? f.id);
          results.push({
            fid: f.id,
            layerId: layer.id,
            label: `${mainLabel} (${layer.name})`,
            value: matchVal || mainLabel,
          });
          if (results.length >= 50) break;
        }
      }
      if (results.length >= 50) break;
    }
    setSearchResults(results);
    setShowSearchDrop(results.length > 0);
  }, [searchTerm, filterCol, project.layers]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowSearchDrop(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSearchSelect = (item: { fid: string; layerId: string; label: string; value: string }) => {
    setSelectedFeature({ layerId: item.layerId, featureId: item.fid });
    setSelectedLayerId(item.layerId);
    setFocusLayerId(item.layerId);
    setTimeout(() => setFocusLayerId(null), 800);
    setSearchTerm(item.value);
    setShowSearchDrop(false);
  };

  /* ── View ─────────────────────────────────────────────── */
  return (
    <div className="app-shell">
      {/* ═══════════════════ HEADER ═══════════════════ */}
      <header className="app-header">
        <div className="brand">
          <button className="mobile-menu" onClick={() => setSidebarOpen((v) => !v)} title="Toggle panel">
            <MenuIcon />
          </button>
          <div className="brand-name">GIS Join Studio</div>
        </div>
      </header>

      <div className="workspace">
        {sidebarOpen && <button className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close" />}

        {/* ═══════════════════ SIDEBAR ═══════════════════ */}
        <aside className={`sidebar ${sidebarOpen ? "is-open" : "collapsed"}`}>
          <div className="sidebar-mobile-head">
            GIS Join Studio
            <button onClick={() => setSidebarOpen(false)}><XIcon /></button>
          </div>

          <nav className="tabs">
            {SIDE_TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  className={tab === t.id ? "active" : ""}
                  onClick={() => setTab(t.id)}
                >
                  <Icon />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="sidebar-scroll">
            {/* TAB 1: SOURCE */}
            <div style={{ display: tab === "source" ? "block" : "none" }}>
              <ImportPanel
                layers={project.layers}
                selectedLayerId={selectedLayer?.id ?? null}
                onSelectLayer={(id) => setSelectedLayerId(id)}
                onToggleVisible={handleToggleVisible}
                onDeleteLayer={handleDelete}
                onRenameLayer={handleRename}
                onMoveUpLayer={handleMoveUp}
                onMoveDownLayer={handleMoveDown}
                onZoomToLayer={handleZoomTo}
                excelDatasets={project.excelDatasets}
                onGisImported={handleGisImported}
                onExcelImported={handleExcelImported}
                onExcelRemoved={handleExcelRemoved}
                onFlash={flash}
              />
            </div>

            {/* TAB 2: JOIN */}
            <div style={{ display: tab === "join" ? "block" : "none" }}>
              <JoinPanel
                layer={selectedLayer}
                layers={project.layers}
                onSelectLayer={(id) => setSelectedLayerId(id)}
                excelDatasets={project.excelDatasets}
                onJoinDone={updateLayer}
                onFlash={flash}
                onToggleTable={() => setShowTable((v) => !v)}
                showTable={showTable}
              />
            </div>

            {/* TAB 3: STYLE */}
            <div style={{ display: tab === "style" ? "block" : "none" }}>
              <SymbologyPanel
                layer={selectedLayer}
                layers={project.layers}
                onSelectLayer={(id) => setSelectedLayerId(id)}
                onUpdate={updateLayer}
                showLabels={showLabels}
                onToggleLabels={setShowLabels}
                labelColumn={labelColumn}
                onSelectLabelColumn={setLabelColumn}
              />
            </div>

            {/* TAB 4: EXPORT */}
            <div style={{ display: tab === "export" ? "block" : "none" }}>
              <ExportPanel
                layers={project.layers}
                selectedLayer={selectedLayer}
                onDraw={handleDraw}
                onExportKmz={handleExportKmz}
                onExportCsv={handleExportCsv}
              />
            </div>
          </div>
        </aside>

        {/* ═══════════════════ MAP AREA ═══════════════════ */}
        <div className="map-workspace" style={{ flex: 1, minHeight: 0, position: "relative", display: "flex", flexDirection: "column" }}>
          
          {/* Map Toolbar */}
          <div className="map-toolbar">
            <div className="map-search" ref={searchRef} style={{ position: "relative" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                placeholder={filterCol ? `Search in ${filterCol}…` : "Search site name or any field…"}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => {
                  if (searchResults.length > 0) {
                    setShowSearchDrop(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchResults.length > 0) {
                    handleSearchSelect(searchResults[0]);
                  }
                }}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedFeature(null);
                    setShowSearchDrop(false);
                  }}
                  title="Clear search"
                  style={{ background: "none", border: "none", cursor: "pointer", padding: "0 6px", display: "grid", placeItems: "center", color: "#78908c" }}
                >
                  <XIcon />
                </button>
              )}

              {showSearchDrop && (
                <div className="search-dropdown" style={{ top: "100%", width: "100%", minWidth: 260, maxHeight: 240, overflowY: "auto" }}>
                  {searchResults.length > 0 ? (
                    searchResults.map((r) => (
                      <div
                        key={`${r.layerId}-${r.fid}`}
                        className="search-result-row"
                        onClick={() => handleSearchSelect(r)}
                      >
                        {r.label}
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: "8px 12px", fontSize: 11, color: "#94a3b8" }}>No matching results</div>
                  )}
                </div>
              )}
            </div>

            <div className="toolbar-divider"></div>

            <div className="status-filter">
              <select
                value={filterCol}
                onChange={(e) => {
                  setFilterCol(e.target.value);
                  setFilterVals([]);
                }}
              >
                <option value="">All columns</option>
                {searchableColumns.map((col: string) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>

              {filterCol && (
                <select
                  value={filterVals.length === 1 ? filterVals[0] : ""}
                  onChange={(e) =>
                    setFilterVals(e.target.value ? [e.target.value] : [])
                  }
                >
                  <option value="">Any value</option>
                  {uniqueFilterVals.map((val) => (
                    <option key={val} value={val}>
                      {val}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="toolbar-count">
              <strong>{currentPoints}</strong> / {totalPoints} points
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 0, position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
            <MapView
              layers={displayLayers}
              selectedFeature={hasDrawn ? selectedFeature : null}
              onFeatureClick={handleFeatureClick}
              onMapClick={handleMapClick}
              focusLayerId={hasDrawn ? focusLayerId : null}
              sidebarOpen={sidebarOpen}
              showLabels={showLabels}
              labelColumn={labelColumn}
            />
            {hasDrawn && (
              <Legend
                layers={project.layers}
                position={legendPos}
                onPositionChange={setLegendPos}
              />
            )}
          </div>

          {/* ═══════════════════ ATTRIBUTE TABLE ═══════════════════ */}
          {showTable && (
            <AttributeTable
              layer={selectedLayer}
              excelDatasets={project.excelDatasets}
              selectedFeatureId={selectedFeature?.featureId ?? null}
              onFeatureSelect={(lid, fid) => {
                setSelectedFeature({ layerId: lid, featureId: fid });
                setSelectedLayerId(lid);
              }}
              onClose={() => setShowTable(false)}
            />
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
