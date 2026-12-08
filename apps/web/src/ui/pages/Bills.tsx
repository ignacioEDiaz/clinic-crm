import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Row } from '../../domain/types';
import { Icon } from '../components/Icon';
import { Badge, Field, PageHead, Who } from '../components/ui';
import { byId, fmtDate, lookupName, personName, today, useData } from '../data';
import { clinicOpts, doctorOpts, patientOpts } from '../resources';

interface Item { serviceId?: string; name: string; price: number; quantity: number; discount: number }

/** Alta/edicion de factura con items de servicios; los impuestos y totales los calcula la API. */
export function BillForm() {
  const { id } = useParams();
  const { gw, lk, money, toast } = useData();
  const nav = useNavigate();
  const [f, setF] = useState<Record<string, unknown>>({ date: today(), status: 'unpaid', discount: 0, paymentMode: 'Manual', items: [] });
  const [error, setError] = useState('');
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const items = (f.items as Item[]) ?? [];
  const setItem = (i: number, patch: Partial<Item>) => set('items', items.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  useEffect(() => {
    if (id) void gw.get('bills', id).then(setF);
  }, [gw, id]);

  const services = lk.services.filter((s) => !f.doctorId || s.doctorId === f.doctorId);
  const subtotal = items.reduce((s, i) => s + Math.max(0, Number(i.price) * Number(i.quantity) - Number(i.discount)), 0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const saved = id ? await gw.update('bills', id, f) : await gw.create('bills', f);
      toast('Factura guardada');
      nav(`/bills/view/${saved.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const sel = (k: string, opts: [string, string][], label: string) => (
    <Field label={label} required>
      <select className="input" value={String(f[k] ?? '')} onChange={(e) => set(k, e.target.value)}>
        <option value="">Seleccionar...</option>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  );

  return (
    <>
      <PageHead crumbs={['Facturacion', id ? 'Editar' : 'Nueva']}>
        <button className="btn btn-primary btn-sm" onClick={() => nav(-1)}><Icon name="left" size={15} /> Volver</button>
      </PageHead>
      <form className="card" onSubmit={submit}>
        <div className="card-head"><h5>{id ? `Editar factura #${id}` : 'Agregar factura'}</h5></div>
        {error && <div className="error-box">{error}</div>}
        <div className="grid g3">
          {sel('patientId', patientOpts(lk), 'Paciente')}
          {sel('clinicId', clinicOpts(lk), 'Clinica')}
          {sel('doctorId', doctorOpts(lk), 'Doctor')}
          <Field label="Fecha" required><input className="input" type="date" value={String(f.date ?? '')} onChange={(e) => set('date', e.target.value)} /></Field>
          <Field label="Estado de pago" required>
            <select className="input" value={String(f.status)} onChange={(e) => set('status', e.target.value)}><option value="unpaid">Impaga</option><option value="paid">Pagada</option></select>
          </Field>
          <Field label="Medio de pago">
            <select className="input" value={String(f.paymentMode ?? '')} onChange={(e) => set('paymentMode', e.target.value)}>{lk.settings.paymentModes.map((m) => <option key={m}>{m}</option>)}</select>
          </Field>
        </div>
        <div className="form-section" style={{ marginTop: 20 }}>Servicios</div>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Servicio</th><th style={{ width: 130 }}>Precio</th><th style={{ width: 90 }}>Cant.</th><th style={{ width: 120 }}>Descuento</th><th style={{ width: 120 }}>Total</th><th /></tr></thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i}>
                  <td>
                    <select className="input" value={it.serviceId ?? ''} onChange={(e) => { const s = byId(lk.services, e.target.value); setItem(i, { serviceId: e.target.value, name: String(s?.name ?? ''), price: Number(s?.charges ?? 0) }); }}>
                      <option value="">Seleccionar servicio</option>
                      {services.map((s) => <option key={s.id} value={s.id}>{String(s.name)} · {lookupName(lk, 'doctor', s.doctorId)}</option>)}
                    </select>
                  </td>
                  <td><input className="input" type="number" value={it.price} onChange={(e) => setItem(i, { price: Number(e.target.value) })} /></td>
                  <td><input className="input" type="number" min={1} value={it.quantity} onChange={(e) => setItem(i, { quantity: Number(e.target.value) })} /></td>
                  <td><input className="input" type="number" min={0} value={it.discount} onChange={(e) => setItem(i, { discount: Number(e.target.value) })} /></td>
                  <td>{money(Math.max(0, it.price * it.quantity - it.discount))}</td>
                  <td><button type="button" className="act del" onClick={() => set('items', items.filter((_, k) => k !== i))}><Icon name="trash" size={15} /></button></td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={6} className="empty">Agrega al menos un servicio</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
          <button type="button" className="btn btn-light btn-sm" onClick={() => set('items', [...items, { name: '', price: 0, quantity: 1, discount: 0 }])}><Icon name="plus" size={15} /> Agregar servicio</button>
          <div className="row">
            <span>Subtotal: <b>{money(subtotal)}</b></span>
            <Field label="Descuento general"><input className="input" style={{ width: 120 }} type="number" value={Number(f.discount ?? 0)} onChange={(e) => set('discount', Number(e.target.value))} /></Field>
          </div>
        </div>
        <p className="small muted">Los impuestos se aplican automaticamente segun Finanzas › Impuestos al guardar.</p>
        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => nav(-1)}>Cancelar</button>
          <button className="btn btn-primary"><Icon name="check" size={16} /> Guardar</button>
        </div>
      </form>
    </>
  );
}

