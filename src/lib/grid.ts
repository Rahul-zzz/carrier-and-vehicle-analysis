import { formatDate, parseDateString } from './dates';
import type { GridCell, ISODate } from './types';

export function cellText(c: GridCell | null | undefined): string {
  if (!c) return '';
  if (c.date) return formatDate(c.date);
  if (c.v === null || c.v === undefined) return '';
  if (typeof c.v === 'string') return c.v.replace(/\u00a0/g, ' ').trim();
  return String(c.v);
}

/** Lower-cases, collapses whitespace (incl. non-breaking) and drops . and : */
export function normLabel(s: string): string {
  return s.replace(/[\u00a0\s]+/g, ' ').replace(/[.:]/g, '').trim().toLowerCase();
}

/** Header cells that are dates (real dates or dd-mm-yyyy text). */
export function headerDate(c: GridCell | null | undefined): ISODate | null {
  if (!c) return null;
  if (c.date) return c.date;
  if (typeof c.v === 'string') return parseDateString(c.v);
  return null;
}

export function countBy<T>(items: T[], key: (t: T) => string): { name: string; count: number }[] {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function normKey(s: string): string {
  return s.replace(/[\s\u00a0]+/g, '').toUpperCase();
}
