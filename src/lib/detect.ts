import { cellText, normLabel } from './grid';
import type { SheetGrid, WorkbookGrid } from './types';

export const EXPECTED_FORMATS = [
  'Carrier Tracking workbook — worksheets: Overview, North, South, East, West (columns incl. Carrier No., Position, date columns, Gps Status).',
  'Vehicle Tracking workbook — worksheets: VehicleStatus (name may carry a date suffix), Sheet1, Distances (columns incl. Vehicle No., Position, Expected Arrival On Next Loading Point).',
];

export const REGION_SHEETS = ['north', 'south', 'east', 'west'];

export function normSheet(name: string): string {
  return name.replace(/[\s\u00a0_]+/g, '').toLowerCase();
}

/** Does any of the first `maxRows` rows of the sheet contain a header cell equal to `label`? */
export function sheetHasHeader(sheet: SheetGrid, label: string, maxRows: number): boolean {
  const target = normLabel(label);
  for (const row of sheet.rows.slice(0, maxRows)) {
    for (const c of row) if (c && normLabel(cellText(c)) === target) return true;
  }
  return false;
}

export function findVehicleStatusSheet(wb: WorkbookGrid): SheetGrid | undefined {
  return (
    wb.sheets.find((s) => normSheet(s.name).startsWith('vehiclestatus')) ??
    wb.sheets.find((s) => sheetHasHeader(s, 'Expected Arrival On Next Loading Point', 15))
  );
}

export type Detection =
  | { kind: 'carrier' | 'vehicle' }
  | { kind: 'unsupported'; reason: string };

/**
 * Identifies the workbook from worksheet names, column headers and structure.
 * The file name is never used.
 */
export function detectWorkbook(wb: WorkbookGrid): Detection {
  const names = wb.sheets.map((s) => normSheet(s.name));
  const carrierSheets = ['overview', ...REGION_SHEETS].filter((n) => names.includes(n)).length;
  const carrierHeader = wb.sheets.some((s) => sheetHasHeader(s, 'Carrier No.', 40));
  const carrierScore = carrierSheets + (carrierHeader ? 3 : 0);

  const vehicleSheet = wb.sheets.some((s) => normSheet(s.name).startsWith('vehiclestatus'));
  const vehicleExtra = ['sheet1', 'distances'].filter((n) => names.includes(n)).length;
  const vehicleHeader = wb.sheets.some(
    (s) => sheetHasHeader(s, 'Expected Arrival On Next Loading Point', 15) && sheetHasHeader(s, 'Vehicle No.', 15),
  );
  const vehicleScore = (vehicleSheet ? 1 : 0) + vehicleExtra + (vehicleHeader ? 3 : 0);

  if (carrierScore < 3 && vehicleScore < 3) {
    return {
      kind: 'unsupported',
      reason: `Worksheets found: ${wb.sheets.map((s) => s.name).join(', ') || '(none)'}.`,
    };
  }
  if (carrierScore === vehicleScore) {
    return { kind: 'unsupported', reason: 'The workbook matches both supported structures equally, so it cannot be identified safely.' };
  }
  return { kind: carrierScore > vehicleScore ? 'carrier' : 'vehicle' };
}
