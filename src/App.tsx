import { useRef, useState, type DragEvent } from 'react';
import CarrierDashboard from './dashboards/CarrierDashboard';
import VehicleDashboard from './dashboards/VehicleDashboard';
import { EXPECTED_FORMATS } from './lib/detect';
import { parseWorkbook } from './lib/parse';
import type { LoadedWorkbook } from './lib/types';
import { readWorkbook } from './lib/xlsxAdapter';

interface Failure { fileName: string; title: string; errors: string[] }

export default function App() {
  const input = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<{ fileName: string; data: LoadedWorkbook } | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setFailure(null);
    try {
      if (!/\.(xlsx|xlsm|xls)$/i.test(file.name)) {
        setFailure({ fileName: file.name, title: 'Not an Excel file', errors: ['Please choose an .xlsx, .xlsm or .xls workbook.'] });
        return;
      }
      const buf = await file.arrayBuffer(); // read in the browser only; nothing is uploaded
      const result = parseWorkbook(readWorkbook(buf));
      if (result.ok) setLoaded({ fileName: file.name, data: result.data });
      else setFailure({ fileName: file.name, title: result.title, errors: result.errors });
    } catch (e) {
      setFailure({ fileName: file.name, title: 'The file could not be read', errors: [e instanceof Error ? e.message : 'Unknown error while reading the workbook.'] });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = ''; // allows re-selecting the same file
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-semibold">Vehicle Availability Dashboard</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {loaded ? (
                <>
                  File: <span className="font-medium text-slate-700">{loaded.fileName}</span>
                </>
              ) : (
                'Upload an Excel workbook to begin. Files are processed in your browser and never uploaded.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {loaded && (
              <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-300">
                Detected: {loaded.data.kind === 'carrier' ? 'Carrier Tracking (tick-based availability)' : 'Vehicle Tracking (expected-arrival based)'}
              </span>
            )}
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60">
              {busy ? 'Reading…' : loaded ? 'Replace Excel' : 'Upload Excel'}
            </button>
            <input ref={input} type="file" accept=".xlsx,.xlsm,.xls" className="hidden" onChange={(e) => void handleFile(e.target.files?.[0])} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        {failure && (
          <div role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">{failure.title} — “{failure.fileName}” was not loaded.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {failure.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
            {loaded && <p className="mt-2">The previously loaded workbook “{loaded.fileName}” is still shown below.</p>}
          </div>
        )}

        {!loaded ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={`mt-8 rounded-lg border-2 border-dashed p-10 text-center ${drag ? 'border-blue-600 bg-blue-50' : 'border-slate-300 bg-white'}`}
          >
            <p className="text-lg font-medium">Drop an Excel workbook here, or use “Upload Excel”</p>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">The format is recognised automatically from the worksheet names and column headers; the file name does not matter. Supported formats:</p>
            <ul className="mx-auto mt-3 max-w-2xl space-y-2 text-left text-sm text-slate-700">
              {EXPECTED_FORMATS.map((f) => <li key={f} className="rounded bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">{f}</li>)}
            </ul>
            <button type="button" onClick={() => input.current?.click()} className="mt-6 rounded bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-700">Choose file</button>
          </div>
        ) : loaded.data.kind === 'carrier' ? (
          <CarrierDashboard key={loaded.fileName + loaded.data.records.length} data={loaded.data} />
        ) : (
          <VehicleDashboard key={loaded.fileName + loaded.data.records.length} data={loaded.data} />
        )}
      </main>
    </div>
  );
}
