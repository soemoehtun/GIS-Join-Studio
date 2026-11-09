# GIS Join Studio

A high-performance, 100% client-side GIS analysis and thematic mapping platform. Import multi-format GIS datasets (Shapefile ZIP, SHP, GeoJSON, KML, KMZ), join with Excel/CSV spreadsheets using flexible Left Join keys, apply advanced thematic symbology (Natural Breaks Jenks, Quantile, Categorized), inspect attribute tables, and export to Google Earth KMZ or CSV.

---

## 19 Core Functional Skills

1. **GIS Multi-Format Import**: Import SHP, ZIP (Shapefile archives with DBF and PRJ), GeoJSON, JSON, KML, and KMZ files with automatic CRS detection (WKT/EPSG) and on-the-fly reprojection to WGS84.
2. **Multi-Layer Management**: Add multiple GIS layers, toggle visibility, reorder render priority, rename, delete, and zoom directly to any layer's bounding box.
3. **Excel & CSV Processing**: Import XLSX, XLS, and CSV files with multi-worksheet selection, automatic data type detection, and strict leading-zero preservation.
4. **GIS-to-Excel Left Join**: Join GIS spatial feature attributes with tabular Excel/CSV datasets using configurable join keys while retaining 100% of GIS features.
5. **Join Diagnostics**: Real-time diagnostic metrics including matched records, unmatched records, percentage match rate, empty keys, and duplicate key warnings.
6. **Duplicate Key Handling**: Robust strategies for duplicate keys in tabular data: **Keep First**, **Keep Last**, and **Numeric Aggregation** (summing numerical metrics).
7. **Multi-Column Thematic Mapping**: Create independent visualization layers across multiple numeric and categorical attributes.
8. **Graduated Symbology**: Numeric data classification using **Natural Breaks (Jenks)**, **Quantile**, **Equal Interval**, and **Manual Ranges** with multi-stop color ramps (Blues, Greens, Reds, Purples, Oranges, Spectral, RdYlGn, Viridis).
9. **Categorized Symbology**: Automatically identify unique values for categorical attributes and assign high-contrast qualitative color palettes.
10. **Custom Map Styling**: Fully configurable fill colors, stroke colors, border widths, opacity, point sizes, **No Data** fallback colors, and **Unmatched feature** styles.
11. **Interactive Map Visualization**: GPU-accelerated WebGL mapping powered by MapLibre GL JS with high-resolution World Satellite Imagery basemap, feature selection, and highlighting.
12. **Feature Search & Information Popup**: Global real-time search across features by ID, name, or attribute values with smooth camera fly-to and detailed multi-column attribute balloons.
13. **Dynamic Map Legend**: Interactive thematic map legend displaying active graduated breaks and categorical swatches with adjustable on-screen positioning (BL, BR, TL, TR).
14. **Attribute Table Management**: Comprehensive data table viewer with dedicated tabs for **Joined Data**, **GIS Features**, and **Excel Table**, complete with sorting, fuzzy search, and pagination.
15. **Map-to-Table Synchronization**: Bi-directional interaction: clicking rows in the attribute table highlights features on the map, and clicking features on the map highlights table records.
16. **CSV Data Export**: One-click export of filtered and joined attribute tables to standard CSV format.
17. **Google Earth KMZ Export**: Export active thematic visualization layers or complete joined datasets as self-contained `.kmz` files with styling, polygon rings, and attribute balloons for Google Earth Pro and Web.
18. **Local Project Management**: Save, reopen, rename, and manage projects in browser storage via IndexedDB (Dexie), plus portable `.gisjoin` file export and import.
19. **100% Client-Side Processing**: Operates entirely in the browser without server dependencies, external APIs, authentication, or cloud database requirements. Your spatial and sensitive organizational data never leaves your device.

---

## Sample Data Included

Check the `Sample Data File/` folder for sample files:
- `mmr_polbnda2_adm1_250k_mimu_1.zip`: Myanmar States & Regions (ADM1) polygon shapefile archive with UTF-8 Burmese script and English attributes (`ST_PCODE`, `ST`, `ST_MMR`).
- `Myanmar_ADM1_Population.csv`: Myanmar State/Region population data ready to join on key `ST_PCODE`.

---

## Technical Stack

- **UI Framework**: React 19, TypeScript 5, Tailwind CSS 4, Vite 7
- **Mapping Engine**: MapLibre GL JS `v5.6.0` (WebGL vector tiles, raster tiles, polygon fill/outline, symbol layers)
- **Shapefile Parsing**: `shapefile` `v0.6.6` with UTF-8 encoding support
- **CRS Reprojection**: `proj4` `v2.22.0`
- **Spreadsheet Processing**: SheetJS `xlsx` `v0.18.5`, PapaParse `v5.4.1`
- **KML / KMZ Engine**: `@tmcw/togeojson` `v6.0.0`, JSZip `v3.10.1`, FileSaver.js `v2.0.5`
- **Spatial Geometry & Bounding Box**: `@turf/bbox`, `@turf/centroid`, `@turf/helpers`
- **Client Database**: Dexie `v4.4.7` (IndexedDB)
- **Single-File Bundling**: `vite-plugin-singlefile` (compiles the entire app into a single standalone `dist/index.html`)

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server
npm run dev

# 3. Build standalone single-file HTML
npm run build
```

The production output is generated as a standalone file at `dist/index.html`. You can open this file directly in any modern web browser or distribute it completely offline.

---

## License

MIT License.
