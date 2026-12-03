import { parseDateString } from './dates';
import { findVehicleStatusSheet, normSheet } from './detect';
import { cellText, normKey, normLabel } from './grid';
import type { ArrivalState, GridCell, Note, ParseResult, Row, VehicleData, VehicleRecord, WorkbookGrid } from './types';

const COLS = {
  vehicle: ['vehicle no'],
  consigner: ['consigner', 'consignor'],
  position: ['position'],
  source: ['source'],
  destination: ['destination'],
  dest1: ['destination 1'],
  dest2: ['destination 2'],
  next: ['next loading point'],
  location: ['location', 'current location'],
  expected: ['expected arrival on next loading point'],
  expArrival: ['exp arrival date', 'exp arrival'],
  actArrival: ['act arrival date', 'act arrival'],
  gps: ['gps status', 'gps'],
  remarks: ['remarks'],
} as const;
type ColKey = keyof typeof COLS;
const REQUIRED: { key: ColKey; label: string }[] = [
  { key: 'vehicle', label: 'Vehicle No.' },
  { key: 'position', label: 'Position' },
  { key: 'expected', label: 'Expected Arrival On Next Loading Point' },
  { key: 'next', label: 'Next Loading Point' },
  { key: 'location', label: 'Location (Current Location)' },
  { key: 'consigner', label: 'Consigner' },
  { key: 'source', label: 'Source' },
  { key: 'destination', label: 'Destination' },
  { key: 'gps', label: 'GPS Status' },
];

export function arrivalFromCell(c: GridCell | null | undefined): ArrivalState {
  if (!c) return { kind: 'blank' };
  if (c.f && (c.err || c.v === null || c.v === '')) return { kind: 'formula-no-result', formula: c.f };
  if (c.err) return { kind: 'text', text: String(c.v) };
  if (c.date) return { kind: 'date', iso: c.date, viaFormula: !!c.f };
  if (typeof c.v === 'string') {
    const t = c.v.replace(/\u00a0/g, ' ').trim();
    if (!t) return { kind: 'blank' };
    const d = parseDateString(t);
    return d ? { kind: 'date', iso: d, viaFormula: !!c.f } : { kind: 'text', text: t };
  }
  if (c.v === null) return { kind: 'blank' };
  return { kind: 'text', text: String(c.v) };
}

