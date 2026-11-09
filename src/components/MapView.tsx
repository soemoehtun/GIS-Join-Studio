// ============================================================
// MapView — multi-layer GIS renderer using MapLibre GL JS
// ============================================================

import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GisLayer, MapLayer as MapLayerType, GisFeature } from "@/types";
import { BASEMAPS, DEFAULT_MAP_LAYER } from "@/types";
import { getFeatureColor, autoThematic } from "@/lib/symbology";

interface Props {
  layers: GisLayer[];
  selectedFeature: { layerId: string; featureId: string } | null;
  onFeatureClick: (layerId: string, featureId: string, props: Record<string, unknown>) => void;
  onMapClick: () => void;
  focusLayerId?: string | null;
  mapStyle?: MapLayerType;
  onMapStyleChange?: (s: MapLayerType) => void;
  sidebarOpen?: boolean;
  showLabels?: boolean;
  labelColumn?: string | null;
}

function getFeatureCenter(geom: GeoJSON.Geometry): [number, number] | null {
  if (geom.type === "Point") {
    return geom.coordinates as [number, number];
  }
  if (geom.type === "MultiPoint" && geom.coordinates.length > 0) {
    return geom.coordinates[0] as [number, number];
  }
  if (geom.type === "Polygon") {
    const ring = geom.coordinates[0];
    if (!ring || ring.length === 0) return null;
    let sumX = 0, sumY = 0;
    for (const pt of ring) {
      sumX += pt[0];
      sumY += pt[1];
    }
    return [sumX / ring.length, sumY / ring.length];
  }
  if (geom.type === "MultiPolygon") {
    let maxLen = 0;
    let bestRing: number[][] = [];
    for (const poly of geom.coordinates) {
      if (poly[0] && poly[0].length > maxLen) {
        maxLen = poly[0].length;
        bestRing = poly[0];
      }
    }
    if (bestRing.length === 0) return null;
    let sumX = 0, sumY = 0;
    for (const pt of bestRing) {
      sumX += pt[0];
      sumY += pt[1];
    }
    return [sumX / bestRing.length, sumY / bestRing.length];
  }
  if (geom.type === "LineString" && geom.coordinates.length > 0) {
    const mid = Math.floor(geom.coordinates.length / 2);
    return geom.coordinates[mid] as [number, number];
  }
  return null;
}

function getFeatureLabelText(f: GisFeature, layer: GisLayer, labelCol?: string | null): string {
  const props = f.properties || {};
  if (labelCol && props[labelCol] !== undefined && props[labelCol] !== null) {
    const s = String(props[labelCol]).trim();
    if (s) return s;
  }
  const candidateKeys = [
    "State_Region",
    "State_Region_MMR",
    "ST",
    "ST_RG",
    "ST_MMR",
    "site_name",
    "sitename",
    "site",
    "Site",
    "name",
    "Name",
    "NAME",
    "admin1",
    "ADM1_EN",
    "title",
    "Title",
    "label",
    "Label",
  ];
  for (const k of candidateKeys) {
    if (props[k] !== undefined && props[k] !== null) {
      const s = String(props[k]).trim();
      if (s) return s;
    }
  }
  if (layer.activeThematic && typeof props[layer.activeThematic] === "string") {
    const s = String(props[layer.activeThematic]).trim();
    if (s && isNaN(Number(s))) return s;
  }
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("__gjs_") || k.toLowerCase().includes("id") || k.toLowerCase().includes("pcode")) continue;
    if (typeof v === "string" && v.trim().length > 0 && isNaN(Number(v))) {
      return v.trim();
    }
  }
  return "";
}

const BASEMAP_SRC = "gjs-basemap";
const BASEMAP_LAYER_ID = "gjs-basemap-layer";

