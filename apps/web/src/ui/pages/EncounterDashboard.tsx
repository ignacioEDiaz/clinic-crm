import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Row } from '../../domain/types';
import { Icon } from '../components/Icon';
import { Badge, Field, PageHead, Who } from '../components/ui';
import { byId, fmtDate, lookupName, personName, useData } from '../data';

interface Rx { name: string; frequency: string; duration: string; instruction?: string }
const AREAS = ['Cabeza', 'Cuello', 'Torax', 'Abdomen', 'Espalda', 'Brazo izq.', 'Brazo der.', 'Pierna izq.', 'Pierna der.', 'Piel'];

/** Ficha del encuentro: datos clinicos, recetas, mapa corporal y seguimientos. */
export function EncounterDashboard() {
  const { id = '' } = useParams();
  const { gw, lk, toast } = useData();
  const nav = useNavigate();
  const [enc, setEnc] = useState<Row | null>(null);
  const [tab, setTab] = useState<'clinical' | 'body' | 'follow'>('clinical');
  const [tpl, setTpl] = useState('');
  const [follows, setFollows] = useState<Row[]>([]);

  const load = useCallback(async () => {
    setEnc(await gw.get('encounters', id));
    setFollows((await gw.list('followups')).filter((f) => f.encounterId === id));
  }, [gw, id]);
  useEffect(() => void load(), [load]);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast(ok);
      await load();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };
  const patch = (data: Record<string, unknown>) => run(() => gw.update('encounters', id, data));

  if (!enc) return <p className="muted">Cargando...</p>;
  const patient = byId(lk.patients, enc.patientId);
  const clinic = byId(lk.clinics, enc.clinicId);
  const closed = enc.status === 'closed';
  const locked = closed && !lk.settings.allowEditClosedEncounter;

  return (
    <>
      <PageHead crumbs={['Encuentros', 'Ficha del encuentro']}>
        <button className="btn btn-primary btn-sm no-print" onClick={() => nav('/encounters')}><Icon name="left" size={15} /> Volver</button>
      </PageHead>
      <div className="card">
        <div className="card-head">
          <h5>Resumen del encuentro #{enc.id} <Badge status={String(enc.status)} /></h5>
          <div className="row no-print">
            <button className="btn btn-light btn-sm" onClick={() => void run(async () => nav(`/bills/view/${(await gw.billEncounter(id)).id}`))}><Icon name="receipt" size={15} /> Factura</button>
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}><Icon name="print" size={15} /> Imprimir</button>
            {!closed && <button className="btn btn-accent btn-sm" onClick={() => window.confirm('¿Cerrar el encuentro?') && void run(() => gw.closeEncounter(id), 'Encuentro cerrado')}><Icon name="lock" size={15} /> Cerrar encuentro</button>}
          </div>
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'minmax(220px,1fr) minmax(0,3fr)', alignItems: 'start' }}>
          <div>
            <div className="form-section">Paciente</div>
            <Who name={personName(patient)} sub={String(patient?.email ?? '')} />
            <dl className="kv" style={{ marginTop: 12 }}>
              <dt>Fecha</dt><dd>{fmtDate(enc.date)}</dd>
              <dt>Grupo sang.</dt><dd>{String(patient?.bloodGroup ?? '—')}</dd>
              <dt>Direccion</dt><dd>{String(patient?.address ?? '—')}</dd>
            </dl>
            <div className="form-section" style={{ marginTop: 18 }}>Clinica</div>
            <Who name={String(clinic?.name ?? '—')} sub={lookupName(lk, 'doctor', enc.doctorId)} />
            <div className="form-section" style={{ marginTop: 18 }}>Descripcion</div>
            <p className="small">{String(enc.description || '—')}</p>
            <div className="form-section no-print" style={{ marginTop: 18 }}>Plantilla de encuentro</div>
            <div className="row no-print">
              <select className="input" value={tpl} onChange={(e) => setTpl(e.target.value)} disabled={locked}>
                <option value="">Seleccionar plantilla</option>
                {lk.templates.map((t) => <option key={t.id} value={t.id}>{String(t.name)}</option>)}
              </select>
              <button className="btn btn-primary btn-sm" disabled={!tpl || locked} onClick={() => void run(() => gw.applyTemplate(id, tpl), 'Plantilla aplicada')}>Aplicar</button>
            </div>
          </div>
          <div>
            <div className="tabs no-print">
              <button className={`tab${tab === 'clinical' ? ' on' : ''}`} onClick={() => setTab('clinical')}><Icon name="clipboard" size={16} /> Datos clinicos</button>
              <button className={`tab${tab === 'body' ? ' on' : ''}`} onClick={() => setTab('body')}><Icon name="user" size={16} /> Mapa corporal</button>
              <button className={`tab${tab === 'follow' ? ' on' : ''}`} onClick={() => setTab('follow')}><Icon name="repeat" size={16} /> Seguimiento</button>
            </div>
            {locked && <div className="error-box">Encuentro cerrado: solo lectura.</div>}
            {tab === 'clinical' && (
              <>
                <div className="grid g3">
                  {(['problems', 'observations', 'notes'] as const).map((k) => (
                    <ListBox key={k} title={{ problems: 'Problemas', observations: 'Observaciones', notes: 'Notas' }[k]} items={(enc[k] as string[]) ?? []} disabled={locked} onChange={(v) => void patch({ [k]: v })} />
                  ))}
                </div>
                <Prescriptions items={(enc.prescriptions as Rx[]) ?? []} disabled={locked} onChange={(v) => void patch({ prescriptions: v })} />
              </>
            )}
            {tab === 'body' && <BodyChart items={(enc.bodyChart as { area: string; note: string }[]) ?? []} disabled={locked} onChange={(v) => void patch({ bodyChart: v })} />}
            {tab === 'follow' && (
              <FollowUps
                rows={follows}
                onCreate={(d) => void run(() => gw.create('followups', { ...d, encounterId: id, patientId: enc.patientId, doctorId: enc.doctorId, clinicId: enc.clinicId }), 'Seguimiento creado')}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function ListBox({ title, items, disabled, onChange }: { title: string; items: string[]; disabled: boolean; onChange: (v: string[]) => void }) {
  const [txt, setTxt] = useState('');
  return (
    <div className="card" style={{ background: 'var(--surface-2)', boxShadow: 'none' }}>
      <h5 style={{ fontSize: 14, marginBottom: 10 }}>{title}</h5>
      {items.map((it, i) => (
        <div key={`${it}${i}`} className="row" style={{ justifyContent: 'space-between', padding: '4px 0', flexWrap: 'nowrap' }}>
          <span className="small">• {it}</span>
          {!disabled && <button className="act del no-print" onClick={() => onChange(items.filter((_, k) => k !== i))}><Icon name="x" size={13} /></button>}
        </div>
      ))}
      {items.length === 0 && <p className="small muted">Sin registros</p>}
      {!disabled && (
        <form className="row no-print" style={{ flexWrap: 'nowrap', marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); if (txt.trim()) { onChange([...items, txt.trim()]); setTxt(''); } }}>
          <input className="input" placeholder="Agregar..." value={txt} onChange={(e) => setTxt(e.target.value)} />
          <button className="btn btn-primary btn-sm"><Icon name="plus" size={14} /></button>
        </form>
      )}
    </div>
  );
}

function Prescriptions({ items, disabled, onChange }: { items: Rx[]; disabled: boolean; onChange: (v: Rx[]) => void }) {
  const empty: Rx = { name: '', frequency: '', duration: '', instruction: '' };
  const [rx, setRx] = useState<Rx>(empty);
  return (
    <div style={{ marginTop: 20 }}>
      <div className="form-section">Recetas</div>
      <table className="tbl">
        <thead><tr><th>Medicamento</th><th>Frecuencia</th><th>Duracion</th><th>Indicaciones</th>{!disabled && <th className="no-print" />}</tr></thead>
        <tbody>
          {items.map((p, i) => (
            <tr key={i}><td>{p.name}</td><td>{p.frequency}</td><td>{p.duration}</td><td>{p.instruction || '—'}</td>
              {!disabled && <td className="no-print"><button className="act del" onClick={() => onChange(items.filter((_, k) => k !== i))}><Icon name="trash" size={14} /></button></td>}</tr>
          ))}
          {items.length === 0 && <tr><td colSpan={5} className="empty">Sin recetas</td></tr>}
        </tbody>
      </table>
      {!disabled && (
        <form className="grid g4 no-print" style={{ marginTop: 12, alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); if (rx.name) { onChange([...items, rx]); setRx(empty); } }}>
          <Field label="Medicamento" required><input className="input" value={rx.name} onChange={(e) => setRx({ ...rx, name: e.target.value })} /></Field>
          <Field label="Frecuencia"><input className="input" value={rx.frequency} onChange={(e) => setRx({ ...rx, frequency: e.target.value })} /></Field>
          <Field label="Duracion"><input className="input" value={rx.duration} onChange={(e) => setRx({ ...rx, duration: e.target.value })} /></Field>
          <button className="btn btn-primary"><Icon name="plus" size={15} /> Agregar receta</button>
        </form>
      )}
    </div>
  );
}

