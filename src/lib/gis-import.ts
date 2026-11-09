// ============================================================
// GIS Import — SHP/ZIP/GeoJSON/JSON/KML/KMZ
// Converts to WGS84 GeoJSON internally
// ============================================================

import JSZip from "jszip";
import * as shapefile from "shapefile";
import proj4 from "proj4";
import { kml as kmlToGeoJson } from "@tmcw/togeojson";
import type { GisFeature, GisLayer, GeomType } from "@/types";
import bbox from "@turf/bbox";
import { autoThematic } from "./symbology";

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// ─── CRS helpers ──────────────────────────────────────────

/** Extract EPSG/WKT from a .prj string */
function parsePrj(prj: string): string {
  if (!prj) return "EPSG:4326";
  prj = prj.trim();
  if (prj.startsWith("GEOGCS")) return prj; // return WKT; proj4 can parse it
  return prj;
}

function isWgs84(crs: string): boolean {
  if (!crs) return true;
  const s = crs.toUpperCase();
  if (s === "EPSG:4326" || s === "WGS84" || s === "WGS 84" || s === "CRS84") return true;
  if (s.includes('AUTHORITY["EPSG","4326"]') || s.includes('AUTHORITY["EPSG", "4326"]')) return true;
  if ((s.includes('"WGS 84"') || s.includes('"WGS_1984"')) && !s.includes("PROJCS[")) return true;
  return false;
}

function reprojectGeometry(geometry: GeoJSON.Geometry, crs: string): GeoJSON.Geometry {
  if (isWgs84(crs)) return geometry;
  try {
    const converter = proj4(crs, "WGS84");
    const fn = (c: number[]): [number, number] => {
      try {
        const res = converter.forward([c[0], c[1]]);
        return [res[0], res[1]];
      } catch {
        return [c[0], c[1]];
      }
    };
    return transformGeometry(geometry, fn);
  } catch {
    return geometry;
  }
}

function transformGeometry(geometry: GeoJSON.Geometry, fn: (c: number[]) => [number, number]): GeoJSON.Geometry {
  switch (geometry.type) {
    case "Point":
      return { ...geometry, coordinates: fn(geometry.coordinates) };
    case "MultiPoint":
    case "LineString":
      return { ...geometry, coordinates: (geometry.coordinates as number[][]).map(fn) };
    case "MultiLineString":
    case "Polygon":
      return { ...geometry, coordinates: (geometry.coordinates as number[][][]).map((ring) => ring.map(fn)) };
    case "MultiPolygon":
      return { ...geometry, coordinates: (geometry.coordinates as number[][][][]).map((p) => p.map((ring) => ring.map(fn))) };
    case "GeometryCollection":
      return { ...geometry, geometries: geometry.geometries.map((g) => transformGeometry(g, fn)) };
    default:
      return geometry;
  }
}

// ─── Feature conversion ───────────────────────────────────

function geojsonFeatureToGisFeature(f: GeoJSON.Feature, idx: number, crs = "EPSG:4326"): GisFeature {
  const props = f.properties ?? {};
  // sanitize props
  const properties: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) properties[k] = null;
    else properties[k] = v as string | number | boolean | null;
  }
  const geometry = f.geometry ? reprojectGeometry(f.geometry, crs) : null;
  return {
    id: String(props["__gis_id__"] ?? (props["FID"] ?? props["OBJECTID"] ?? idx)),
    geometry,
    properties,
  };
}

function detectGeomType(features: GisFeature[]): GeomType {
  for (const f of features) {
    if (f.geometry) return f.geometry.type as GeomType;
  }
  return "Unknown";
}

function getColumns(features: GisFeature[]): string[] {
  const cols = new Set<string>();
  for (const f of features.slice(0, 100)) {
    Object.keys(f.properties).forEach((k) => cols.add(k));
  }
  return Array.from(cols);
}

function computeBbox(features: GisFeature[]): [number, number, number, number] | undefined {
  try {
    const fc: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: features
        .filter((f) => f.geometry)
        .map((f) => ({ type: "Feature", geometry: f.geometry!, properties: {} })),
    };
    if (fc.features.length === 0) return undefined;
    const b = bbox(fc);
    return [b[0], b[1], b[2], b[3]];
  } catch {
    return undefined;
  }
}

// ─── Parsers ──────────────────────────────────────────────

