# Implementation Report

## 1. Workbook detection
The file name is never used. After reading all sheets into a plain cell grid, each format gets a score:
* **Carrier:** +1 per sheet named Overview/North/South/East/West, +3 if any sheet has a `Carrier No.` header in its first 40 rows.
* **Vehicle:** +1 for a sheet whose name starts with `VehicleStatus` (date suffix allowed), +1 each for `Sheet1` and `Distances`, +3 if a sheet has both `Vehicle No.` and `Expected Arrival On Next Loading Point` headers in its first 15 rows.

A format needs a score of at least 3 and must beat the other. Otherwise an "Unsupported workbook format" message lists the worksheets found and the two expected formats. After detection, a validation step lists any missing worksheet or required column; no dashboard is shown from an invalid file.

## 2. Availability rules
**Dashboard A (tick based).** `☑` Available, `☐` Not available, blank/other Unknown. Dates come from header cells (real dates or `dd-mm-yyyy` text), so nothing is hardcoded to 1–3 December. Region = sheet name; cluster = the `Cluster:` heading above each block. Header rows repeat per cluster and are re-read for each block. A carrier counted twice would be reported and skipped.

**Dashboard B (expected arrival).** Based on `Expected Arrival On Next Loading Point` versus a reference date (today by default, editable), date part only. Blank → Position is shown as the reason; Position blank → "No expected arrival date – Position not provided."; formula with no saved result and non-date text are separate, labelled cases. Positions are never merged.

## 3. Dashboard sections
A: overview cards · B: date-wise availability (chart, table, lists of available/not available carriers for the selected date) · C: regional comparison · D: cluster analysis (region and date filters) · E: searchable vehicle table. Vehicle dashboard: A overview · B expected-arrival chart with due-today / upcoming / past-due groups · C missing arrival grouped by Position · D Position analysis · E location, next loading point, consigner, route · F GPS · G searchable, filterable, sortable table. A "Data checks and notes" panel lists every assumption and anomaly found.

## 4. Data validation performed on your files
Both workbooks were read with an independent script and compared with the application's parsers field by field.

**Carrier Tracking workbook**
* 223 unique carriers found; 223/223 match the independent read (region, cluster, all three ticks, GPS, Position, location, consignor, destination, loading date, remarks): 0 mismatches. No duplicates.
* Available per date: 01 Dec **85**, 02 Dec **66**, 03 Dec **72** (not available 138 / 157 / 151; unknown 0).
* By region (available 01/02/03 Dec): North 40/20/32, South 16/21/16, East 11/8/6, West 18/17/18.
* All 45 cluster × date counts equal the workbook's own Overview sheet (read dynamically, not hardcoded).
* One placeholder row (South, Tuticorin cluster, S.No 1) has ☐ marks but **no carrier number**. It is not a vehicle and is excluded; the dashboard reports it. Tuticorin therefore shows no carriers.

**Vehicle Tracking workbook**
* 402 unique vehicles; 402/402 match the independent read: 0 mismatches. No duplicates.
* 341 expected-arrival values are dates (all Excel formula results with saved values, used as-is); 57 cells are genuinely blank; 4 contain text ("Location not available" ×3, "Destination not available" ×1); 0 formulas without a result.
* Reference 01 Dec 2026: 85 due today, 0 past due, 256 upcoming. Reference 02 Dec 2026: 66 due today, 85 past due, 190 upcoming. Both leave 61 without a usable date.
* The 61 grouped by Position: Without Driver 12, Running 9, Accident 7, Under Maintenance 6, Dedicated Running 16 Wheels 6, Driver Home 4, Dedicated Running 4, Waiting For Sale 3, Export Running 2, Load Pending 2, Halting 2, Unloading 1, Passing Work 1, No Driver Assigned 1, Load Allotted 1.
* GPS: ACTIVE 359, INACTIVE 38, NOT IN GPS 5.

**Behaviour tests** (real browser, components rendered with the real data): date selector, search, region/cluster/date/availability/GPS filters, clear filters, pagination, sorting, reference-date change, missing-reason text, missing-group count: 30 checks passed, no console errors. Negative cases verified: unrelated workbook → unsupported message; missing East sheet → named error; missing Position / Expected Arrival columns → named errors; formula with no result → shown separately and never replaced by a date; sheet order changed → same result.

## 5. Known limitations
* **Not built end-to-end where I worked.** That environment had no npm registry access, so `npm install`, `vite build`, Recharts rendering and SheetJS were not run there. The parsers, dashboards and interactions were tested as described, with Recharts and SheetJS replaced by stand-ins and the Excel files converted to the same cell grid the SheetJS adapter produces. TypeScript passed a strict check using stub typings for third-party packages. Please run `npm install && npm run build` and `npm run verify -- <your file>` once; the second command should print the numbers above.
* Charts were not visually checked (only their data and the surrounding layout were).
* Tailwind was checked visually with v4's compiler; the project pins v3.4, which uses the same classes.
* Dates written as text are read day-first. Plain numbers (not date formatted) in the arrival column are treated as non-date values.
* Only cached formula results are used; a file saved by a tool that does not store results will show those cells as "formula without result".
