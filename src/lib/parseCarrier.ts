import { formatDate } from './dates';
import { REGION_SHEETS, normSheet, sheetHasHeader } from './detect';
import { cellText, headerDate, normKey, normLabel } from './grid';
import type { Availability, CarrierData, CarrierRecord, GridCell, ISODate, Note, ParseResult, Row, SheetGrid, WorkbookGrid } from './types';

const COLS = {
  carrier: ['carrier no', 'carrier number'],
  loading: ['loading date'],
  consignor: ['consignor name', 'consignor'],
  destination: ['destination'],
  current: ['current location'],
  position: ['position'],
  gps: ['gps status'],
  remarks: ['remarks'],
} as const;
type ColKey = keyof typeof COLS;
const REQUIRED: { key: ColKey; label: string }[] = [
  { key: 'carrier', label: 'Carrier No.' },
  { key: 'loading', label: 'Loading Date' },
  { key: 'consignor', label: 'Consignor Name' },
  { key: 'destination', label: 'Destination' },
  { key: 'current', label: 'Current Location' },
  { key: 'position', label: 'Position' },
  { key: 'gps', label: 'Gps Status' },
];

interface Header {
  map: Partial<Record<ColKey, number>>;
  dateCols: { col: number; iso: ISODate }[];
}

function buildHeader(row: Row): Header | null {
  const map: Partial<Record<ColKey, number>> = {};
  const dateCols: Header['dateCols'] = [];
  row.forEach((c, idx) => {
    const label = normLabel(cellText(c));
    (Object.keys(COLS) as ColKey[]).forEach((k) => {
      if (map[k] === undefined && (COLS[k] as readonly string[]).includes(label)) map[k] = idx;
    });
    const d = headerDate(c);
    if (d) dateCols.push({ col: idx, iso: d });
  });
  return map.carrier === undefined ? null : { map, dateCols };
}

function tick(c: GridCell | null | undefined): { a: Availability; raw: string } {
  const raw = cellText(c).replace(/\uFE0F/g, '').trim();
  if (raw === '\u2611') return { a: 'available', raw };
  if (raw === '\u2610') return { a: 'unavailable', raw };
  return { a: 'unknown', raw };
}

const get = (row: Row, idx: number | undefined) => (idx === undefined ? '' : cellText(row[idx]));

