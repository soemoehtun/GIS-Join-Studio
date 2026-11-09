// ============================================================
// GIS-to-Excel Left Join + Diagnostics
// ============================================================

import type {
  GisFeature,
  GisLayer,
  ExcelDataset,
  JoinConfig,
  JoinResult,
  JoinDiagnostics,
  Row,
  Cell,
} from "@/types";

function strKey(v: Cell): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

export function performJoin(layer: GisLayer, excel: ExcelDataset, config: JoinConfig): JoinResult {
  const { gisKey, excelKey, duplicateStrategy } = config;

  // ── Build Excel lookup ────────────────────────────────
  const lookup = new Map<string, Row[]>();
  let emptyExcelKeys = 0;

  for (const row of excel.rows) {
    const k = strKey(row[excelKey]);
    if (!k) { emptyExcelKeys++; continue; }
    if (!lookup.has(k)) lookup.set(k, []);
    lookup.get(k)!.push(row);
  }

  // Find duplicate keys
  const duplicateExcelKeys: string[] = [];
  for (const [k, rows] of lookup) {
    if (rows.length > 1) duplicateExcelKeys.push(k);
  }

  // Extra columns from Excel (excluding the join key itself)
  const extraColumns = excel.columns.filter((c) => c !== excelKey);

  // ── Join ─────────────────────────────────────────────
  let matched = 0;
  let unmatched = 0;
  let emptyGisKeys = 0;

  const features: GisFeature[] = layer.features.map((f) => {
    const gisVal = strKey(f.properties[gisKey]);
    if (!gisVal) {
      emptyGisKeys++;
      return { ...f, properties: { ...f.properties } };
    }

    const rows = lookup.get(gisVal);
    if (!rows || rows.length === 0) {
      unmatched++;
      const extra: Row = {};
      for (const c of extraColumns) extra[c] = null;
      return { ...f, properties: { ...f.properties, ...extra } };
    }

    matched++;
    let mergeRow: Row;

    if (rows.length === 1 || duplicateStrategy === "first") {
      mergeRow = rows[0];
    } else if (duplicateStrategy === "last") {
      mergeRow = rows[rows.length - 1];
    } else {
      // aggregate: numeric columns → sum; others → first value
      mergeRow = { ...rows[0] };
      for (const col of extraColumns) {
        const vals = rows.map((r) => r[col]);
        const nums = vals.filter((v) => typeof v === "number") as number[];
        if (nums.length === vals.length) {
          mergeRow[col] = nums.reduce((a, b) => a + b, 0);
        } else {
          mergeRow[col] = vals[0];
        }
      }
    }

    const extra: Row = {};
    for (const c of extraColumns) extra[c] = mergeRow[c] ?? null;
    return { ...f, properties: { ...f.properties, ...extra } };
  });

  const diagnostics: JoinDiagnostics = {
    totalGis: layer.features.length,
    matched,
    unmatched,
    matchRate: layer.features.length ? matched / layer.features.length : 0,
    emptyGisKeys,
    emptyExcelKeys,
    duplicateExcelKeys,
  };

  return { features, diagnostics, extraColumns };
}

/** Merge join result back into a layer (non-mutating) */
export function applyJoin(layer: GisLayer, result: JoinResult, config: JoinConfig): GisLayer {
  const allColumns = Array.from(new Set([...layer.columns, ...result.extraColumns]));
  return {
    ...layer,
    features: result.features,
    columns: allColumns,
    joinConfig: config,
    joinResult: result,
  };
}
