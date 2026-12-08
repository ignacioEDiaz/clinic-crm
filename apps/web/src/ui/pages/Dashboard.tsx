import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Dashboard as Data } from '../../domain/types';
import { Icon, type IconName } from '../components/Icon';
import { Avatar, Badge, PageHead, STATUS_LABEL, Who } from '../components/ui';
import { fmtDate, lookupName, useData } from '../data';

const STATUS_COLOR: Record<string, string> = { booked: 'var(--brand-primary)', checkin: 'var(--info)', checkout: 'var(--success)', pending: 'var(--warning)', cancelled: 'var(--danger)' };

export function Dashboard() {
  const { gw, lk, money } = useData();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<Data | null>(null);

  const load = () => void gw.dashboard({ from, to }).then(setData);
  useEffect(load, [gw]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = data?.totals;
  const kpis: [IconName, string | number, string][] = [
    ['calendar', t?.appointments ?? '—', 'Total de citas'],
    ['users', t?.patients ?? '—', 'Total de pacientes'],
    ['building', t?.clinics ?? '—', 'Total de clinicas'],
    ['steth', t?.doctors ?? '—', 'Total de doctores'],
    ['gear', t?.activeServices ?? '—', 'Servicios activos'],
    ['money', t ? money(t.revenue) : '—', 'Ingresos totales'],
  ];
  const totalStatus = data?.bookingStatus.reduce((s, b) => s + b.count, 0) || 1;

  return (
    <>
      <PageHead crumbs={['Tablero']} title="Indicadores">
        <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="Desde" style={{ width: 150 }} />
        <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} title="Hasta" style={{ width: 150 }} />
        <button className="btn btn-accent" onClick={load}><Icon name="filter" size={16} /> Aplicar filtro</button>
      </PageHead>

      <div className="grid g4">
        {kpis.slice(0, 4).map(([ic, n, l]) => <Kpi key={l} icon={ic} num={n} label={l} />)}
      </div>
      <div className="grid g2" style={{ marginTop: 20 }}>
        {kpis.slice(4).map(([ic, n, l]) => <Kpi key={l} icon={ic} num={n} label={l} />)}
      </div>

      <div className="grid g3" style={{ marginTop: 20 }}>
        <div className="card">
          <div className="card-head"><h5>Proximas citas</h5><Link to="/appointments" className="small">Ver todas</Link></div>
          {data?.upcoming.map((a) => (
            <div key={a.id} className="list-item">
              <Avatar name={lookupName(lk, 'patient', a.patientId)} />
              <div style={{ flex: 1 }}>
                <b>{lookupName(lk, 'patient', a.patientId)}</b>
                <div className="small muted">{fmtDate(a.date)} · {String(a.start)}</div>
                <div className="small">{lookupName(lk, 'clinic', a.clinicId)}</div>
                <div className="small muted">{((a.serviceIds as string[]) ?? []).map((id) => lookupName(lk, 'service', id)).join(', ')} · {lookupName(lk, 'doctor', a.doctorId)}</div>
              </div>
            </div>
          ))}
          {data?.upcoming.length === 0 && <p className="muted">Sin citas proximas</p>}
        </div>
        <div className="card">
          <div className="card-head"><h5>Top doctores</h5><Link to="/doctors" className="small">Ver todos</Link></div>
          {data?.topDoctors.map((d) => (
            <div key={d.doctorId} className="list-item" style={{ alignItems: 'center' }}>
              <Avatar name={lookupName(lk, 'doctor', d.doctorId)} />
              <div style={{ flex: 1 }}><b>{lookupName(lk, 'doctor', d.doctorId)}</b></div>
              <span className="badge primary">{d.count} citas</span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-head"><h5>Estado de reservas</h5></div>
          {data?.bookingStatus.map((b) => (
            <div key={b.status} className="status-row">
              <span style={{ width: 90 }}>{STATUS_LABEL[b.status]}</span>
              <div className="bar"><span style={{ width: `${(b.count / totalStatus) * 100}%`, background: STATUS_COLOR[b.status] }} /></div>
              <span className="small muted" style={{ width: 70, textAlign: 'right' }}>{b.count} ({Math.round((b.count / totalStatus) * 100)}%)</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-head"><h5>Historial de pagos</h5><Link to="/bills" className="small">Ver todo</Link></div>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Paciente</th><th>Fecha y hora</th><th>Doctor</th><th>Clinica</th><th>Servicios</th><th>Cargo</th><th>Medio de pago</th><th>Estado</th></tr></thead>
            <tbody>
              {data?.payments.map((a) => (
                <tr key={a.id}>
                  <td><Who name={lookupName(lk, 'patient', a.patientId)} /></td>
                  <td>{fmtDate(a.date)} {String(a.start)}</td>
                  <td>{lookupName(lk, 'doctor', a.doctorId)}</td>
                  <td>{lookupName(lk, 'clinic', a.clinicId)}</td>
                  <td>{((a.serviceIds as string[]) ?? []).map((id) => lookupName(lk, 'service', id)).join(', ')}</td>
                  <td>{money(a.charges)}</td>
                  <td>{String(a.paymentMode)}</td>
                  <td><Badge status={String(a.status)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

const Kpi = ({ icon, num, label }: { icon: IconName; num: string | number; label: string }) => (
  <div className="card kpi">
    <div className="ico"><Icon name={icon} size={24} /></div>
    <div className="num">{num}</div>
    <div className="lbl">{label}</div>
  </div>
);
