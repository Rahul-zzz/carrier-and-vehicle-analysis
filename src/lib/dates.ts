import type { ISODate } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function valid(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
const pad = (n: number) => String(n).padStart(2, '0');

/** Excel serial -> ISO date (date part only; time fraction is ignored). */
export function serialToISO(serial: number, date1904 = false): ISODate | null {
  if (!isFinite(serial)) return null;
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const dt = new Date(epoch + Math.floor(serial) * 86400000);
  const iso = dt.toISOString().slice(0, 10);
  return valid(+iso.slice(0, 4), +iso.slice(5, 7), +iso.slice(8, 10)) ? iso : null;
}

/** Parses dd-mm-yyyy / dd/mm/yyyy / dd.mm.yyyy (day first) and yyyy-mm-dd. */
export function parseDateString(text: string): ISODate | null {
  const t = text.trim();
  let m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  if (m) {
    const d = +m[1], mo = +m[2], y = +m[3];
    return valid(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(t);
  if (m) {
    const y = +m[1], mo = +m[2], d = +m[3];
    return valid(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  return null;
}

export function formatDate(iso: ISODate): string {
  return `${iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
}
export function formatShort(iso: ISODate): string {
  return `${iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
}

/** Whole calendar days from a to b (b - a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  const ta = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const tb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((tb - ta) / 86400000);
}

/** Today's date in the user's local calendar. */
export function todayISO(): ISODate {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
}

/** True if an Excel number format displays a date. */
export function isDateFormat(fmt: string | undefined | null): boolean {
  if (!fmt) return false;
  const s = fmt.replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[[^\]]*\]/g, '');
  return /[dmy]/i.test(s) && !/^general$/i.test(s.trim());
}