async function parseGeoJson(text: string, fileName: string): Promise<GisLayer> {
  const json = JSON.parse(text) as GeoJSON.GeoJSON;
  let features: GeoJSON.Feature[] = [];
  if (json.type === "FeatureCollection") {
    features = (json as GeoJSON.FeatureCollection).features ?? [];
  } else if (json.type === "Feature") {
    features = [json as GeoJSON.Feature];
  }
  const gisFeatures = features.map((f, i) => geojsonFeatureToGisFeature(f, i));
  return buildLayer(gisFeatures, fileName, "EPSG:4326");
}

async function parseKml(text: string, fileName: string): Promise<GisLayer> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, "text/xml");
  const fc = kmlToGeoJson(doc);
  const features = (fc.features ?? []) as GeoJSON.Feature[];
  const gisFeatures = features.map((f, i) => geojsonFeatureToGisFeature(f, i));
  return buildLayer(gisFeatures, fileName, "EPSG:4326");
}

async function parseShapefileZip(buffer: ArrayBuffer, fileName: string): Promise<GisLayer> {
  const zip = await JSZip.loadAsync(buffer);
  
  // find .shp file (case-insensitive)
  const shpEntry = Object.values(zip.files).find((f) => /\.shp$/i.test(f.name) && !f.dir);
  const dbfEntry = Object.values(zip.files).find((f) => /\.dbf$/i.test(f.name) && !f.dir);
  const prjEntry = Object.values(zip.files).find((f) => /\.prj$/i.test(f.name) && !f.dir);

  if (!shpEntry) throw new Error("No .shp file found in the ZIP archive.");

  const shpBuf = await shpEntry.async("arraybuffer");
  const dbfBuf = dbfEntry ? await dbfEntry.async("arraybuffer") : undefined;
  const prjText = prjEntry ? await prjEntry.async("string") : "";
  const crs = parsePrj(prjText);

  const source = await shapefile.open(shpBuf, dbfBuf, { encoding: "utf-8" });
  const features: GisFeature[] = [];
  let idx = 0;
  while (true) {
    const result = await source.read();
    if (result.done) break;
    if (result.value.type === "Feature") {
      features.push(geojsonFeatureToGisFeature(result.value as GeoJSON.Feature, idx++, crs));
    }
  }
  return buildLayer(features, fileName, crs);
}

async function parseShpFile(shpBuffer: ArrayBuffer, fileName: string): Promise<GisLayer> {
  // SHP without ZIP — no DBF/PRJ available
  const source = await shapefile.open(shpBuffer, undefined, { encoding: "utf-8" });
  const features: GisFeature[] = [];
  let idx = 0;
  while (true) {
    const result = await source.read();
    if (result.done) break;
    if (result.value.type === "Feature") {
      features.push(geojsonFeatureToGisFeature(result.value as GeoJSON.Feature, idx++));
    }
  }
  return buildLayer(features, fileName, "EPSG:4326");
}

async function parseKmz(buffer: ArrayBuffer, fileName: string): Promise<GisLayer> {
  const zip = await JSZip.loadAsync(buffer);
  const kmlEntry = Object.values(zip.files).find((f) => /\.kml$/i.test(f.name));
  if (!kmlEntry) throw new Error("No .kml found inside KMZ.");
  const kmlText = await kmlEntry.async("string");
  return parseKml(kmlText, fileName);
}

function buildLayer(features: GisFeature[], fileName: string, crs: string): GisLayer {
  const name = fileName.replace(/\.(shp|zip|geojson|json|kml|kmz)$/i, "");
  const columns = getColumns(features);
  const defThem =
    columns.length > 0
      ? autoThematic({ features, columns } as GisLayer, columns[0])
      : null;

  return {
    id: uid(),
    name,
    fileName,
    crs,
    geomType: detectGeomType(features),
    features,
    columns,
    visible: true,
    thematics: defThem ? [defThem] : [],
    activeThematic: defThem ? defThem.column : null,
    bbox: computeBbox(features),
  };
}

// ─── Public entry point ───────────────────────────────────

export async function importGisFile(file: File): Promise<GisLayer> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".geojson") || name.endsWith(".json")) {
    const text = await file.text();
    return parseGeoJson(text, file.name);
  }

  if (name.endsWith(".kml")) {
    const text = await file.text();
    return parseKml(text, file.name);
  }

  if (name.endsWith(".kmz")) {
    const buf = await file.arrayBuffer();
    return parseKmz(buf, file.name);
  }

  if (name.endsWith(".zip")) {
    const buf = await file.arrayBuffer();
    return parseShapefileZip(buf, file.name);
  }

  if (name.endsWith(".shp")) {
    const buf = await file.arrayBuffer();
    return parseShpFile(buf, file.name);
  }

  throw new Error(`Unsupported file type: ${file.name}`);
}
