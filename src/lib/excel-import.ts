// ============================================================
// Excel / CSV Import
// XLSX, XLS, CSV with worksheet selection, type detection,
// leading-zero preservation
// ============================================================

import * as XLSX from "xlsx";
import Papa from "papaparse";
import type { ExcelDataset, Row, Cell } from "@/types";

/** Preserve leading zeros: if a cell is a string that looks like a number
 *  with leading zeros, keep it as string. */
function coerce(raw: unknown): Cell {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "number") return raw;
  const s = String(raw);
  if (s === "") return null;
  // Leading zero string — keep as string
  if (/^0\d+$/.test(s)) return s;
  const n = Number(s);
  if (!isNaN(n) && s.trim() !== "") return n;
  return s;
}

function sheetToRows(sheet: XLSX.WorkSheet): { columns: string[]; rows: Row[] } {
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: false, // keep everything as string first so we can inspect leading zeros
  });
  if (raw.length === 0) return { columns: [], rows: [] };
  const columns = Object.keys(raw[0]);
  const rows: Row[] = raw.map((r) => {
    const row: Row = {};
    for (const col of columns) {
      row[col] = coerce(r[col]);
    }
    return row;
  });
  return { columns, rows };
}

export async function importExcelFile(file: File): Promise<ExcelDataset> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    return importCsv(file);
  }

  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: "array" });
  const sheetNames = workbook.SheetNames;
  const sheetName = sheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const { columns, rows } = sheetToRows(sheet);
  return {
    fileName: file.name,
    columns,
    rows,
    sheetName,
    sheetNames,
  };
}

export async function importExcelSheet(file: File, sheetName: string): Promise<ExcelDataset> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: "array" });
  const sheetNames = workbook.SheetNames;
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);
  const { columns, rows } = sheetToRows(sheet);
  return {
    fileName: file.name,
    columns,
    rows,
    sheetName,
    sheetNames,
  };
}

function importCsv(file: File): Promise<ExcelDataset> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false, // keep as strings first
      complete: (results) => {
        const rawData = results.data as Record<string, string>[];
        if (!rawData.length) {
          resolve({ fileName: file.name, columns: [], rows: [] });
          return;
        }
        const columns = Object.keys(rawData[0]);
        const rows: Row[] = rawData.map((r) => {
          const row: Row = {};
          for (const col of columns) row[col] = coerce(r[col]);
          return row;
        });
        resolve({ fileName: file.name, columns, rows });
      },
      error: reject,
    });
  });
}
