// ============================================================
// GIS Join Studio — shared types
// ============================================================

export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;

// ─── Excel / CSV dataset ───────────────────────────────────
export interface ExcelDataset {
  fileName: string;
  columns: string[];
  rows: Row[];
  sheetName?: string;
  sheetNames?: string[];
}

// ─── GIS layer ────────────────────────────────────────────
export type GeomType = "Point" | "MultiPoint" | "LineString" | "MultiLineString" | "Polygon" | "MultiPolygon" | "GeometryCollection" | "Unknown";

export interface GisFeature {
  id: string; // internal unique id
  geometry: GeoJSON.Geometry | null;
  properties: Row;
}

export interface GisLayer {
  id: string; // uuid
  name: string;
  fileName: string;
  crs: string; // EPSG code or WKT
  geomType: GeomType;
  features: GisFeature[];
  columns: string[]; // attribute column names
  visible: boolean;
  // joined data
  joinConfig?: JoinConfig;
  joinResult?: JoinResult;
  // thematic maps (one per column)
  thematics: ThematicMap[];
  activeThematic: string | null; // column name or null = no thematic
  bbox?: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
}

// ─── Join ─────────────────────────────────────────────────
export type DuplicateStrategy = "first" | "last" | "aggregate";

export interface JoinConfig {
  gisKey: string;
  excelDatasetId: string; // references ExcelDataset by fileName
  excelKey: string;
  duplicateStrategy: DuplicateStrategy;
}

export interface JoinDiagnostics {
  totalGis: number;
  matched: number;
  unmatched: number;
  matchRate: number; // 0–1
  emptyGisKeys: number;
  emptyExcelKeys: number;
  duplicateExcelKeys: string[]; // keys that appear more than once
}

export interface JoinResult {
  features: GisFeature[]; // enriched features with merged properties
  diagnostics: JoinDiagnostics;
  extraColumns: string[]; // columns added from Excel
}

// ─── Symbology ────────────────────────────────────────────
export type SymbologyType = "single" | "graduated" | "categorized";
export type ClassMethod = "jenks" | "quantile" | "equal" | "manual";
export type ColorRamp = "blues" | "greens" | "reds" | "purples" | "oranges" | "spectral" | "rdylgn" | "viridis";

export interface ColorBreak {
  min: number;
  max: number;
  color: string;
  label: string;
}

export interface CategoryColor {
  value: string; // stringified cell value
  color: string;
  label: string;
}

export interface ThematicMap {
  column: string; // the data column this map is for
  type: SymbologyType;
  // single symbol
  singleColor: string;
  fillOpacity: number; // 0–1
  strokeColor: string;
  strokeWidth: number;
  pointSize: number;
  noDataColor: string;
  unmatchedColor: string;
  // graduated
  classMethod: ClassMethod;
  nClasses: number;
  colorRamp: ColorRamp;
  breaks: ColorBreak[];
  manualBreaks: ColorBreak[];
  // categorized
  categories: CategoryColor[];
}

export function defaultThematic(column: string): ThematicMap {
  return {
    column,
    type: "single",
    singleColor: "#3b82f6",
    fillOpacity: 0.7,
    strokeColor: "#ffffff",
    strokeWidth: 1,
    pointSize: 8,
    noDataColor: "#94a3b8",
    unmatchedColor: "#e2e8f0",
    classMethod: "jenks",
    nClasses: 5,
    colorRamp: "blues",
    breaks: [],
    manualBreaks: [],
    categories: [],
  };
}

// ─── Map basemap ──────────────────────────────────────────
export type MapLayer = "satellite";

export const DEFAULT_MAP_LAYER: MapLayer = "satellite";

export const BASEMAPS = [
  {
    id: "satellite",
    label: "Satellite",
    tiles: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    ],
    attribution: "Tiles &copy; Esri",
    tileSize: 256,
    maxZoom: 19,
  },
] as const;

// ─── Project ──────────────────────────────────────────────
export interface GisProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  layers: GisLayer[];
  excelDatasets: ExcelDataset[];
  mapLayer: MapLayer;
}

// ─── Color palette ────────────────────────────────────────
export const PALETTE = [
  "#2563eb", "#3b82f6", "#10b981", "#f59e0b", "#ef4444",
  "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#14b8a6",
  "#84cc16", "#a855f7", "#f43f5e", "#6366f1",
];

export const COLOR_RAMPS: Record<ColorRamp, string[]> = {
  blues:    ["#dbeafe", "#93c5fd", "#60a5fa", "#3b82f6", "#1d4ed8", "#1e40af", "#1e3a8a"],
  greens:   ["#dcfce7", "#86efac", "#4ade80", "#22c55e", "#16a34a", "#15803d", "#166534"],
  reds:     ["#fee2e2", "#fca5a5", "#f87171", "#ef4444", "#dc2626", "#b91c1c", "#7f1d1d"],
  purples:  ["#f3e8ff", "#d8b4fe", "#c084fc", "#a855f7", "#9333ea", "#7e22ce", "#581c87"],
  oranges:  ["#ffedd5", "#fdba74", "#fb923c", "#f97316", "#ea580c", "#c2410c", "#9a3412"],
  spectral: ["#9e0142", "#d53e4f", "#f46d43", "#fdae61", "#fee08b", "#e6f598", "#abdda4", "#66c2a5", "#3288bd", "#5e4fa2"],
  rdylgn:   ["#a50026", "#d73027", "#f46d43", "#fdae61", "#fee08b", "#d9ef8b", "#a6d96a", "#66bd63", "#1a9850", "#006837"],
  viridis:  ["#440154", "#482878", "#3e4989", "#31688e", "#26828e", "#1f9e89", "#35b779", "#6ece58", "#b5de2b", "#fde725"],
};
