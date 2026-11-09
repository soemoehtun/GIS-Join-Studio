// ============================================================
// CSV export with UTF-8 BOM for Excel & multilingual support
// ============================================================

import type { GisLayer, GisFeature } from "@/types";
import { saveAs } from "file-saver";

function escapeCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportLayerCsv(
  layer: GisLayer,
  features?: GisFeature[],
  customColumns?: string[],
  customFileName?: string
): void {
  const rows = features ?? layer.features;
  if (!rows.length) return;

  const cols = customColumns ?? layer.columns;
  const header = cols.map(escapeCell).join(",");
  const lines = rows.map((f) =>
    cols.map((c) => escapeCell(f.properties[c])).join(",")
  );
  const csv = [header, ...lines].join("\r\n");
  // \uFEFF BOM ensures Excel properly displays UTF-8 and Myanmar Unicode text
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  saveAs(blob, customFileName ?? `${layer.name}_export.csv`);
}

export function exportTableToCsv(
  columns: string[],
  rows: Array<Record<string, unknown> | GisFeature>,
  fileName = "export.csv"
): void {
  if (!rows.length || !columns.length) return;
  const header = columns.map(escapeCell).join(",");
  const lines = rows.map((r) => {
    const props = ("properties" in r && r.properties ? r.properties : r) as Record<string, unknown>;
    return columns.map((c) => escapeCell(props[c])).join(",");
  });
  const csv = [header, ...lines].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  saveAs(blob, fileName.endsWith(".csv") ? fileName : `${fileName}.csv`);
}
