export type ISODate = string; // YYYY-MM-DD, timezone-free
export type Availability = 'available' | 'unavailable' | 'unknown';

export interface Note {
  level: 'info' | 'warning';
  message: string;
}

/** One worksheet cell, normalised by the Excel adapter. null = empty cell. */
export interface GridCell {
  /** Cached/typed value. null when a formula has no cached result. */
  v: string | number | boolean | null;
  /** ISO date when the cell is a date (by number format); otherwise null. */
  date: ISODate | null;
  /** Formula text if the cell holds a formula, else null. */
  f: string | null;
  /** True when the cell is an Excel error value (#N/A, #NAME? ...). */
  err: boolean;
}
export type Row = (GridCell | null)[];
export interface SheetGrid {
  name: string;
  rows: Row[];
}
export interface WorkbookGrid {
  sheets: SheetGrid[];
}

/* ---------------- Dashboard A: carrier tracking ---------------- */
export interface CarrierRecord {
  carrierNo: string;
  region: string;
  cluster: string;
  loadingDate: string;
  consignor: string;
  destination: string;
  currentLocation: string;
  position: string;
  availability: Record<ISODate, Availability>;
  gps: string;
  remarks: string;
  sourceSheet: string;
  sourceRow: number;
}
export interface CarrierData {
  kind: 'carrier';
  dates: ISODate[];
  records: CarrierRecord[];
  regions: string[];
  clusters: { region: string; cluster: string }[];
  sheetsUsed: string[];
  notes: Note[];
}

/* ---------------- Dashboard B: vehicle tracking ---------------- */
export type ArrivalState =
  | { kind: 'date'; iso: ISODate; viaFormula: boolean }
  | { kind: 'blank' }
  | { kind: 'formula-no-result'; formula: string }
  | { kind: 'text'; text: string };

export interface VehicleRecord {
  sheetRow: number;
  vehicleNo: string;
  consigner: string;
  position: string;
  source: string;
  destination: string;
  extraDestinations: string;
  nextLoadingPoint: string;
  currentLocation: string;
  arrival: ArrivalState;
  expArrival: string;
  actArrival: string;
  gps: string;
  remarks: string;
}
export interface VehicleData {
  kind: 'vehicle';
  sheetName: string;
  records: VehicleRecord[];
  notes: Note[];
}

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; title: string; errors: string[] };

export type LoadedWorkbook = CarrierData | VehicleData;
