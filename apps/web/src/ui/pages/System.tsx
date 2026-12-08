import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Row, Settings as S } from '../../domain/types';
import { Icon } from '../components/Icon';
import { Badge, Field, Modal, PageHead, Switch, Who } from '../components/ui';
import { downloadCsv, fmtDate, lookupName, personName, useData, byId } from '../data';
import { ResourceList } from './ResourceList';
import { defOf } from '../resources';

/** Registro de actividad: cada alta/edicion/baja de la API queda auditada. */
export function ActivityLogs() {
  const { gw, toast } = useData();
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Row | null>(null);
  const load = () => void gw.list('logs').then(setRows);
  useEffect(load, [gw]); // eslint-disable-line react-hooks/exhaustive-deps

  const cats = [...new Set(rows.map((r) => String(r.category)))];
  const visible = useMemo(() => rows.filter((r) => (!cat || r.category === cat) && `${String(r.action)} ${String(r.detail)}`.toLowerCase().includes(q.toLowerCase())), [rows, cat, q]);
  const shown = visible.slice((page - 1) * 15, page * 15);
  const pages = Math.max(1, Math.ceil(visible.length / 15));

  return (
    <>
      <PageHead crumbs={['Sistema', 'Registro de actividad']} />
      <div className="card">
        <div className="card-head">
          <h5>Registro de actividad</h5>
          <div className="row">
            <button className="btn btn-primary" onClick={() => downloadCsv('logs.csv', [['Fecha', 'Prioridad', 'Categoria', 'Usuario', 'Accion', 'Detalle', 'Estado'], ...visible.map((r) => [String(r.createdAt), String(r.priority), String(r.category), String(r.user), String(r.action), String(r.detail), String(r.status)])])}><Icon name="download" size={16} /> Exportar logs</button>
            <button className="btn btn-accent" onClick={() => window.confirm('¿Borrar todo el registro?') && void gw.clearLogs().then(() => { toast('Registro limpiado'); load(); })}>Reiniciar</button>
          </div>
        </div>
        <div className="toolbar">
          <select className="input" style={{ width: 220 }} value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}><option value="">Todas las categorias</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
          <div className="grow" />
          <div className="search"><Icon name="search" size={16} /><input className="input" placeholder="Buscar..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        </div>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Fecha y hora</th><th>Prioridad</th><th>Categoria</th><th>Usuario</th><th>Accion</th><th>Estado</th><th>Detalle</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(String(r.createdAt)).toLocaleString('es-AR')}</td>
                  <td><Badge status={String(r.priority)} /></td>
                  <td>{String(r.category)}</td>
                  <td><Who name={String(r.user)} sub="Administrador" /></td>
                  <td><b>{String(r.action)}</b><small className="muted" style={{ display: 'block' }}>{String(r.detail)}</small></td>
                  <td><Badge status={String(r.status)} /></td>
                  <td><button className="btn btn-light btn-sm" onClick={() => setDetail(r)}>Ver detalle</button></td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={7} className="empty">Sin actividad registrada</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <span>{visible.length} registros</span>
          <div className="pages">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <button className="on">{page}</button>
            <button disabled={page === pages} onClick={() => setPage(page + 1)}>Siguiente</button>
          </div>
        </div>
      </div>
      {detail && (
        <Modal title="Detalle del evento" onClose={() => setDetail(null)}>
          <dl className="kv">
            {(['createdAt', 'priority', 'category', 'user', 'action', 'detail', 'status'] as const).map((k) => [<dt key={`k${k}`}>{k}</dt>, <dd key={`v${k}`}>{String(detail[k])}</dd>])}
          </dl>
        </Modal>
      )}
    </>
  );
}

const SECTIONS = [['general', 'General'], ['appointment', 'Citas'], ['listings', 'Listados'], ['holidays', 'Feriados'], ['brand', 'Marca']] as const;

