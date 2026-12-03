import type { Note } from '../lib/types';

export function NotesPanel({ notes }: { notes: Note[] }) {
  const warnings = notes.filter((n) => n.level === 'warning').length;
  return (
    <details className="mt-6 rounded-lg border border-slate-200 bg-white p-4 shadow-sm" open={warnings > 0}>
      <summary className="cursor-pointer text-sm font-semibold text-slate-900">
        Data checks and notes ({notes.length}){warnings > 0 ? ` — ${warnings} need attention` : ''}
      </summary>
      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        {notes.map((n, i) => (
          <li key={i} className="flex gap-2">
            <span className={`mt-0.5 inline-block h-fit rounded px-1.5 py-0.5 text-xs font-medium ${n.level === 'warning' ? 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-600/30' : 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/30'}`}>{n.level === 'warning' ? 'Attention' : 'Info'}</span>
            <span>{n.message}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
