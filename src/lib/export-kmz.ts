// ============================================================
// KMZ Export — exports thematic-mapped GIS layers
// ============================================================

import JSZip from "jszip";
import { saveAs } from "file-saver";
import type { GisLayer, GisFeature, ThematicMap } from "@/types";
import { getFeatureColor } from "./symbology";

function colorToKml(hex: string, opacity = 0.8): string {
  // KML color is AABBGGRR
  const a = Math.round(opacity * 255).toString(16).padStart(2, "0");
  const r = hex.slice(1, 3);
  const g = hex.slice(3, 5);
  const b = hex.slice(5, 7);
  return `${a}${b}${g}${r}`.toUpperCase();
}

function coordsToKml(geometry: GeoJSON.Geometry): string {
  function pairToKml(c: number[]): string { return `${c[0]},${c[1]},0`; }

  switch (geometry.type) {
    case "Point":
      return `<Point><coordinates>${pairToKml(geometry.coordinates)}</coordinates></Point>`;
    case "MultiPoint":
      return geometry.coordinates.map((c) => `<Point><coordinates>${pairToKml(c)}</coordinates></Point>`).join("");
    case "LineString":
      return `<LineString><coordinates>${(geometry.coordinates as number[][]).map(pairToKml).join(" ")}</coordinates></LineString>`;
    case "MultiLineString":
      return geometry.coordinates.map((line) => `<LineString><coordinates>${(line as number[][]).map(pairToKml).join(" ")}</coordinates></LineString>`).join("");
    case "Polygon":
      return `<Polygon>${geometry.coordinates.map((ring, i) =>
        `<${i === 0 ? "outerBoundaryIs" : "innerBoundaryIs"}><LinearRing><coordinates>${(ring as number[][]).map(pairToKml).join(" ")}</coordinates></LinearRing></${i === 0 ? "outerBoundaryIs" : "innerBoundaryIs"}>`
      ).join("")}</Polygon>`;
    case "MultiPolygon":
      return `<MultiGeometry>${geometry.coordinates.map((poly) =>
        `<Polygon>${(poly as number[][][]).map((ring, i) =>
          `<${i === 0 ? "outerBoundaryIs" : "innerBoundaryIs"}><LinearRing><coordinates>${ring.map(pairToKml).join(" ")}</coordinates></LinearRing></${i === 0 ? "outerBoundaryIs" : "innerBoundaryIs"}>`
        ).join("")}</Polygon>`
      ).join("")}</MultiGeometry>`;
    default:
      return "";
  }
}

function featureToPlacemark(
  f: GisFeature,
  thematic: ThematicMap | null,
  _layerName: string,
  exportColumns?: string[]
): string {
  if (!f.geometry) return "";
  const color = thematic ? getFeatureColor(f, thematic) : "#3b82f6";
  const kmlColor = colorToKml(color);
  const name = String(f.properties[Object.keys(f.properties)[0]] ?? f.id);
  const entries =
    exportColumns && exportColumns.length > 0
      ? exportColumns.map((col) => [col, f.properties[col]])
      : Object.entries(f.properties);

  const desc = entries
    .map(([k, v]) => `<tr><td><b>${k}</b></td><td>${v ?? ""}</td></tr>`)
    .join("");

  const styleId = `style_${f.id}`;
  return `
  <Style id="${styleId}">
    <IconStyle><color>${kmlColor}</color><scale>0.8</scale><Icon><href>http://maps.google.com/mapfiles/kml/circle.png</href></Icon></IconStyle>
    <LineStyle><color>${kmlColor}</color><width>2</width></LineStyle>
    <PolyStyle><color>${colorToKml(color, 0.6)}</color></PolyStyle>
  </Style>
  <Placemark>
    <name>${name}</name>
    <description><![CDATA[<table>${desc}</table>]]></description>
    <styleUrl>#${styleId}</styleUrl>
    ${coordsToKml(f.geometry)}
  </Placemark>`;
}

export async function exportLayersKmz(
  layers: GisLayer[],
  fileName = "export.kmz",
  exportColumns?: string[]
): Promise<void> {
  const kmlParts: string[] = [];

  for (const layer of layers) {
    if (!layer.visible) continue;
    const thematic = layer.activeThematic
      ? layer.thematics.find((t) => t.column === layer.activeThematic) ?? null
      : null;
    const placemarks = layer.features
      .filter((f) => f.geometry)
      .map((f) => featureToPlacemark(f, thematic, layer.name, exportColumns))
      .join("\n");

    kmlParts.push(`
  <Folder>
    <name>${layer.name}</name>
    ${placemarks}
  </Folder>`);
  }

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>GIS Join Studio Export</name>
  ${kmlParts.join("\n")}
</Document>
</kml>`;

  const zip = new JSZip();
  zip.file("doc.kml", kml);
  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, fileName);
}
