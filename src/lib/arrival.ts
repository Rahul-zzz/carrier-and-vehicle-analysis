import { daysBetween, formatDate } from './dates';
import type { ISODate, VehicleRecord } from './types';

export type ArrivalCategory = 'today' | 'past' | 'upcoming' | 'missing';
export type MissingCause = 'blank' | 'formula-no-result' | 'text';

export interface ArrivalInfo {
  category: ArrivalCategory;
  iso?: ISODate;
  /** expected date minus reference date, in calendar days (negative = earlier). */
  days?: number;
  label: string;
  detail: string;
  missingCause?: MissingCause;
  /** Why no usable date is available, sourced from the Position field. */
  missingReason?: string;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const NO_POSITION = 'No expected arrival date – Position not provided.';

export function classifyArrival(rec: VehicleRecord, ref: ISODate): ArrivalInfo {
  const a = rec.arrival;
  if (a.kind === 'date') {
    const days = daysBetween(ref, a.iso);
    if (days === 0) return { category: 'today', iso: a.iso, days, label: 'Due today', detail: `Reached or due at next loading point (expected ${formatDate(a.iso)}).` };
    if (days < 0) return { category: 'past', iso: a.iso, days, label: `Past due · ${plural(-days, 'day')} ago`, detail: `Reached or due at next loading point (expected ${formatDate(a.iso)}).` };
    return { category: 'upcoming', iso: a.iso, days, label: `In ${plural(days, 'day')}`, detail: `Expected ${formatDate(a.iso)} · ${plural(days, 'calendar day')} remaining.` };
  }
  const pos = rec.position;
  if (a.kind === 'blank') {
    const reason = pos ? `No expected arrival date – Position: ${pos}` : NO_POSITION;
    return { category: 'missing', label: 'No expected date', detail: reason, missingCause: 'blank', missingReason: reason };
  }
  if (a.kind === 'formula-no-result') {
    const reason = `Formula present but no calculated result in the file (not an empty cell). ${pos ? `Position: ${pos}` : 'Position not provided.'}`;
    return { category: 'missing', label: 'Formula without result', detail: reason, missingCause: 'formula-no-result', missingReason: reason };
  }
  const reason = `The field contains text, not a date: “${a.text}”. ${pos ? `Position: ${pos}` : 'Position not provided.'}`;
  return { category: 'missing', label: 'Text instead of date', detail: reason, missingCause: 'text', missingReason: reason };
}
