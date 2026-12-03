/**
 * Prints what the dashboard will show for a workbook, using the same adapter and parsers as the browser.
 * Usage: npm run verify -- "path/to/workbook.xlsx" [YYYY-MM-DD reference date for the vehicle workbook]
 */
import { readFileSync } from 'node:fs';
import { classifyArrival } from '../src/lib/arrival';
import { formatDate, todayISO } from '../src/lib/dates';
import { parseWorkbook } from '../src/lib/parse';
import { readWorkbook } from '../src/lib/xlsxAdapter';

function main(): void {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: npm run verify -- <workbook.xlsx> [reference-date]');
    return;
  }
  const buf = readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  const res = parseWorkbook(readWorkbook(ab));
  if (!res.ok) {
    console.error(res.title);
    res.errors.forEach((e) => console.error(' -', e));
    return;
  }
  const d = res.data;
  if (d.kind === 'carrier') {
    console.log(`Carrier Tracking workbook: ${d.records.length} unique carriers, regions: ${d.regions.join(', ')}`);
    for (const date of d.dates) {
      const c = { available: 0, unavailable: 0, unknown: 0 };
      d.records.forEach((r) => c[r.availability[date]]++);
      console.log(`  ${formatDate(date)}: available ${c.available}, not available ${c.unavailable}, unknown ${c.unknown}`);
    }
  } else {
    const ref = process.argv[3] ?? todayISO();
    const c = { today: 0, past: 0, upcoming: 0, missing: 0 };
    d.records.forEach((r) => c[classifyArrival(r, ref).category]++);
    console.log(`Vehicle Tracking workbook (sheet "${d.sheetName}"): ${d.records.length} unique vehicles, reference date ${ref}`);
    console.log(`  due today ${c.today}, past due ${c.past}, upcoming ${c.upcoming}, without usable date ${c.missing}`);
  }
  d.notes.forEach((n) => console.log(`  [${n.level}] ${n.message}`));

}
main();
