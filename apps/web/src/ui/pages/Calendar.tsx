import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Row } from '../../domain/types';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/ui';
import { lookupName, today, useData } from '../data';
import { clinicOpts, doctorOpts } from '../resources';

type View = 'month' | 'week' | 'day';
const DOW = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];
const iso = (d: Date) => d.toLocaleDateString('sv-SE');
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const HOURS = Array.from({ length: 12 }, (_, i) => i + 8);

interface Ev { id: string; date: string; start: string; label: string; kind: 'appt' | 'follow'; cancelled: boolean; to: string }

export function Calendar() {
  const { gw, lk } = useData();
  const nav = useNavigate();
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [appts, setAppts] = useState<Row[]>([]);
  const [follows, setFollows] = useState<Row[]>([]);
  const [clinic, setClinic] = useState('');
  const [doctor, setDoctor] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    void gw.list('appointments').then(setAppts);
    void gw.list('followups').then(setFollows);
  }, [gw]);

  const events = useMemo<Ev[]>(() => {
    const ok = (r: Row) => (!clinic || r.clinicId === clinic) && (!doctor || r.doctorId === doctor);
    return [
      ...appts.filter(ok).map((a): Ev => ({
        id: `a${a.id}`, date: String(a.date), start: String(a.start), kind: 'appt', cancelled: a.status === 'cancelled', to: `/appointments/edit/${a.id}`,
        label: `${String(a.start)} ${lookupName(lk, 'doctor', a.doctorId)} - ${lookupName(lk, 'patient', a.patientId)}`,
      })),
      ...follows.filter(ok).map((f): Ev => ({
        id: `f${f.id}`, date: String(f.date), start: '08:00', kind: 'follow', cancelled: f.status === 'cancelled', to: `/followups/edit/${f.id}`,
        label: `Seguimiento: ${lookupName(lk, 'patient', f.patientId)}`,
      })),
    ].sort((a, b) => a.start.localeCompare(b.start));
  }, [appts, follows, lk, clinic, doctor]);

  const on = (d: string) => events.filter((e) => e.date === d);
  const move = (n: number) =>
    setCursor((c) => (view === 'month' ? new Date(c.getFullYear(), c.getMonth() + n, 1) : addDays(c, n * (view === 'week' ? 7 : 1))));
  const title =
    view === 'month' ? cursor.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }) : cursor.toLocaleDateString('es-AR', { dateStyle: 'full' });

  const EvBtn = ({ e }: { e: Ev }) => (
    <button className={`ev${e.kind === 'follow' ? ' follow' : ''}${e.cancelled ? ' cancelled' : ''}`} title={e.label} onClick={() => nav(e.to)}>{e.label}</button>
  );

  const month = () => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = addDays(first, -first.getDay());
    const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    return (
      <div className="cal">
        {DOW.map((d) => <div key={d} className="dow">{d}</div>)}
        {days.map((d) => {
          const k = iso(d);
          const evs = on(k);
          return (
            <div key={k} className={`cell${d.getMonth() !== cursor.getMonth() ? ' out' : ''}${k === today() ? ' today' : ''}`}>
              <div className="daynum">{d.getDate()}</div>
              {evs.slice(0, 3).map((e) => <EvBtn key={e.id} e={e} />)}
              {evs.length > 3 && <button className="ev" style={{ background: 'none', color: 'var(--brand-primary)' }} onClick={() => { setCursor(d); setView('day'); }}>+{evs.length - 3} mas</button>}
            </div>
          );
        })}
      </div>
    );
  };

  const week = () => {
    const start = addDays(cursor, -cursor.getDay());
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    return (
      <div className="week">
        <div className="wh" />
        {days.map((d) => <div key={iso(d)} className="wh">{DOW[d.getDay()]} {d.getDate()}</div>)}
        {HOURS.map((h) => [
          <div key={`h${h}`} className="muted">{h}:00</div>,
          ...days.map((d) => (
            <div key={`${iso(d)}${h}`}>{on(iso(d)).filter((e) => Number(e.start.slice(0, 2)) === h).map((e) => <EvBtn key={e.id} e={e} />)}</div>
          )),
        ])}
      </div>
    );
  };

  const day = () => (
    <div className="timeline">
      {HOURS.map((h) => [
        <div key={`h${h}`} className="hour">{h}:00</div>,
        <div key={`s${h}`} className="slot">{on(iso(cursor)).filter((e) => Number(e.start.slice(0, 2)) === h).map((e) => <EvBtn key={e.id} e={e} />)}</div>,
      ])}
    </div>
  );

  return (
    <>
      <PageHead crumbs={['Calendario']} />
      <div className="card">
        <div className="card-head">
          <h5>Calendario de citas</h5>
          <div className="row">
            <button className="btn btn-accent" onClick={() => nav('/appointments/add')}><Icon name="plus" size={16} /> Agregar cita</button>
            <button className="btn btn-primary" onClick={() => setShowFilters((s) => !s)}><Icon name="filter" size={16} /> Filtros</button>
          </div>
        </div>
        {showFilters && (
          <div className="grid g4" style={{ marginBottom: 16 }}>
            <select className="input" value={clinic} onChange={(e) => setClinic(e.target.value)}><option value="">Clinica: todas</option>{clinicOpts(lk).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <select className="input" value={doctor} onChange={(e) => setDoctor(e.target.value)}><option value="">Doctor: todos</option>{doctorOpts(lk).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
        )}
        <div className="toolbar">
          <button className="btn btn-outline btn-sm" onClick={() => move(-1)} aria-label="Anterior"><Icon name="left" size={15} /></button>
          <button className="btn btn-outline btn-sm" onClick={() => move(1)} aria-label="Siguiente"><Icon name="chevron" size={15} /></button>
          <button className="btn btn-light btn-sm" onClick={() => setCursor(new Date())}>Hoy</button>
          <h5 style={{ textTransform: 'capitalize', margin: '0 12px' }}>{title}</h5>
          <div className="grow" />
          {(['month', 'week', 'day'] as View[]).map((v) => (
            <button key={v} className={`btn btn-sm ${view === v ? 'btn-primary' : 'btn-outline'}`} onClick={() => setView(v)}>{{ month: 'Mes', week: 'Semana', day: 'Dia' }[v]}</button>
          ))}
        </div>
        {view === 'month' ? month() : view === 'week' ? week() : day()}
      </div>
    </>
  );
}