export function BillView() {
  const { id } = useParams();
  const { gw, lk, money } = useData();
  const nav = useNavigate();
  const [b, setB] = useState<Row | null>(null);
  useEffect(() => {
    if (id) void gw.get('bills', id).then(setB);
  }, [gw, id]);
  if (!b) return <p className="muted">Cargando...</p>;
  const patient = byId(lk.patients, b.patientId);
  const doctor = byId(lk.doctors, b.doctorId);
  const clinic = byId(lk.clinics, b.clinicId);
  const items = (b.items as Item[]) ?? [];
  return (
    <>
      <PageHead crumbs={['Facturacion', 'Detalle de factura']}>
        <button className="btn btn-primary btn-sm no-print" onClick={() => nav('/bills')}><Icon name="left" size={15} /> Volver</button>
      </PageHead>
      <div className="card">
        <div className="card-head">
          <h5>Detalle de factura</h5>
          <div className="row no-print">
            <button className="btn btn-light btn-sm" onClick={() => nav(`/bills/edit/${b.id}`)}><Icon name="edit" size={15} /> Editar</button>
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}><Icon name="print" size={15} /> Imprimir</button>
          </div>
        </div>
        <div className="row" style={{ gap: 40, marginBottom: 20 }}>
          <div><span className="muted">Factura:</span> <b>#{b.id}</b></div>
          <div><span className="muted">Fecha:</span> <b>{fmtDate(b.date)}</b></div>
          <div><span className="muted">Estado:</span> <Badge status={String(b.status)} /></div>
          <div><span className="muted">Pago:</span> <b>{String(b.paymentMode ?? '—')}</b></div>
        </div>
        <div className="grid g3" style={{ marginBottom: 24 }}>
          <div><div className="form-section">Paciente</div><Who name={personName(patient)} sub={`${String(patient?.email ?? '')} · ${String(patient?.phone ?? '')}`} /></div>
          <div><div className="form-section">Doctor</div><Who name={lookupName(lk, 'doctor', b.doctorId)} sub={String(doctor?.email ?? '')} /></div>
          <div><div className="form-section">Clinica</div><Who name={String(clinic?.name ?? '—')} sub={`${String(clinic?.address ?? '')} · ${String(clinic?.phone ?? '')}`} /></div>
        </div>
        <table className="tbl">
          <thead><tr><th>#</th><th>Servicio</th><th>Precio</th><th>Cant.</th><th>Descuento</th><th>Total</th></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}><td>{i + 1}</td><td>{it.name}</td><td>{money(it.price)}</td><td>{it.quantity}</td><td>{money(it.discount)}</td><td>{money(it.price * it.quantity - it.discount)}</td></tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginLeft: 'auto', maxWidth: 340, marginTop: 20 }}>
          <dl className="kv" style={{ gridTemplateColumns: '1fr auto' }}>
            <dt>Subtotal</dt><dd>{money(b.subtotal)}</dd>
            <dt>Descuento</dt><dd>-{money(b.discount)}</dd>
            {((b.appliedTaxes as { name: string; amount: number }[]) ?? []).map((t) => [<dt key={`n${t.name}`}>{t.name}</dt>, <dd key={`a${t.name}`}>{money(t.amount)}</dd>])}
            <dt><b>Total</b></dt><dd><b style={{ color: 'var(--brand-primary)', fontSize: 18 }}>{money(b.total)}</b></dd>
          </dl>
        </div>
      </div>
    </>
  );
}