function BodyChart({ items, disabled, onChange }: { items: { area: string; note: string }[]; disabled: boolean; onChange: (v: { area: string; note: string }[]) => void }) {
  const [area, setArea] = useState(AREAS[0] ?? '');
  const [note, setNote] = useState('');
  return (
    <div>
      <div className="checks" style={{ marginBottom: 14 }}>
        {AREAS.map((a) => <span key={a} className={`check-pill${area === a ? ' on' : ''}`} onClick={() => setArea(a)}>{a} {items.filter((i) => i.area === a).length ? `(${items.filter((i) => i.area === a).length})` : ''}</span>)}
      </div>
      {!disabled && (
        <form className="row no-print" style={{ flexWrap: 'nowrap', marginBottom: 14 }} onSubmit={(e) => { e.preventDefault(); if (note.trim()) { onChange([...items, { area, note: note.trim() }]); setNote(''); } }}>
          <input className="input" placeholder={`Hallazgo en ${area}...`} value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn btn-primary"><Icon name="plus" size={15} /> Agregar</button>
        </form>
      )}
      <table className="tbl">
        <thead><tr><th>Zona</th><th>Hallazgo</th>{!disabled && <th className="no-print" />}</tr></thead>
        <tbody>
          {items.map((b, i) => (
            <tr key={i}><td>{b.area}</td><td>{b.note}</td>{!disabled && <td className="no-print"><button className="act del" onClick={() => onChange(items.filter((_, k) => k !== i))}><Icon name="trash" size={14} /></button></td>}</tr>
          ))}
          {items.length === 0 && <tr><td colSpan={3} className="empty">Sin hallazgos registrados</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function FollowUps({ rows, onCreate }: { rows: Row[]; onCreate: (d: Record<string, unknown>) => void }) {
  const [f, setF] = useState({ date: '', priority: 'routine', reason: '' });
  return (
    <div>
      <form className="grid g4 no-print" style={{ alignItems: 'end', marginBottom: 16 }} onSubmit={(e) => { e.preventDefault(); if (f.date && f.reason) { onCreate(f); setF({ date: '', priority: 'routine', reason: '' }); } }}>
        <Field label="Fecha" required><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Prioridad"><select className="input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option value="routine">Rutina</option><option value="urgent">Urgente</option><option value="emergency">Emergencia</option></select></Field>
        <Field label="Motivo" required><input className="input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
        <button className="btn btn-accent"><Icon name="plus" size={15} /> Crear seguimiento</button>
      </form>
      <table className="tbl">
        <thead><tr><th>Fecha</th><th>Prioridad</th><th>Motivo</th><th>Estado</th></tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.id}><td>{fmtDate(r.date)}</td><td><Badge status={String(r.priority)} /></td><td>{String(r.reason)}</td><td><Badge status={String(r.status)} /></td></tr>)}
          {rows.length === 0 && <tr><td colSpan={4} className="empty">Sin seguimientos para este encuentro</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
