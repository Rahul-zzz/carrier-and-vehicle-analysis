import { useEffect, useMemo, useState, type ReactNode } from 'react';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
}

export function DataTable<T>({ rows, columns, rowKey, pageSize = 25, empty = 'No rows match the current filters.', compact = false }: { rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; pageSize?: number; empty?: string; compact?: boolean }) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const sv = col.sortValue;
    return [...rows].sort((a, b) => {
      const x = sv(a), y = sv(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [rows, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => setPage(0), [rows.length, pageSize]);
  const cur = Math.min(page, pages - 1);
  const slice = sorted.slice(cur * pageSize, cur * pageSize + pageSize);
  const pad = compact ? 'px-3 py-1.5' : 'px-3 py-2';

  return (
    <div>
      <div className="overflow-x-auto rounded border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={`${pad} whitespace-nowrap text-left text-xs font-semibold uppercase tracking-wide text-slate-600`} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                  {c.sortValue ? (
                    <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-slate-900" onClick={() => setSort((s) => (s?.key === c.key ? (s.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }))}>
                      {c.header}
                      <span aria-hidden className="text-slate-400">{sort?.key === c.key ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {slice.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-slate-500">{empty}</td>
              </tr>
            )}
            {slice.map((r) => (
              <tr key={rowKey(r)} className="hover:bg-slate-50">
                {columns.map((c) => (
                  <td key={c.key} className={`${pad} align-top text-slate-800 ${c.className ?? ''}`}>{c.render(r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          {sorted.length === 0 ? 'No rows' : `Showing ${cur * pageSize + 1}–${Math.min(sorted.length, cur * pageSize + pageSize)} of ${sorted.length}`}
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <button type="button" disabled={cur === 0} onClick={() => setPage(cur - 1)} className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40">Previous</button>
            <span>Page {cur + 1} of {pages}</span>
            <button type="button" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40">Next</button>
          </div>
        )}
      </div>
    </div>
  );
}