export function SettingsPage() {
  const { section = 'general' } = useParams();
  const nav = useNavigate();
  const { gw, lk, toast, reload } = useData();
  const [s, setS] = useState<S>(lk.settings);
  useEffect(() => setS(lk.settings), [lk.settings]);
  const set = <K extends keyof S>(k: K, v: S[K]) => setS((x) => ({ ...x, [k]: v }));
  const save = async () => {
    try {
      await gw.saveSettings(s);
      await reload();
      toast('Configuracion guardada');
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  const list = (k: 'specialties' | 'serviceCategories' | 'bloodGroups' | 'paymentModes', label: string) => (
    <Field label={`${label} (uno por linea)`}><textarea className="input" style={{ minHeight: 160 }} value={s[k].join('\n')} onChange={(e) => set(k, e.target.value.split('\n'))} onBlur={() => set(k, s[k].map((x) => x.trim()).filter(Boolean))} /></Field>
  );
  const toggle = (k: 'showOtherGender' | 'allowEditClosedEncounter' | 'allowSameDayBooking', label: string) => (
    <div className="row" style={{ justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}><span>{label}</span><Switch on={s[k]} onChange={(v) => set(k, v)} /></div>
  );

  return (
    <>
      <PageHead crumbs={['Sistema', 'Configuracion']} />
      <div className="grid" style={{ gridTemplateColumns: '220px minmax(0,1fr)', alignItems: 'start' }}>
        <div className="card" style={{ padding: 12 }}>
          {SECTIONS.map(([k, l]) => <button key={k} className={`nav-item${section === k ? ' active' : ''}`} onClick={() => nav(`/settings/${k}`)}>{l}</button>)}
        </div>
        <div>
          {section === 'holidays' ? (
            <ResourceList def={defOf('holidays')!} />
          ) : (
            <div className="card">
              <div className="card-head"><h5>{SECTIONS.find((x) => x[0] === section)?.[1]}</h5><button className="btn btn-primary" onClick={() => void save()}><Icon name="check" size={16} /> Guardar</button></div>
              {section === 'general' && (
                <div className="grid g3">
                  <Field label="Prefijo de moneda"><input className="input" value={s.currencyPrefix} onChange={(e) => set('currencyPrefix', e.target.value)} /></Field>
                  <Field label="Sufijo de moneda"><input className="input" value={s.currencyPostfix} onChange={(e) => set('currencyPostfix', e.target.value)} /></Field>
                  <Field label="Codigo de pais por defecto"><input className="input" value={s.countryCode} onChange={(e) => set('countryCode', e.target.value)} /></Field>
                  <div className="span2">{toggle('showOtherGender', 'Mostrar opcion de genero "Otro"')}{toggle('allowEditClosedEncounter', 'Permitir editar encuentros cerrados')}</div>
                </div>
              )}
              {section === 'appointment' && (
                <div className="grid g2">
                  <Field label="Duracion de turno por defecto (min)"><input className="input" type="number" value={s.defaultSlotMinutes} onChange={(e) => set('defaultSlotMinutes', Number(e.target.value))} /></Field>
                  <div>{toggle('allowSameDayBooking', 'Permitir reservar en el mismo dia')}</div>
                </div>
              )}
              {section === 'listings' && <div className="grid g4">{list('specialties', 'Especialidades')}{list('serviceCategories', 'Categorias de servicio')}{list('bloodGroups', 'Grupos sanguineos')}{list('paymentModes', 'Medios de pago')}</div>}
              {section === 'brand' && (
                <div className="grid g2">
                  <Field label="Nombre de la marca"><input className="input" value={s.brandName} onChange={(e) => set('brandName', e.target.value)} /></Field>
                  <p className="small muted">Los colores, tipografia y radios se editan en <code>apps/web/src/ui/theme.css</code> (variables <code>--brand-*</code>).</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function PatientProfile() {
  const { id = '' } = useParams();
  const { gw, lk, money } = useData();
  const nav = useNavigate();
  const [data, setData] = useState<{ appts: Row[]; encs: Row[]; bills: Row[] }>({ appts: [], encs: [], bills: [] });
  const [tab, setTab] = useState<'appts' | 'encs' | 'bills'>('appts');
  useEffect(() => {
    void Promise.all([gw.list('appointments'), gw.list('encounters'), gw.list('bills')]).then(([a, e, b]) =>
      setData({ appts: a.filter((x) => x.patientId === id), encs: e.filter((x) => x.patientId === id), bills: b.filter((x) => x.patientId === id) }),
    );
  }, [gw, id]);
  const p = byId(lk.patients, id);
  if (!p) return <p className="muted">Cargando...</p>;
  return (
    <>
      <PageHead crumbs={['Pacientes', 'Perfil']}>
        <button className="btn btn-light btn-sm" onClick={() => nav(`/patients/edit/${id}`)}><Icon name="edit" size={15} /> Editar</button>
        <button className="btn btn-primary btn-sm" onClick={() => nav('/patients')}><Icon name="left" size={15} /> Volver</button>
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(240px,1fr) minmax(0,3fr)', alignItems: 'start' }}>
        <div className="card">
          <Who name={personName(p)} sub={String(p.email)} />
          <dl className="kv" style={{ marginTop: 16 }}>
            <dt>Telefono</dt><dd>{String(p.phone)}</dd>
            <dt>Nacimiento</dt><dd>{fmtDate(p.dob)}</dd>
            <dt>Genero</dt><dd>{{ male: 'Masculino', female: 'Femenino', other: 'Otro' }[String(p.gender)] ?? '—'}</dd>
            <dt>Grupo sang.</dt><dd>{String(p.bloodGroup ?? '—')}</dd>
            <dt>Direccion</dt><dd>{[p.address, p.city, p.country].filter(Boolean).map(String).join(', ') || '—'}</dd>
            <dt>Clinicas</dt><dd>{((p.clinicIds as string[]) ?? []).map((c) => lookupName(lk, 'clinic', c)).join(', ')}</dd>
            <dt>Estado</dt><dd><Badge status={p.active ? 'active' : 'inactive'} /></dd>
          </dl>
        </div>
        <div className="card">
          <div className="tabs">
            <button className={`tab${tab === 'appts' ? ' on' : ''}`} onClick={() => setTab('appts')}>Citas ({data.appts.length})</button>
            <button className={`tab${tab === 'encs' ? ' on' : ''}`} onClick={() => setTab('encs')}>Encuentros ({data.encs.length})</button>
            <button className={`tab${tab === 'bills' ? ' on' : ''}`} onClick={() => setTab('bills')}>Facturas ({data.bills.length})</button>
          </div>
          <table className="tbl">
            {tab === 'appts' && (<><thead><tr><th>Fecha</th><th>Doctor</th><th>Clinica</th><th>Cargos</th><th>Estado</th></tr></thead>
              <tbody>{data.appts.map((a) => <tr key={a.id} onClick={() => nav(`/appointments/edit/${a.id}`)} style={{ cursor: 'pointer' }}><td>{fmtDate(a.date)} {String(a.start)}</td><td>{lookupName(lk, 'doctor', a.doctorId)}</td><td>{lookupName(lk, 'clinic', a.clinicId)}</td><td>{money(a.charges)}</td><td><Badge status={String(a.status)} /></td></tr>)}</tbody></>)}
            {tab === 'encs' && (<><thead><tr><th>#</th><th>Fecha</th><th>Doctor</th><th>Problemas</th><th>Estado</th></tr></thead>
              <tbody>{data.encs.map((e) => <tr key={e.id} onClick={() => nav(`/encounters/dashboard/${e.id}`)} style={{ cursor: 'pointer' }}><td>#{e.id}</td><td>{fmtDate(e.date)}</td><td>{lookupName(lk, 'doctor', e.doctorId)}</td><td>{((e.problems as string[]) ?? []).join(', ') || '—'}</td><td><Badge status={String(e.status)} /></td></tr>)}</tbody></>)}
            {tab === 'bills' && (<><thead><tr><th>#</th><th>Fecha</th><th>Total</th><th>Estado</th></tr></thead>
              <tbody>{data.bills.map((b) => <tr key={b.id} onClick={() => nav(`/bills/view/${b.id}`)} style={{ cursor: 'pointer' }}><td>#{b.id}</td><td>{fmtDate(b.date)}</td><td>{money(b.total)}</td><td><Badge status={String(b.status)} /></td></tr>)}</tbody></>)}
          </table>
        </div>
      </div>
    </>
  );
}

export function Help() {
  return (
    <>
      <PageHead crumbs={['Soporte', 'Ayuda']} />
      <div className="card">
        <h5 style={{ marginBottom: 12 }}>Como usar el panel</h5>
        <ol style={{ lineHeight: 1.9 }}>
          <li>Carga <b>Clinicas</b>, <b>Doctores</b> y sus <b>Sesiones</b> (dias y horarios): de ahi salen los turnos libres.</li>
          <li>Crea <b>Servicios</b> por doctor con su precio; las citas suman los cargos automaticamente.</li>
          <li>Agenda <b>Citas</b> desde la lista o el <b>Calendario</b>. La API impide superposiciones y feriados.</li>
          <li>En cada <b>Encuentro</b> registra problemas, observaciones, notas, recetas y seguimientos; genera la factura con un click.</li>
          <li>Configura <b>Impuestos</b>: se aplican solos en cada factura segun clinica, doctor o servicio.</li>
          <li>Mira <b>Reportes</b> y el <b>Registro de actividad</b> para auditar todo.</li>
        </ol>
      </div>
    </>
  );
}