export function parseVehicleWorkbook(wb: WorkbookGrid): ParseResult<VehicleData> {
  const errors: string[] = [];
  const notes: Note[] = [];
  const sheet = findVehicleStatusSheet(wb);
  if (!sheet) {
    return { ok: false, title: 'Vehicle Tracking workbook is missing expected content', errors: ['The "VehicleStatus…" worksheet was not found.'] };
  }
  const names = wb.sheets.map((s) => normSheet(s.name));
  if (!names.includes('sheet1')) notes.push({ level: 'warning', message: 'Worksheet "Sheet1" was not found (not used for the dashboard).' });
  if (!names.includes('distances')) notes.push({ level: 'warning', message: 'Worksheet "Distances" was not found (not used for the dashboard).' });

  // Header row = first row (within 15) holding "Vehicle No."; the next row may carry sub-labels (Date / STATUS).
  const hi = sheet.rows.slice(0, 15).findIndex((r) => r.some((c) => normLabel(cellText(c)) === 'vehicle no'));
  if (hi < 0) {
    return { ok: false, title: 'Vehicle Tracking workbook is missing expected content', errors: [`Worksheet "${sheet.name}": header row with "Vehicle No." not found.`] };
  }
  const top = sheet.rows[hi];
  const sub = sheet.rows[hi + 1] ?? [];
  const width = Math.max(top.length, sub.length);
  const labels: string[] = [];
  for (let i = 0; i < width; i++) {
    labels.push(normLabel([cellText(top[i]), cellText(sub[i])].filter(Boolean).join(' ')));
  }
  const map: Partial<Record<ColKey, number>> = {};
  labels.forEach((label, idx) => {
    (Object.keys(COLS) as ColKey[]).forEach((k) => {
      if (map[k] === undefined && (COLS[k] as readonly string[]).includes(label)) map[k] = idx;
    });
  });
  for (const req of REQUIRED) {
    if (map[req.key] === undefined) errors.push(`Worksheet "${sheet.name}": required column "${req.label}" not found.`);
  }
  if (map.remarks === undefined) notes.push({ level: 'warning', message: 'Column "Remarks" was not found; Remarks are shown blank.' });
  if (errors.length) return { ok: false, title: 'Vehicle Tracking workbook is missing expected content', errors };

  const get = (row: Row, k: ColKey) => (map[k] === undefined ? '' : cellText(row[map[k] as number]));
  const records: VehicleRecord[] = [];
  const seen = new Map<string, number>();
  const duplicates: string[] = [];
  let skipped = 0;

  for (let r = hi + 1; r < sheet.rows.length; r++) {
    const row = sheet.rows[r];
    const vehicleNo = get(row, 'vehicle');
    if (!vehicleNo) {
      if (row.some((c) => cellText(c) !== '') && r > hi + 1) skipped++;
      continue; // sub-header, blank or summary row
    }
    const key = normKey(vehicleNo);
    if (seen.has(key)) {
      duplicates.push(`${vehicleNo} (row ${r + 1}; first seen row ${seen.get(key)})`);
      continue;
    }
    seen.set(key, r + 1);
    const extra = [get(row, 'dest1'), get(row, 'dest2')].filter(Boolean).join(', ');
    records.push({
      sheetRow: r + 1,
      vehicleNo,
      consigner: get(row, 'consigner'),
      position: get(row, 'position'),
      source: get(row, 'source'),
      destination: get(row, 'destination'),
      extraDestinations: extra,
      nextLoadingPoint: get(row, 'next'),
      currentLocation: get(row, 'location'),
      arrival: arrivalFromCell(row[map.expected as number]),
      expArrival: get(row, 'expArrival'),
      actArrival: get(row, 'actArrival'),
      gps: get(row, 'gps'),
      remarks: get(row, 'remarks'),
    });
  }
  if (records.length === 0) return { ok: false, title: 'No vehicle rows found', errors: [`Worksheet "${sheet.name}" has a header but no rows with a Vehicle No.`] };

  const n = (k: ArrivalState['kind']) => records.filter((x) => x.arrival.kind === k).length;
  notes.push({ level: 'info', message: `${records.length} unique vehicles read from worksheet "${sheet.name}".` });
  const viaF = records.filter((x) => x.arrival.kind === 'date' && x.arrival.viaFormula).length;
  if (viaF) notes.push({ level: 'info', message: `${viaF} expected-arrival dates are Excel formula results; the cached results saved in the file are used as-is and nothing is recalculated.` });
  if (n('formula-no-result')) notes.push({ level: 'warning', message: `${n('formula-no-result')} expected-arrival cell(s) hold a formula with no saved result. They are shown as "formula without result", not as empty, and no date is calculated for them.` });
  if (n('text')) notes.push({ level: 'warning', message: `${n('text')} expected-arrival cell(s) contain text instead of a date. The text is shown as found and they count as having no usable expected arrival date.` });
  if (duplicates.length) notes.push({ level: 'warning', message: `${duplicates.length} duplicate vehicle row(s) were not counted again: ${duplicates.join('; ')}.` });
  if (skipped) notes.push({ level: 'info', message: `${skipped} non-vehicle row(s) without a Vehicle No. were ignored.` });
  notes.push({ level: 'info', message: 'Values are shown as in the file (leading/trailing spaces trimmed). Positions are not merged into new categories.' });

  return { ok: true, data: { kind: 'vehicle', sheetName: sheet.name, records, notes } };
}
