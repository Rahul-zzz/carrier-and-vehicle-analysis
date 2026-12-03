import * as XLSX from 'xlsx';
import { isDateFormat, serialToISO } from './dates';
import type { GridCell, Row, SheetGrid, WorkbookGrid } from './types';

const MAX_ROWS = 20000;
const MAX_COLS = 120;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function convert(cell: any, date1904: boolean): GridCell | null {
  const f: string | null = typeof cell.f === 'string' && cell.f.length > 0 ? cell.f : null;
  if (cell.t === 'z' && !f) return null; // stub / blank
  if (cell.t === 'e') return { v: String(cell.w ?? '#ERROR'), date: null, f, err: true };
  if (cell.v === undefined || cell.v === null) return f ? { v: null, date: null, f, err: false } : null;
  if (cell.t === 'n' && typeof cell.v === 'number') {
    const date = cell.z && isDateFormat(cell.z) ? serialToISO(cell.v, date1904) : null;
    return { v: cell.v, date, f, err: false };
  }
  if (cell.t === 'd') {
    const s = cell.v instanceof Date ? cell.v.toISOString().slice(0, 10) : String(cell.v).slice(0, 10);
    return { v: s, date: /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null, f, err: false };
  }
  if (cell.t === 'b') return { v: !!cell.v, date: null, f, err: false };
  return { v: String(cell.v), date: null, f, err: false };
}

/**
 * Reads an .xlsx/.xls ArrayBuffer entirely in the browser into a plain cell grid.
 * Dates are returned as timezone-free ISO strings (derived from the raw Excel serial
 * number + number format); formulas keep their cached result in `v`.
 * The source file is never modified.
 */
export function readWorkbook(buf: ArrayBuffer): WorkbookGrid {
  const wb = XLSX.read(buf, { type: 'array', cellFormula: true, cellNF: true, cellDates: false });
  const date1904 = !!wb.Workbook?.WBProps?.date1904;
  const sheets: SheetGrid[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const ref = ws['!ref'];
    if (!ref) return { name, rows: [] };
    const range = XLSX.utils.decode_range(ref);
    const lastR = Math.min(range.e.r, MAX_ROWS - 1);
    const lastC = Math.min(range.e.c, MAX_COLS - 1);
    const rows: Row[] = [];
    for (let r = 0; r <= lastR; r++) {
      const row: Row = [];
      for (let c = 0; c <= lastC; c++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })];
        row.push(cell ? convert(cell, date1904) : null);
      }
      rows.push(row);
    }
    return { name, rows };
  });
  return { sheets };
}
