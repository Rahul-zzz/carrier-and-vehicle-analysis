import { useMemo, useState } from 'react';
import { DataTable, type Column } from '../components/DataTable';
import { HBar, MultiBar } from '../components/BarPanels';
import { NotesPanel } from '../components/NotesPanel';
import { Badge, Card, ColorKey, EmptyNote, SearchBox, Select, SectionTitle, StatCard, type Tone } from '../components/ui';
import { classifyArrival, type ArrivalCategory, type ArrivalInfo } from '../lib/arrival';
import { formatDate, formatShort, todayISO } from '../lib/dates';
import { countBy } from '../lib/grid';
import { COLORS } from '../lib/theme';
import type { ISODate, VehicleData, VehicleRecord } from '../lib/types';

interface Row { rec: VehicleRecord; info: ArrivalInfo }

const TONE: Record<ArrivalCategory, Tone> = { today: 'green', past: 'red', upcoming: 'amber', missing: 'grey' };
const CAT_LABEL: Record<ArrivalCategory, string> = { today: 'Due today', past: 'Past due', upcoming: 'Upcoming', missing: 'No usable expected date' };
const POSITION_COLORS = ['#2563eb', '#0d9488', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#9333ea', '#ea580c', '#475569', '#0f766e', '#a21caf'];
const blank = (s: string) => s || '(blank)';
const dash = (s: string) => s || '—';

function ArrivalCell({ rec }: { rec: VehicleRecord }) {
  const a = rec.arrival;
  if (a.kind === 'date') return <span className="whitespace-nowrap">{formatDate(a.iso)}</span>;
  if (a.kind === 'text') return <span className="italic text-slate-700">“{a.text}” (text)</span>;
  if (a.kind === 'formula-no-result') return <span className="italic text-slate-700">Formula, no result</span>;
  return <span className="text-slate-500">—</span>;
}

function causeText(rec: VehicleRecord): string {
  const a = rec.arrival;
  if (a.kind === 'blank') return 'Blank cell';
  if (a.kind === 'text') return `Text: “${a.text}”`;
  if (a.kind === 'formula-no-result') return 'Formula without result';
  return '';
}


export default function VehicleDashboard({ data }: { data: VehicleData }) {
  const today = useMemo(() => todayISO(), []);
  const [ref, setRef] = useState<ISODate>(today);
  const [chartSelection, setChartSelection] = useState<{ key: string; title: string; rows: Row[] } | null>(null);
  const toggleChartSelection = (key: string, title: string, selectedRows: Row[]) => {
    setChartSelection((current) => current?.key === key ? null : { key, title, rows: selectedRows });
  };

  const rows: Row[] = useMemo(() => data.records.map((rec) => ({ rec, info: classifyArrival(rec, ref) })), [data.records, ref]);
  const total = rows.length;
  const cat = (c: ArrivalCategory) => rows.filter((r) => r.info.category === c);
  const todayRows = cat('today'), pastRows = cat('past'), upcomingRows = cat('upcoming'), missingRows = cat('missing');
  const withDate = todayRows.length + pastRows.length + upcomingRows.length;
  const nextDay = (d: ISODate, offset: number): ISODate => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + offset); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}` as ISODate; };
  const tomorrow = nextDay(ref, 1);
  const dayAfter = nextDay(ref, 2);
  const dueTomorrow = rows.filter(r => r.info.iso === tomorrow).length;
  const dueDayAfter = rows.filter(r => r.info.iso === dayAfter).length;
  const nBlank = missingRows.filter((r) => r.info.missingCause === 'blank').length;
  const nText = missingRows.filter((r) => r.info.missingCause === 'text').length;
  const nFormula = missingRows.filter((r) => r.info.missingCause === 'formula-no-result').length;

  /* B: arrivals by date, stacked by exact Position; past-due dates excluded */
  const arrivalRows = rows.filter(r => r.info.iso && r.info.category !== 'past' && r.info.category !== 'missing');
  const arrivalPositions = useMemo(() => [...new Set(arrivalRows.map(r => r.rec.position || 'Position not provided'))].sort(), [arrivalRows]);
  const arrivalPositionColors = arrivalPositions.map((_, i) => POSITION_COLORS[i % POSITION_COLORS.length]);
  const arrivalByDate = useMemo(() => {
    const dates = [...new Set(arrivalRows.map(r => r.info.iso as ISODate))].sort();
    return dates.map(d => {
      const group = arrivalRows.filter(r => r.info.iso === d);
      const item: Record<string, string | number> = { name: formatShort(d), iso: d, total: group.length };
      arrivalPositions.forEach(pos => { item[pos] = group.filter(r => (r.rec.position || 'Position not provided') === pos).length; });
      return item;
    });
  }, [arrivalRows, arrivalPositions]);

  /* C: missing grouped by Position */
  const missingGroups = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of missingRows) {
      const k = r.rec.position || '(Position not provided)';
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [missingRows]);
  const detailColumns: Column<Row>[] = [
    { key: 'v', header: 'Vehicle Number', render: (r) => <span className="font-mono">{r.rec.vehicleNo}</span> },
    { key: 'p', header: 'Position', render: (r) => dash(r.rec.position) },
    { key: 'a', header: 'Expected Arrival', render: (r) => <ArrivalCell rec={r.rec} /> },
    { key: 'n', header: 'Next Loading Point', render: (r) => dash(r.rec.nextLoadingPoint) },
    { key: 'l', header: 'Current Location', render: (r) => dash(r.rec.currentLocation) },
    { key: 'c', header: 'Consigner', render: (r) => dash(r.rec.consigner) },
    { key: 'g', header: 'GPS Status', render: (r) => dash(r.rec.gps) },
    { key: 'f', header: 'Expected-arrival field', render: (r) => causeText(r.rec) },
  ];

  /* D: positions */
  const positionData = useMemo(() => {
    const names = countBy(data.records, (r) => blank(r.position));
    return names.map((p) => {
      const withD = rows.filter((r) => blank(r.rec.position) === p.name && r.info.category !== 'missing').length;
      return { name: p.name, 'With expected arrival date': withD, 'Without usable date': p.count - withD };
    });
  }, [data.records, rows]);
  /* E: GPS */
  const gps = useMemo(() => countBy(data.records, (r) => blank(r.gps)), [data.records]);
  const gpsColor = (n: string) => (n === 'ACTIVE' ? COLORS.available : n === 'INACTIVE' ? COLORS.unavailable : COLORS.unknown);
  const gpsTone = (n: string): Tone => (n === 'ACTIVE' ? 'green' : n === 'INACTIVE' ? 'red' : 'grey');

  /* F: table */
  const [search, setSearch] = useState('');
  const [fPos, setFPos] = useState('all');
  const [fNext, setFNext] = useState('all');
  const [fGps, setFGps] = useState('all');
  const [fArr, setFArr] = useState('all');
  const positions = useMemo(() => [...new Set(data.records.map((r) => blank(r.position)))].sort(), [data.records]);
  const nexts = useMemo(() => [...new Set(data.records.map((r) => blank(r.nextLoadingPoint)))].sort(), [data.records]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ rec, info }) => {
      const arrivalText = rec.arrival.kind === 'text' ? rec.arrival.text : '';
      if (q && ![rec.vehicleNo, rec.consigner, rec.currentLocation, rec.nextLoadingPoint, rec.remarks, arrivalText].some((s) => s.toLowerCase().includes(q))) return false;
      if (fPos !== 'all' && blank(rec.position) !== fPos) return false;
      if (fNext !== 'all' && blank(rec.nextLoadingPoint) !== fNext) return false;
      if (fGps !== 'all' && blank(rec.gps) !== fGps) return false;
      if (fArr !== 'all' && info.category !== fArr) return false;
      return true;
    });
  }, [rows, search, fPos, fNext, fGps, fArr]);

  const columns: Column<Row>[] = [
    { key: 'v', header: 'Vehicle No.', render: (r) => <span className="font-mono">{r.rec.vehicleNo}</span>, sortValue: (r) => r.rec.vehicleNo },
    { key: 'c', header: 'Consigner', render: (r) => dash(r.rec.consigner) },
    { key: 'p', header: 'Position', render: (r) => dash(r.rec.position), sortValue: (r) => r.rec.position },
    { key: 's', header: 'Source', render: (r) => dash(r.rec.source) },
    { key: 'd', header: 'Destination', render: (r) => <>{dash(r.rec.destination)}{r.rec.extraDestinations ? <span className="block text-xs text-slate-500">+ {r.rec.extraDestinations}</span> : null}</> },
    { key: 'n', header: 'Next Loading Point', render: (r) => dash(r.rec.nextLoadingPoint), sortValue: (r) => r.rec.nextLoadingPoint },
    { key: 'l', header: 'Current Location', render: (r) => dash(r.rec.currentLocation) },
    { key: 'e', header: 'Expected Arrival On Next Loading Point', render: (r) => <ArrivalCell rec={r.rec} />, sortValue: (r) => r.info.iso ?? '9999-99-99' },
    {
      key: 'st', header: 'Arrival status', sortValue: (r) => r.info.category,
      render: (r) => (
        <div>
          <Badge tone={TONE[r.info.category]}>{r.info.label}</Badge>
          {(r.info.category === 'today' || r.info.category === 'past') && <div className="mt-1 text-xs text-slate-500">Reached or due</div>}
        </div>
      ),
    },
    { key: 'r', header: 'Reason for missing date', render: (r) => (r.info.missingReason ? <span className="block min-w-[14rem] text-xs text-slate-700">{r.info.missingReason}</span> : <span className="text-slate-400">—</span>) },
    { key: 'ea', header: 'Exp Arrival', render: (r) => dash(r.rec.expArrival) },
    { key: 'aa', header: 'Act. Arrival', render: (r) => dash(r.rec.actArrival) },
    { key: 'g', header: 'GPS Status', render: (r) => dash(r.rec.gps), sortValue: (r) => r.rec.gps },
    { key: 'rm', header: 'Remarks', render: (r) => dash(r.rec.remarks), className: 'min-w-[10rem]' },
  ];
  const reset = () => { setSearch(''); setFPos('all'); setFNext('all'); setFGps('all'); setFArr('all'); };

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col text-xs font-medium text-slate-600">
            Reference date ({ref === today ? 'today' : 'custom'})
            <input type="date" value={ref} onChange={(e) => e.target.value && setRef(e.target.value)} className="mt-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900" />
          </label>
          {ref !== today && <button type="button" onClick={() => setRef(today)} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">Use today ({formatDate(today)})</button>}
          <p className="max-w-2xl text-sm text-slate-600">
            Expected arrival dates are compared with this date using calendar dates only (no time of day). It starts as today’s date on this device.
          </p>
        </div>
      </div>

      <SectionTitle letter="A" title="Vehicle Availability Overview" description="Direct counts from the “Expected Arrival On Next Loading Point” field." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatCard label="Total vehicles" value={total} tone="blue" note="Unique vehicles in the workbook" />
        <StatCard label="With expected arrival date" value={withDate} tone="blue" note="A usable date is present" />
        <StatCard label="Without expected arrival date" value={missingRows.length} tone="grey" note={`${nBlank} blank · ${nText} text · ${nFormula} formula without result`} />
        <StatCard label="Expected today" value={todayRows.length} tone="green" note={formatDate(ref)} />
        <StatCard label="Expected tomorrow" value={dueTomorrow} tone="amber" note={formatDate(tomorrow)} />
        <StatCard label="Expected day after tomorrow" value={dueDayAfter} tone="amber" note={formatDate(dayAfter)} />
      </div>

      <SectionTitle letter="B" title="Expected Arrival Analysis" description="Today and upcoming arrivals, split by Position." />
      <Card subtitle="Each date shows its total vehicle count, divided into Position colours. Select a coloured segment to view those vehicles.">
        {arrivalByDate.length === 0 ? <EmptyNote>No vehicles are due today or in the future.</EmptyNote> : <>
          <MultiBar data={arrivalByDate} series={arrivalPositions.map((pos, i) => ({ key: pos, color: arrivalPositionColors[i] }))} height={320}
            onSelect={(item, position) => {
              const date = String(item.iso) as ISODate;
              const selectedRows = arrivalRows.filter(r => r.info.iso === date && (r.rec.position || 'Position not provided') === position);
              toggleChartSelection(`arrival:${date}:${position}`, `${formatDate(date)} · ${position}`, selectedRows);
            }} />
          <ColorKey items={arrivalPositions.map((pos, i) => ({ color: arrivalPositionColors[i], label: pos }))} />
        </>}
      </Card>
      {chartSelection?.key.startsWith('arrival:') && <Card title={chartSelection.title} subtitle={`${chartSelection.rows.length} vehicles. Click the same chart segment to hide details.`}><DataTable rows={chartSelection.rows} columns={detailColumns} rowKey={(r) => String(r.rec.sheetRow)} pageSize={10} compact /></Card>}

      <SectionTitle letter="C" title="Missing Expected Arrival Analysis" description="Vehicles with no usable Expected Arrival On Next Loading Point, grouped by their actual Position value, which is the only reason shown." />
      {missingRows.length === 0 ? (
        <EmptyNote>Every vehicle has an expected arrival date.</EmptyNote>
      ) : (
        <>
          <Card title={`${missingRows.length} vehicles without a usable expected arrival date`} subtitle={`${nBlank} blank cell(s) · ${nText} text value(s) · ${nFormula} formula(s) without a saved result. Select a Position bar to view its vehicles.`}>
            <HBar
              data={missingGroups.map(([k, v]) => ({ name: k, value: v.length }))}
              color={COLORS.slate}
              valueName="Vehicles"
              onSelect={(item) => {
                const group = missingGroups.find(([position]) => position === item.name);
                if (group) toggleChartSelection(`missing:${group[0]}`, `No expected arrival date · Position: ${group[0]}`, group[1]);
              }}
            />
          </Card>
          {chartSelection?.key.startsWith('missing:') && <Card title={chartSelection.title} subtitle={`${chartSelection.rows.length} vehicles. The Position shown is taken directly from the workbook.`}><DataTable rows={chartSelection.rows} columns={detailColumns} rowKey={(r) => String(r.rec.sheetRow)} pageSize={10} compact /></Card>}
        </>
      )}

      <SectionTitle letter="D" title="Operational Position Analysis" description="Every Position value exactly as it appears in the workbook; nothing is merged." />
      <Card subtitle="Select a bar segment to see the vehicles in that Position and arrival-date group.">
        <MultiBar
          horizontal
          showValues
          data={positionData}
          series={[{ key: 'With expected arrival date', color: COLORS.blue }, { key: 'Without usable date', color: COLORS.unknown }]}
          onSelect={(item, seriesKey) => {
            const position = String(item.name);
            const selectedRows = rows.filter((r) => blank(r.rec.position) === position && (seriesKey === 'With expected arrival date' ? r.info.category !== 'missing' : r.info.category === 'missing'));
            toggleChartSelection(`position:${position}:${seriesKey}`, `${position} · ${seriesKey}`, selectedRows);
          }}
        />
      </Card>
      {chartSelection?.key.startsWith('position:') && <Card title={chartSelection.title} subtitle={`${chartSelection.rows.length} vehicles. Click the same chart segment to hide these details.`}><DataTable rows={chartSelection.rows} columns={detailColumns} rowKey={(r) => String(r.rec.sheetRow)} pageSize={10} compact /></Card>}

      <SectionTitle letter="F" title="GPS Monitoring" description="GPS status values as found in the workbook." />
      <div className="grid gap-3 lg:grid-cols-3">
        {gps.map((g) => <StatCard key={g.name} label={g.name} value={g.count} tone={gpsTone(g.name) === 'green' ? 'green' : gpsTone(g.name) === 'red' ? 'red' : 'grey'} note="vehicles" />)}
      </div>
      <div className="mt-3">
        <Card subtitle="Select a GPS status bar to reveal its vehicles.">
          <HBar
            data={gps.map((g) => ({ name: g.name, value: g.count }))}
            color={COLORS.unknown}
            cellColors={gps.map((g) => gpsColor(g.name))}
            onSelect={(item) => toggleChartSelection(`gps:${item.name}`, `GPS status: ${item.name}`, rows.filter((r) => blank(r.rec.gps) === item.name))}
          />
        </Card>
      </div>

      <SectionTitle letter="G" title="Vehicle Details" description="Original vehicle information with the arrival status and, where the date is missing, the reason taken from Position." />
      <Card>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Vehicle no., consigner, location, remarks…" />
          <Select label="Position" value={fPos} onChange={setFPos} options={[{ value: 'all', label: 'All positions' }, ...positions.map((p) => ({ value: p, label: p }))]} />
          <Select label="Next loading point" value={fNext} onChange={setFNext} options={[{ value: 'all', label: 'All' }, ...nexts.map((p) => ({ value: p, label: p }))]} />
          <Select label="GPS status" value={fGps} onChange={setFGps} options={[{ value: 'all', label: 'All' }, ...gps.map((g) => ({ value: g.name, label: g.name }))]} />
          <Select label="Arrival status" value={fArr} onChange={setFArr} options={[{ value: 'all', label: 'All' }, ...(Object.keys(CAT_LABEL) as ArrivalCategory[]).map((c) => ({ value: c, label: CAT_LABEL[c] }))]} />
          <button type="button" onClick={reset} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">Clear filters</button>
        </div>
        <DataTable rows={filtered} columns={columns} rowKey={(r) => String(r.rec.sheetRow)} />
      </Card>

      <NotesPanel notes={data.notes} />
    </div>
  );
}
