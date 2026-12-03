import type { ReactNode } from 'react';

export function Card({ title, subtitle, actions, children, className = '' }: { title?: string; subtitle?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h3 className="text-base font-semibold text-slate-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function SectionTitle({ id, letter, title, description }: { id?: string; letter: string; title: string; description?: string }) {
  return (
    <div id={id} className="mb-3 mt-10 scroll-mt-20">
      <h2 className="text-lg font-semibold text-slate-900">
        <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-xs font-bold text-white">{letter}</span>
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </div>
  );
}

export type Tone = 'green' | 'red' | 'amber' | 'grey' | 'blue';
const toneBar: Record<Tone, string> = { green: 'border-l-green-600', red: 'border-l-red-600', amber: 'border-l-amber-600', grey: 'border-l-slate-400', blue: 'border-l-blue-600' };

export function StatCard({ label, value, note, tone = 'blue' }: { label: string; value: number | string; note?: string; tone?: Tone }) {
  return (
    <div className={`rounded-lg border border-slate-200 border-l-4 ${toneBar[tone]} bg-white p-4 shadow-sm`}>
      <div className="text-sm font-medium text-slate-600">{label}</div>
      <div className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{value}</div>
      {note && <div className="mt-1 text-xs text-slate-500">{note}</div>}
    </div>
  );
}

const badgeTone: Record<Tone, string> = {
  green: 'bg-green-50 text-green-800 ring-green-600/30',
  red: 'bg-red-50 text-red-800 ring-red-600/30',
  amber: 'bg-amber-50 text-amber-900 ring-amber-600/30',
  grey: 'bg-slate-100 text-slate-700 ring-slate-500/30',
  blue: 'bg-blue-50 text-blue-800 ring-blue-600/30',
};
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${badgeTone[tone]}`}>{children}</span>;
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="flex min-w-[9rem] flex-col text-xs font-medium text-slate-600">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex min-w-[14rem] flex-1 flex-col text-xs font-medium text-slate-600">
      Search
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="mt-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600" />
    </label>
  );
}

/** Text colour key so charts never rely on colour alone. */
export function ColorKey({ items }: { items: { color: string; label: string }[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">{children}</p>;
}
