import { detectWorkbook, EXPECTED_FORMATS } from './detect';
import { parseCarrierWorkbook } from './parseCarrier';
import { parseVehicleWorkbook } from './parseVehicle';
import type { LoadedWorkbook, ParseResult, WorkbookGrid } from './types';

export function parseWorkbook(wb: WorkbookGrid): ParseResult<LoadedWorkbook> {
  const det = detectWorkbook(wb);
  if (det.kind === 'unsupported') {
    return { ok: false, title: 'Unsupported workbook format', errors: [det.reason, 'Expected one of:', ...EXPECTED_FORMATS] };
  }
  return det.kind === 'carrier' ? parseCarrierWorkbook(wb) : parseVehicleWorkbook(wb);
}
