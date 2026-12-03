# Vehicle Availability Dashboard

A lightweight, client-side dashboard. Upload either of two Excel workbooks and the app identifies the format from its **worksheet names and column headers** (never the file name), validates it, and opens the matching dashboard. All processing happens in the browser; no data leaves your machine.

| Workbook | Detected by | Availability source |
|---|---|---|
| **Carrier Tracking** (Overview, North, South, East, West) | Region sheets + a `Carrier No.` header row | The ☑ / ☐ symbol per carrier per date (dates are read from the header cells) |
| **Vehicle Tracking** (VehicleStatus…, Sheet1, Distances) | A `VehicleStatus*` sheet + `Vehicle No.` and `Expected Arrival On Next Loading Point` headers | The `Expected Arrival On Next Loading Point` field; blanks are explained by the `Position` value |

## Stack
React 18 · TypeScript · Vite · Tailwind CSS 3 · Recharts · SheetJS (`xlsx` 0.20.3, installed from the SheetJS CDN as recommended by SheetJS).

## Run locally
Requires Node 18+ (Node 20 recommended).

```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck    # optional: strict TypeScript check
npm run build        # production build in ./dist
npm run preview      # serve ./dist locally
```

`npm install` needs internet access once (it downloads SheetJS from `cdn.sheetjs.com`). If that host is blocked, replace the `xlsx` line in `package.json` with `"xlsx": "0.18.5"` (npm registry version; the code uses only APIs present in both).

## Deploy to Netlify
`netlify.toml` is included (build `npm run build`, publish `dist`, Node 20).

* **Git:** push the folder to a repository → Netlify → *Add new site → Import from Git*. Settings are picked up automatically.
* **Manual:** run `npm run build`, then drag the `dist` folder onto https://app.netlify.com/drop.

## Check the numbers against your Excel file
```bash
npm run verify -- "path/to/workbook.xlsx"                 # carrier or vehicle workbook
npm run verify -- "path/to/vehicle.xlsx" 2026-12-02       # vehicle workbook with a reference date
```
This runs the exact same reader and parsers as the browser and prints the counts the dashboard will show, plus all data-quality notes.

## How availability is decided
**Carrier Tracking** – `☑` = Available, `☐` = Not available, anything else/blank = **Unknown** (never silently "unavailable"). GPS status and Position never influence availability. Each carrier is counted once per date; duplicate carrier numbers across sheets are reported, not double-counted. Region and cluster come from the sheet name and the `Cluster:` heading above each block. Rows without a carrier number (summary rows, placeholders) are ignored and reported.

**Vehicle Tracking** – compares `Expected Arrival On Next Loading Point` with a *reference date* (defaults to today on your device; editable in the dashboard), by calendar date only:
* date = reference date → **Due today** (reached or due)
* date earlier → **Past due** (reached or due), with days ago
* date later → **Upcoming**, with calendar days remaining and the date
* no usable date → listed under **Missing Expected Arrival**, with the actual `Position` value as the reason, or *"No expected arrival date – Position not provided."* if Position is empty.

A genuinely blank cell, a formula with no saved result, and a text value (e.g. "Location not available") are kept distinct. Formula cells use the result Excel saved in the file; nothing is recalculated or guessed.

## Project structure
```
src/
  App.tsx                  upload/replace flow, error display
  lib/
    xlsxAdapter.ts         SheetJS -> plain cell grid (dates as timezone-free ISO)
    detect.ts              workbook identification
    parseCarrier.ts        carrier workbook parser + Overview cross-check
    parseVehicle.ts        vehicle workbook parser
    arrival.ts             expected-arrival classification and missing-date reasons
    dates.ts, grid.ts, types.ts, theme.ts
  components/              Card/StatCard/Badge, DataTable, charts, notes panel
  dashboards/              CarrierDashboard.tsx, VehicleDashboard.tsx
scripts/verify.ts          command-line count check
```

## Notes
* Date text such as `01-12-2026` is read **day-first**.
* Values are shown as in the file, with leading/trailing spaces trimmed.
* Reads `.xlsx`, `.xlsm`, `.xls`; at most 20,000 rows × 120 columns per sheet are read.
* The uploaded file is only read, never modified.
