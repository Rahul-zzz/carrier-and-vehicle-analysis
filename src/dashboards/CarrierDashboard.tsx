import { useMemo, useState } from 'react';
import { DataTable, type Column } from '../components/DataTable';
import { MultiBar } from '../components/BarPanels';
import { NotesPanel } from '../components/NotesPanel';
import { Badge, Card, ColorKey, EmptyNote, SearchBox, Select, SectionTitle, StatCard } from '../components/ui';
import { formatDate, formatShort } from '../lib/dates';
import { COLORS } from '../lib/theme';
import type { Availability, CarrierData, CarrierRecord, ISODate } from '../lib/types';

function availableCount(records: CarrierRecord[], date: ISODate) {
  return records.filter(r => r.availability[date] === 'available').length;
}

function AvailBadge({ a }: { a: Availability }) {
  if (a === 'available') return <Badge tone="green">☑ Available</Badge>;
  if (a === 'unavailable') return <Badge tone="red">☐ Not available</Badge>;
  return <Badge tone="grey">Unknown</Badge>;
}

function CarrierChips({ items }: { items: CarrierRecord[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, CarrierRecord[]>();
    items.forEach((r) => {
      const key = `${r.region} · ${r.cluster || 'Cluster not provided'}`;
      map.set(key, [...(map.get(key) ?? []), r]);
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  return <div className="space-y-2">
    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">Available carriers <Badge tone="green">{items.length}</Badge></div>
    {groups.length === 0 ? <p className="text-sm text-slate-500">No carriers marked available on this date.</p> :
      groups.map(([cluster, carriers]) => <details key={cluster} className="rounded-lg border border-slate-200 bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-slate-50">
          <span className="font-medium text-slate-800">{cluster}</span>
          <span className="flex items-center gap-2"><Badge tone="green">{carriers.length} available</Badge><span className="text-xs text-slate-500">View carriers</span></span>
        </summary>
        <div className="border-t border-slate-100 p-3">
          <ul className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto text-xs">{carriers.map(r => <li key={r.carrierNo} className="rounded bg-slate-100 px-2 py-1 font-mono text-slate-800">{r.carrierNo}</li>)}</ul>
        </div>
      </details>)}
  </div>;
}

export default function CarrierDashboard({ data }: { data: CarrierData }) {
  const { records, dates, regions, clusters } = data;
  const dateOptions = dates.map(d => ({ value: d, label: formatDate(d) }));

  // Independent date slicers for each dashboard section
  const [overviewDate, setOverviewDate] = useState<ISODate>(dates[0]);
  const [carriersDate, setCarriersDate] = useState<ISODate>(dates[0]);
  const [regionDate, setRegionDate] = useState<ISODate>(dates[0]);
  const [clusterDate, setClusterDate] = useState<ISODate>(dates[0]);
  const [clusterRegion, setClusterRegion] = useState('all');

  // Vehicle table filters
  const [search, setSearch] = useState('');
  const [fRegion, setFRegion] = useState('all');
  const [fCluster, setFCluster] = useState('all');
  const [fDate, setFDate] = useState('all');
  const [fAvail, setFAvail] = useState('all');
  const [fGps, setFGps] = useState('all');

  const overviewAvailable = useMemo(() => availableCount(records, overviewDate), [records, overviewDate]);
  const carriersAvailable = useMemo(() => records.filter(r => r.availability[carriersDate] === 'available'), [records, carriersDate]);
  const perDate = useMemo(() => dates.map(d => ({ name: formatShort(d), Available: availableCount(records, d), iso: d })), [records, dates]);

  const perRegion = useMemo(() => regions.map(region => {
    const group = records.filter(r => r.region === region);
    return { name: region, Available: availableCount(group, regionDate), total: group.length };
  }), [records, regions, regionDate]);

  const perCluster = useMemo(() => clusters.filter(c => clusterRegion === 'all' || c.region === clusterRegion).map(c => {
    const group = records.filter(r => r.region === c.region && r.cluster === c.cluster);
    return { name: c.cluster, region: c.region, Available: availableCount(group, clusterDate), total: group.length };
  }), [records, clusters, clusterRegion, clusterDate]);

  const gpsValues = useMemo(() => [...new Set(records.map(r => r.gps || '(blank)'))].sort(), [records]);
  const clusterOptions = useMemo(() => [...new Set(clusters.filter(c => fRegion === 'all' || c.region === fRegion).map(c => c.cluster))], [clusters, fRegion]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter(r => {
      if (q && !r.carrierNo.toLowerCase().includes(q)) return false;
      if (fRegion !== 'all' && r.region !== fRegion) return false;
      if (fCluster !== 'all' && r.cluster !== fCluster) return false;
      if (fGps !== 'all' && (r.gps || '(blank)') !== fGps) return false;
      if (fAvail !== 'all') {
        const ds = fDate === 'all' ? dates : [fDate];
        if (!ds.some(d => r.availability[d] === fAvail)) return false;
      }
      return true;
    });
  }, [records, dates, search, fRegion, fCluster, fGps, fAvail, fDate]);

  const columns: Column<CarrierRecord>[] = [
    { key: 'carrier', header: 'Carrier Number', render: r => <span className="font-mono">{r.carrierNo}</span>, sortValue: r => r.carrierNo },
    { key: 'region', header: 'Region', render: r => r.region, sortValue: r => r.region },
    { key: 'cluster', header: 'Cluster', render: r => r.cluster, sortValue: r => r.cluster },
    { key: 'loading', header: 'Loading Date', render: r => r.loadingDate || '—' },
    { key: 'consignor', header: 'Consignor Name', render: r => r.consignor || '—' },
    { key: 'destination', header: 'Destination', render: r => r.destination || '—' },
    { key: 'current', header: 'Current Location', render: r => r.currentLocation || '—' },
    { key: 'position', header: 'Position', render: r => r.position || '—', sortValue: r => r.position },
    ...dates.map<Column<CarrierRecord>>(d => ({ key: 'd' + d, header: formatDate(d), render: r => <AvailBadge a={r.availability[d]} />, sortValue: r => r.availability[d] })),
    { key: 'gps', header: 'GPS Status', render: r => r.gps || '—', sortValue: r => r.gps },
    { key: 'remarks', header: 'Remarks', render: r => r.remarks || '—', className: 'min-w-[10rem]' },
  ];

  const reset = () => { setSearch(''); setFRegion('all'); setFCluster('all'); setFDate('all'); setFAvail('all'); setFGps('all'); };

  return <div>
    <SectionTitle letter="A" title="Availability Overview" description="Total carriers and carriers available on the selected date." />
    <Card actions={<Select label="Overview date" value={overviewDate} onChange={setOverviewDate} options={dateOptions} />}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-2">
        <StatCard label="Total carriers" value={records.length} note="Unique carriers in the workbook" tone="blue" />
        <StatCard label="Available carriers" value={overviewAvailable} note={`☑ on ${formatDate(overviewDate)}`} tone="green" />
      </div>
    </Card>

    <SectionTitle letter="B" title="Date-wise Availability" description="Number of carriers marked available on each workbook date." />
    <Card>
      <MultiBar data={perDate} series={[{ key: 'Available', color: COLORS.available }]} stacked={false} showValues />
      <div className="mt-3 overflow-x-auto"><table className="min-w-full text-sm">
        <thead><tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-600"><th className="py-1.5 pr-4">Date</th><th>Available carriers</th></tr></thead>
        <tbody>{perDate.map(p => <tr key={p.iso} className="border-b border-slate-100"><td className="py-1.5 pr-4">{formatDate(p.iso)}</td><td className="tabular-nums">{p.Available}</td></tr>)}</tbody>
      </table></div>
    </Card>

    <div className="mt-3"><Card title="Available Carriers" subtitle={`Only carriers marked ☑ available on ${formatDate(carriersDate)} are listed.`} actions={<Select label="Carrier availability date" value={carriersDate} onChange={setCarriersDate} options={dateOptions} />}>
      <CarrierChips items={carriersAvailable} />
    </Card></div>

    <SectionTitle letter="C" title="Regional Analysis" description="Available carriers by region for the selected date." />
    <Card actions={<Select label="Regional date" value={regionDate} onChange={setRegionDate} options={dateOptions} />}>
      <MultiBar data={perRegion} series={[{ key: 'Available', color: COLORS.available }]} showValues />
      <div className="mt-3 overflow-x-auto"><table className="min-w-full text-sm">
        <thead><tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-600"><th className="py-1.5 pr-4">Region</th><th className="pr-4">Available today</th><th>Total carriers in future</th></tr></thead>
        <tbody>{perRegion.map(p => <tr key={p.name} className="border-b border-slate-100"><td className="py-1.5 pr-4">{p.name}</td><td className="pr-4 tabular-nums">{p.Available}</td><td className="tabular-nums">{p.total}</td></tr>)}</tbody>
      </table></div>
    </Card>

    <SectionTitle letter="D" title="Cluster Analysis" description="Available carriers for each individual cluster." />
    <Card actions={<>
      <Select label="Region" value={clusterRegion} onChange={setClusterRegion} options={[{ value: 'all', label: 'All regions' }, ...regions.map(r => ({ value: r, label: r }))]} />
      <Select label="Cluster date" value={clusterDate} onChange={setClusterDate} options={dateOptions} />
    </>}>
      {perCluster.length === 0 ? <EmptyNote>No clusters for this region.</EmptyNote> : <>
        <MultiBar horizontal data={perCluster} series={[{ key: 'Available', color: COLORS.available }]} showValues />
        <div className="mt-3 overflow-x-auto"><table className="min-w-full text-sm">
          <thead><tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-600"><th className="py-1.5 pr-4">Cluster</th><th className="pr-4">Region</th><th className="pr-4">Available today</th><th>Total carriers in future</th></tr></thead>
          <tbody>{perCluster.map(p => <tr key={p.region + p.name} className="border-b border-slate-100"><td className="py-1.5 pr-4">{p.name}</td><td className="pr-4">{p.region}</td><td className="pr-4 tabular-nums">{p.Available}</td><td className="tabular-nums">{p.total}</td></tr>)}</tbody>
        </table></div>
      </>}
    </Card>

    <SectionTitle letter="E" title="Vehicle Details" description="Search and filter carriers by region, cluster, date, availability and GPS status." />
    <Card>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Carrier number, e.g. PB11CM8960" />
        <Select label="Region" value={fRegion} onChange={v => { setFRegion(v); setFCluster('all'); }} options={[{ value: 'all', label: 'All regions' }, ...regions.map(r => ({ value: r, label: r }))]} />
        <Select label="Cluster" value={fCluster} onChange={setFCluster} options={[{ value: 'all', label: 'All clusters' }, ...clusterOptions.map(c => ({ value: c, label: c }))]} />
        <Select label="Date" value={fDate} onChange={setFDate} options={[{ value: 'all', label: 'All dates' }, ...dateOptions]} />
        <Select label="Availability" value={fAvail} onChange={setFAvail} options={[{ value: 'all', label: 'Any' }, ...(['available', 'unavailable', 'unknown'] as Availability[]).map(a => ({ value: a, label: a === 'available' ? 'Available' : a === 'unavailable' ? 'Not available' : 'Unknown' }))]} />
        <Select label="GPS status" value={fGps} onChange={setFGps} options={[{ value: 'all', label: 'All' }, ...gpsValues.map(g => ({ value: g, label: g }))]} />
        <button type="button" onClick={reset} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">Clear filters</button>
      </div>
      <ColorKey items={[{ color: COLORS.available, label: '☑ Available' }, { color: COLORS.unavailable, label: '☐ Not available' }, { color: COLORS.unknown, label: 'Unknown (blank / unrecognised)' }]} />
      <div className="mt-3"><DataTable rows={filtered} columns={columns} rowKey={r => r.sourceSheet + r.sourceRow} /></div>
    </Card>

    <NotesPanel notes={data.notes} />
  </div>;
}