export function parseCarrierWorkbook(wb: WorkbookGrid): ParseResult<CarrierData> {
  const errors: string[] = [];
  const notes: Note[] = [];

  // Region sheets: the four expected ones, plus any other sheet (not Overview) that holds a Carrier No. header.
  const regionSheets: SheetGrid[] = wb.sheets.filter((s) => {
    const n = normSheet(s.name);
    if (n === 'overview') return false;
    return REGION_SHEETS.includes(n) || sheetHasHeader(s, 'Carrier No.', 40);
  });
  for (const r of REGION_SHEETS) {
    if (!regionSheets.some((s) => normSheet(s.name) === r)) errors.push(`Worksheet "${r[0].toUpperCase() + r.slice(1)}" is missing.`);
  }
  if (!wb.sheets.some((s) => normSheet(s.name) === 'overview')) {
    notes.push({ level: 'warning', message: 'Worksheet "Overview" was not found; counts could not be cross-checked against it.' });
  }

  const raw: { rec: CarrierRecord; avail: Map<ISODate, Availability> }[] = [];
  const dateSet = new Set<ISODate>();
  const seen = new Map<string, string>();
  const duplicates: string[] = [];
  const placeholders: string[] = [];
  const unknownSymbols = new Map<string, number>();
  const orphan: string[] = [];

  for (const sheet of regionSheets) {
    let cluster: string | null = null;
    let header: Header | null = null;
    let headerSeen = false;
    const missingReported = new Set<string>();
    sheet.rows.forEach((row, ri) => {
      const first = cellText(row[0]);
      const m = /^cluster\s*[:\-]\s*(.+)$/i.exec(first);
      if (m) {
        cluster = m[1].trim();
        header = null;
        return;
      }
      const h = buildHeader(row);
      if (h) {
        header = h;
        headerSeen = true;
        for (const req of REQUIRED) {
          if (h.map[req.key] === undefined && !missingReported.has(req.label)) {
            missingReported.add(req.label);
            errors.push(`Worksheet "${sheet.name}": required column "${req.label}" not found.`);
          }
        }
        if (h.dateCols.length === 0 && !missingReported.has('dates')) {
          missingReported.add('dates');
          errors.push(`Worksheet "${sheet.name}": no date columns found in the header row.`);
        }
        h.dateCols.forEach((d) => dateSet.add(d.iso));
        return;
      }
      if (!header) return;
      const hd: Header = header;
      const carrier = get(row, hd.map.carrier);
      if (!carrier) {
        // Summary / blank / placeholder rows are not vehicles.
        const hasTick = hd.dateCols.some((d) => cellText(row[d.col]) !== '');
        if (hasTick) placeholders.push(`${sheet.name} row ${ri + 1} (cluster ${cluster ?? '?'})`);
        return;
      }
      if (!cluster) orphan.push(`${sheet.name} row ${ri + 1}`);
      const key = normKey(carrier);
      if (seen.has(key)) {
        duplicates.push(`${carrier} (${sheet.name} row ${ri + 1}; first seen ${seen.get(key)})`);
        return;
      }
      seen.set(key, `${sheet.name} row ${ri + 1}`);
      const avail = new Map<ISODate, Availability>();
      for (const d of hd.dateCols) {
        const t = tick(row[d.col]);
        avail.set(d.iso, t.a);
        if (t.a === 'unknown' && t.raw !== '') unknownSymbols.set(t.raw, (unknownSymbols.get(t.raw) ?? 0) + 1);
      }
      raw.push({
        avail,
        rec: {
          carrierNo: carrier,
          region: sheet.name.trim(),
          cluster: cluster ?? '(No cluster)',
          loadingDate: get(row, hd.map.loading),
          consignor: get(row, hd.map.consignor),
          destination: get(row, hd.map.destination),
          currentLocation: get(row, hd.map.current),
          position: get(row, hd.map.position),
          availability: {},
          gps: get(row, hd.map.gps),
          remarks: get(row, hd.map.remarks),
          sourceSheet: sheet.name,
          sourceRow: ri + 1,
        },
      });
    });
    if (!headerSeen) errors.push(`Worksheet "${sheet.name}": header row with "Carrier No." not found.`);
  }

  const dates = [...dateSet].sort();
  if (errors.length === 0 && dates.length === 0) errors.push('No date columns (availability dates) were found in the regional worksheets.');
  if (errors.length > 0) return { ok: false, title: 'Carrier Tracking workbook is missing expected content', errors };

  const records = raw.map(({ rec, avail }) => {
    for (const d of dates) rec.availability[d] = avail.get(d) ?? 'unknown';
    return rec;
  });

  // Regions / clusters in workbook order.
  const regions: string[] = [];
  const clusters: { region: string; cluster: string }[] = [];
  for (const r of records) {
    if (!regions.includes(r.region)) regions.push(r.region);
    if (!clusters.some((c) => c.region === r.region && c.cluster === r.cluster)) clusters.push({ region: r.region, cluster: r.cluster });
  }

  notes.push({ level: 'info', message: `${records.length} unique carriers read from ${regionSheets.map((s) => s.name).join(', ')}; ${dates.length} availability dates read from the headers (${dates.map(formatDate).join(', ')}).` });
  notes.push({ level: 'info', message: 'Availability comes only from the ☑ / ☐ symbols. GPS status and Position are shown for reference and never change availability.' });
  if (placeholders.length) notes.push({ level: 'warning', message: `${placeholders.length} row(s) with tick marks but no carrier number were ignored (not a vehicle): ${placeholders.join('; ')}.` });
  if (duplicates.length) notes.push({ level: 'warning', message: `${duplicates.length} duplicate carrier row(s) were not counted again: ${duplicates.join('; ')}.` });
  if (orphan.length) notes.push({ level: 'warning', message: `${orphan.length} carrier row(s) appeared before any "Cluster:" heading and are grouped as "(No cluster)".` });
  if (unknownSymbols.size) notes.push({ level: 'warning', message: `Unrecognised availability values were treated as Unknown: ${[...unknownSymbols.entries()].map(([k, v]) => `"${k}" ×${v}`).join(', ')}.` });
  const blanks = records.reduce((n, r) => n + Object.values(r.availability).filter((a) => a === 'unknown').length, 0);
  if (blanks) notes.push({ level: 'info', message: `${blanks} carrier/date cell(s) have a blank or unrecognised tick and are counted as Unknown, not as unavailable.` });

  // Cross-check against the workbook's own Overview sheet (read dynamically, never hardcoded).
  const ov = wb.sheets.find((s) => normSheet(s.name) === 'overview');
  if (ov) notes.push(...reconcileOverview(ov, records, dates));

  return {
    ok: true,
    data: { kind: 'carrier', dates, records, regions, clusters, sheetsUsed: regionSheets.map((s) => s.name), notes },
  };
}

function reconcileOverview(ov: SheetGrid, records: CarrierRecord[], dates: ISODate[]): Note[] {
  const hi = ov.rows.findIndex((r) => normLabel(cellText(r[0])) === 'region' && normLabel(cellText(r[1])) === 'cluster');
  if (hi < 0) return [{ level: 'info', message: 'Overview sheet has no Region/Cluster table; no cross-check was done.' }];
  const cols = ov.rows[hi].map((c, i) => ({ i, d: headerDate(c) })).filter((x) => x.d) as { i: number; d: ISODate }[];
  let compared = 0;
  const diffs: string[] = [];
  for (const row of ov.rows.slice(hi + 1)) {
    const region = cellText(row[0]);
    const cluster = cellText(row[1]);
    if (!region || !cluster) {
      if (/grand total/i.test(region)) break;
      continue;
    }
    for (const col of cols) {
      const cell = row[col.i];
      if (!cell || typeof cell.v !== 'number' || !dates.includes(col.d)) continue;
      const n = records.filter((r) => r.region.toLowerCase() === region.toLowerCase() && r.cluster.toLowerCase() === cluster.toLowerCase() && r.availability[col.d] === 'available').length;
      compared++;
      if (n !== cell.v) diffs.push(`${region}/${cluster} ${formatDate(col.d)}: Overview says ${cell.v}, rows give ${n}`);
    }
  }
  if (compared === 0) return [{ level: 'info', message: 'Overview sheet holds no readable cached counts; no cross-check was done.' }];
  if (diffs.length === 0) return [{ level: 'info', message: `Cross-check: all ${compared} cluster×date ☑ counts match the workbook's Overview sheet.` }];
  return [{ level: 'warning', message: `Cross-check: ${diffs.length} of ${compared} cluster×date counts differ from the Overview sheet — ${diffs.slice(0, 8).join('; ')}${diffs.length > 8 ? '; …' : ''}.` }];
}