export default function MapView({
  layers,
  selectedFeature,
  onFeatureClick,
  onMapClick,
  focusLayerId,
  mapStyle: _mapStyle = DEFAULT_MAP_LAYER,
  onMapStyleChange: _onMapStyleChange,
  sidebarOpen,
  showLabels,
  labelColumn,
}: Props) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const labelMarkersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const basemap = BASEMAPS[0];

  // ── Init map ─────────────────────────────────────────────
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      attributionControl: false,
      style: {
        version: 8,
        glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
        sources: {
          [BASEMAP_SRC]: {
            type: "raster",
            tiles: [...basemap.tiles],
            tileSize: basemap.tileSize,
            attribution: basemap.attribution,
            maxzoom: basemap.maxZoom,
          },
        },
        layers: [{ id: BASEMAP_LAYER_ID, type: "raster", source: BASEMAP_SRC }],
      },
      center: [96.0, 19.5],
      zoom: 5.5,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "bottom-left"
    );

    map.on("load", () => {
      mapRef.current = map;
      map.resize();
      setMapReady(true);
    });

    return () => {
      labelMarkersRef.current.forEach((m) => m.remove());
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Resize handlers ──────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t = setTimeout(() => map.resize(), 250);
    return () => clearTimeout(t);
  }, [sidebarOpen, mapReady]);

  useEffect(() => {
    const handleResize = () => {
      mapRef.current?.resize();
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ── IDs helpers ──────────────────────────────────────────
  function srcId(layerId: string) { return `gjs-src-${layerId}`; }
  function fillLayerId(layerId: string) { return `gjs-fill-${layerId}`; }
  function lineLayerId(layerId: string) { return `gjs-line-${layerId}`; }
  function circleLayerId(layerId: string) { return `gjs-circle-${layerId}`; }

  // ── Build GeoJSON FeatureCollection for a layer ──────────
  function buildGeoJson(layer: GisLayer): GeoJSON.FeatureCollection {
    let thematic = layer.activeThematic
      ? layer.thematics.find((t) => t.column === layer.activeThematic) ?? null
      : null;

    if (!thematic && layer.thematics.length > 0) {
      thematic = layer.thematics[0];
    }
    if (!thematic && layer.columns.length > 0) {
      thematic = autoThematic(layer, layer.columns[0]);
    }

    return {
      type: "FeatureCollection",
      features: layer.features
        .filter((f) => f.geometry)
        .map((f) => ({
          type: "Feature",
          id: f.id,
          geometry: f.geometry!,
          properties: {
            ...f.properties,
            __gjs_id: f.id,
            __gjs_color: thematic ? getFeatureColor(f, thematic) : "#3b82f6",
            __gjs_selected: selectedFeature?.featureId === f.id && selectedFeature?.layerId === layer.id ? 1 : 0,
          },
        })),
    };
  }

  // ── Sync layers to map ───────────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current;

    // Collect IDs we want on the map
    const wantedSrcIds = new Set(layers.map((l) => srcId(l.id)));

    // Safely remove stale sources/layers
    const style = map.getStyle();
    const existingSources = style?.sources ? Object.keys(style.sources) : [];
    for (const id of existingSources) {
      if (id.startsWith("gjs-src-") && !wantedSrcIds.has(id)) {
        const layerId = id.replace("gjs-src-", "");
        for (const lid of [fillLayerId(layerId), lineLayerId(layerId), circleLayerId(layerId)]) {
          if (map.getLayer(lid)) map.removeLayer(lid);
        }
        if (map.getSource(id)) map.removeSource(id);
      }
    }

    // Add / update each layer
    for (const layer of layers) {
      const sid = srcId(layer.id);
      const geojson = buildGeoJson(layer);

      if (map.getSource(sid)) {
        (map.getSource(sid) as maplibregl.GeoJSONSource).setData(geojson);
      } else {
        map.addSource(sid, { type: "geojson", data: geojson });
      }

      const hasPolygon = layer.features.some(
        (f) => f.geometry && (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon")
      );
      const hasLine = layer.features.some(
        (f) => f.geometry && (f.geometry.type === "LineString" || f.geometry.type === "MultiLineString")
      );
      const hasPoint = layer.features.some(
        (f) => f.geometry && (f.geometry.type === "Point" || f.geometry.type === "MultiPoint")
      );

      let thematic = layer.activeThematic
        ? layer.thematics.find((t) => t.column === layer.activeThematic) ?? null
        : (layer.thematics.length > 0 ? layer.thematics[0] : null);

      if (!thematic && layer.columns.length > 0) {
        thematic = autoThematic(layer, layer.columns[0]);
      }
      const opacity = thematic?.fillOpacity ?? 0.7;
      const strokeColor = thematic?.strokeColor ?? "#ffffff";
      const strokeWidth = thematic?.strokeWidth ?? 1.5;
      const pointSize = thematic?.pointSize ?? 8;
      const isVisible = layer.visible;

      // ── Polygons (Fill + Boundary Outline) ────────────────
      if (hasPolygon) {
        const fillId = fillLayerId(layer.id);
        const lineId = lineLayerId(layer.id);

        if (!map.getLayer(fillId)) {
          try {
            map.addLayer({
              id: fillId,
              type: "fill",
              source: sid,
              filter: ["==", ["geometry-type"], "Polygon"],
              paint: {
                "fill-color": ["get", "__gjs_color"],
                "fill-opacity": [
                  "case",
                  ["==", ["get", "__gjs_selected"], 1],
                  1.0,
                  opacity,
                ],
              },
            });
          } catch { /* ignore */ }
        } else {
          try {
            map.setPaintProperty(fillId, "fill-color", ["get", "__gjs_color"]);
            map.setPaintProperty(fillId, "fill-opacity", [
              "case",
              ["==", ["get", "__gjs_selected"], 1],
              1.0,
              opacity,
            ]);
          } catch { /* ignore */ }
        }

        if (!map.getLayer(lineId)) {
          try {
            map.addLayer({
              id: lineId,
              type: "line",
              source: sid,
              paint: {
                "line-color": [
                  "case",
                  ["==", ["get", "__gjs_selected"], 1],
                  "#f59e0b",
                  strokeColor,
                ],
                "line-width": [
                  "case",
                  ["==", ["get", "__gjs_selected"], 1],
                  strokeWidth + 2,
                  strokeWidth,
                ],
              },
            });
          } catch { /* ignore */ }
        } else {
          try {
            map.setPaintProperty(lineId, "line-color", [
              "case",
              ["==", ["get", "__gjs_selected"], 1],
              "#f59e0b",
              strokeColor,
            ]);
            map.setPaintProperty(lineId, "line-width", [
              "case",
              ["==", ["get", "__gjs_selected"], 1],
              strokeWidth + 2,
              strokeWidth,
            ]);
          } catch { /* ignore */ }
        }

        if (map.getLayer(fillId)) {
          map.setLayoutProperty(fillId, "visibility", isVisible ? "visible" : "none");
        }
        if (map.getLayer(lineId)) {
          map.setLayoutProperty(lineId, "visibility", isVisible ? "visible" : "none");
        }
      }

      // ── LineStrings ──────────────────────────────────────
      if (hasLine && !hasPolygon) {
        const lineId = lineLayerId(layer.id);
        if (!map.getLayer(lineId)) {
          try {
            map.addLayer({
              id: lineId,
              type: "line",
              source: sid,
              paint: {
                "line-color": ["get", "__gjs_color"],
                "line-width": strokeWidth + 1,
              },
            });
          } catch { /* ignore */ }
        } else {
          try {
            map.setPaintProperty(lineId, "line-color", ["get", "__gjs_color"]);
            map.setPaintProperty(lineId, "line-width", strokeWidth + 1);
          } catch { /* ignore */ }
        }
        if (map.getLayer(lineId)) {
          map.setLayoutProperty(lineId, "visibility", isVisible ? "visible" : "none");
        }
      }

      // ── Points ───────────────────────────────────────────
      if (hasPoint) {
        const circId = circleLayerId(layer.id);
        if (!map.getLayer(circId)) {
          try {
            map.addLayer({
              id: circId,
              type: "circle",
              source: sid,
              filter: ["==", ["geometry-type"], "Point"],
              paint: {
                "circle-color": ["get", "__gjs_color"],
                "circle-radius": [
                  "case",
                  ["==", ["get", "__gjs_selected"], 1],
                  pointSize + 3,
                  pointSize / 2,
                ],
                "circle-stroke-color": [
                  "case",
                  ["==", ["get", "__gjs_selected"], 1],
                  "#f59e0b",
                  strokeColor,
                ],
                "circle-stroke-width": [
                  "case",
                  ["==", ["get", "__gjs_selected"], 1],
                  3,
                  strokeWidth,
                ],
                "circle-opacity": opacity,
              },
            });
          } catch { /* ignore */ }
        } else {
          try {
            map.setPaintProperty(circId, "circle-color", ["get", "__gjs_color"]);
            map.setPaintProperty(circId, "circle-radius", [
              "case",
              ["==", ["get", "__gjs_selected"], 1],
              pointSize + 3,
              pointSize / 2,
            ]);
            map.setPaintProperty(circId, "circle-stroke-color", [
              "case",
              ["==", ["get", "__gjs_selected"], 1],
              "#f59e0b",
              strokeColor,
            ]);
            map.setPaintProperty(circId, "circle-stroke-width", [
              "case",
              ["==", ["get", "__gjs_selected"], 1],
              3,
              strokeWidth,
            ]);
            map.setPaintProperty(circId, "circle-opacity", opacity);
          } catch { /* ignore */ }
        }
        if (map.getLayer(circId)) {
          map.setLayoutProperty(circId, "visibility", isVisible ? "visible" : "none");
        }
      }
    }
  }, [mapReady, layers, selectedFeature]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Click handlers ───────────────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current;

    const handleClick = (e: maplibregl.MapMouseEvent) => {
      const activeLayers = layers.filter((l) => l.visible);
      const queryLayers: string[] = [];

      for (const l of activeLayers) {
        for (const lid of [fillLayerId(l.id), circleLayerId(l.id), lineLayerId(l.id)]) {
          if (map.getLayer(lid)) queryLayers.push(lid);
        }
      }

      if (queryLayers.length === 0) return;

      const features = map.queryRenderedFeatures(e.point, { layers: queryLayers });
      if (features.length > 0) {
        const f = features[0];
        const fid = String(f.properties?.__gjs_id ?? "");
        const matchedLayer = activeLayers.find((l) =>
          f.layer.id.includes(l.id)
        );
        const layerId = matchedLayer?.id ?? layers[0]?.id;
        const props = (f.properties ?? {}) as Record<string, unknown>;

        onFeatureClick(layerId, fid, props);

        // Render popup
        if (popupRef.current) popupRef.current.remove();
        const html = Object.entries(props)
          .filter(([k]) => !k.startsWith("__gjs_"))
          .slice(0, 14)
          .map(([k, v]) => `<tr><td class="pk">${k}</td><td class="pv">${v ?? ""}</td></tr>`)
          .join("");

        popupRef.current = new maplibregl.Popup({ className: "gjs-popup", maxWidth: "300px" })
          .setLngLat(e.lngLat)
          .setHTML(
            `<div class="pop-inner"><div style="font-weight:750;font-size:11.5px;color:#0d3437;margin-bottom:6px;border-bottom:1px solid #eef3f1;padding-bottom:4px;">${matchedLayer?.name ?? "Feature"}</div><table class="pop-tbl">${html}</table></div>`
          )
          .addTo(map);
        return;
      }

      onMapClick();
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
    };

    const handleMouseMove = (e: maplibregl.MapMouseEvent) => {
      const activeLayers = layers.filter((l) => l.visible);
      const queryLayers = activeLayers
        .flatMap((l) => [fillLayerId(l.id), circleLayerId(l.id)])
        .filter((lid) => map.getLayer(lid));

      if (queryLayers.length > 0) {
        const features = map.queryRenderedFeatures(e.point, { layers: queryLayers });
        map.getCanvas().style.cursor = features.length > 0 ? "pointer" : "";
      }
    };

    map.on("click", handleClick);
    map.on("mousemove", handleMouseMove);

    return () => {
      map.off("click", handleClick);
      map.off("mousemove", handleMouseMove);
    };
  }, [mapReady, layers, onFeatureClick, onMapClick]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Zoom to focus layer ──────────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapRef.current || !focusLayerId) return;
    const layer = layers.find((l) => l.id === focusLayerId);
    if (!layer?.bbox) return;
    const [minLng, minLat, maxLng, maxLat] = layer.bbox;
    if (isFinite(minLng) && isFinite(minLat) && isFinite(maxLng) && isFinite(maxLat)) {
      mapRef.current.fitBounds(
        [[minLng, minLat], [maxLng, maxLat]],
        { padding: 60, maxZoom: 13, duration: 700 }
      );
    }
  }, [mapReady, focusLayerId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Sync site labels to map ──────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current;

    labelMarkersRef.current.forEach((m) => m.remove());
    labelMarkersRef.current = [];

    if (!showLabels) return;

    for (const layer of layers.filter((l) => l.visible)) {
      for (const f of layer.features) {
        if (!f.geometry) continue;
        const center = getFeatureCenter(f.geometry);
        if (!center || !isFinite(center[0]) || !isFinite(center[1])) continue;
        const text = getFeatureLabelText(f, layer, labelColumn);
        if (!text) continue;

        const el = document.createElement("div");
        el.className = "pg-label";
        el.textContent = text;
        el.style.pointerEvents = "none";
        el.style.userSelect = "none";

        const isPoint = f.geometry.type === "Point" || f.geometry.type === "MultiPoint";
        const marker = new maplibregl.Marker({
          element: el,
          anchor: isPoint ? "left" : "center",
          offset: isPoint ? [8, 0] : [0, 0],
        })
          .setLngLat(center)
          .addTo(map);

        labelMarkersRef.current.push(marker);
      }
    }
  }, [mapReady, showLabels, labelColumn, layers]);

  // ── Fly to selected feature ──────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapRef.current || !selectedFeature) return;
    const layer = layers.find((l) => l.id === selectedFeature.layerId);
    if (!layer) return;
    const feature = layer.features.find((f) => f.id === selectedFeature.featureId);
    if (!feature?.geometry) return;
    const center = getFeatureCenter(feature.geometry);
    if (center && isFinite(center[0]) && isFinite(center[1])) {
      mapRef.current.flyTo({
        center,
        zoom: Math.max(mapRef.current.getZoom(), 8),
        duration: 800,
      });

      // Render popup for selected feature
      if (popupRef.current) popupRef.current.remove();
      const props = (feature.properties ?? {}) as Record<string, unknown>;
      const mainLabel = String(props[layer.columns[0]] ?? feature.id);
      const html = Object.entries(props)
        .filter(([k]) => !k.startsWith("__gjs_"))
        .slice(0, 14)
        .map(([k, v]) => `<tr><td class="pk">${k}</td><td class="pv">${String(v ?? "—")}</td></tr>`)
        .join("");

      popupRef.current = new maplibregl.Popup({
        closeButton: true,
        closeOnClick: false,
        className: "gjs-popup",
        maxWidth: "320px",
      })
        .setLngLat(center)
        .setHTML(
          `<div class="pop-content">
            <div class="pop-title">${mainLabel}</div>
            <div class="pop-layer">${layer.name}</div>
            <table class="pop-tbl">${html}</table>
          </div>`
        )
        .addTo(mapRef.current);
    }
  }, [mapReady, selectedFeature]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden" }}>
      <div
        ref={mapContainerRef}
        id="map"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  );
}
