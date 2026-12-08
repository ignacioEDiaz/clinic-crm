import { useEffect, useState, type ReactNode } from 'react';
import type { Reports as Data } from '../../domain/types';
import { Bars, Donut } from '../components/Charts';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/ui';
import { downloadCsv, lookupName, useData } from '../data';
import { clinicOpts, doctorOpts } from '../resources';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function Reports() {
  const { gw, lk, money } = useData();
  const [q, setQ] = useState({ clinicId: '', doctorId: '', month: '', year: String(new Date().getFullYear()) });
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => void gw.reports(q).then(setD), [gw, q]);

  const named = (m: Record<string, number> | undefined, kind: 'clinic' | 'doctor') =>
    Object.entries(m ?? {}).map(([id, value]) => ({ label: lookupName(lk, kind, id), value }));
  const exp = (name: string, rows: { label: string; value: number }[]) => downloadCsv(`${name}.csv`, [['Nombre', 'Valor'], ...rows.map((r) => [r.label, r.value])]);
  const byClinic = named(d?.revenueByClinic, 'clinic');
  const byDoctor = named(d?.revenueByDoctor, 'doctor');
  const apptClinic = named(d?.appointmentsByClinic, 'clinic');
  const apptDoctor = named(d?.appointmentsByDoctor, 'doctor');
  const monthly = Object.entries(d?.revenueByClinicMonth ?? {}).map(([cid, m]) => ({
    name: lookupName(lk, 'clinic', cid),
    values: MONTHS.map((_, i) => m[String(i + 1).padStart(2, '0')] ?? 0),
  }));
  const short = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

  return (
    <>
      <PageHead crumbs={['Finanzas', 'Reportes']} title="Reportes" />
      <div className="card">
        <div className="grid g4">
          <select className="input" value={q.clinicId} onChange={(e) => setQ({ ...q, clinicId: e.target.value })}><option value="">Todas las clinicas</option>{clinicOpts(lk).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select className="input" value={q.doctorId} onChange={(e) => setQ({ ...q, doctorId: e.target.value })}><option value="">Todos los doctores</option>{doctorOpts(lk).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select className="input" value={q.month} onChange={(e) => setQ({ ...q, month: e.target.value })}><option value="">Todos los meses</option>{MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}</select>
          <select className="input" value={q.year} onChange={(e) => setQ({ ...q, year: e.target.value })}>{[0, 1, 2].map((k) => { const y = String(new Date().getFullYear() - k); return <option key={y}>{y}</option>; })}</select>
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)', marginTop: 20 }}>
        <Box title="Ingresos por clinica" onExport={() => exp('ingresos-clinica', byClinic)}><Donut data={byClinic} center={money(byClinic.reduce((s, x) => s + x.value, 0))} /></Box>
        <Box title="Ingresos por mes (detalle)" onExport={() => downloadCsv('ingresos-mes.csv', [['Clinica', ...MONTHS], ...monthly.map((s) => [s.name, ...s.values])])}><Bars labels={MONTHS} series={monthly} format={short} /></Box>
      </div>
      <div className="grid g3" style={{ marginTop: 20 }}>
        <Box title="Ingresos por doctor" onExport={() => exp('ingresos-doctor', byDoctor)}><Bars labels={byDoctor.map((x) => x.label.replace('Dr/a. ', '').split(' ')[0] ?? '')} series={[{ name: 'Ingresos', values: byDoctor.map((x) => x.value) }]} format={short} /></Box>
        <Box title="Citas por clinica" onExport={() => exp('citas-clinica', apptClinic)}><Donut data={apptClinic} /></Box>
        <Box title="Citas por doctor" onExport={() => exp('citas-doctor', apptDoctor)}><Donut data={apptDoctor} /></Box>
      </div>
    </>
  );
}

const Box = ({ title, onExport, children }: { title: string; onExport: () => void; children: ReactNode }) => (
  <div className="card">
    <div className="card-head"><h5>{title}</h5><button className="btn btn-outline btn-sm" onClick={onExport}><Icon name="download" size={14} /> Exportar</button></div>
    {children}
  </div>
);
