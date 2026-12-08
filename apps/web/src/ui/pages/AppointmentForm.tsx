import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Row, Slot } from '../../domain/types';
import { Icon } from '../components/Icon';
import { Field, PageHead, Pills } from '../components/ui';
import { useData } from '../data';
import { clinicOpts, patientOpts } from '../resources';
import { personName } from '../data';

const STATUSES: [string, string][] = [['booked', 'Reservada'], ['pending', 'Pendiente'], ['checkin', 'Check-in'], ['checkout', 'Check-out'], ['cancelled', 'Cancelada']];

/** Alta/edicion de cita: clinica -> doctor -> servicios, fecha y turnos libres segun sesiones del doctor. */
export function AppointmentForm() {
  const { id } = useParams();
  const { gw, lk, money, toast } = useData();
  const nav = useNavigate();
  const [f, setF] = useState<Row | Record<string, unknown>>({ status: 'booked', paymentMode: 'Manual', serviceIds: [], isFollowUp: false, date: '' });
  const [slots, setSlots] = useState<Slot[]>([]);
  const [error, setError] = useState('');
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (id) void gw.get('appointments', id).then(setF);
  }, [gw, id]);

  const clinicId = String(f.clinicId ?? '');
  const doctorId = String(f.doctorId ?? '');
  const date = String(f.date ?? '');
  const doctors = lk.doctors.filter((d) => !clinicId || ((d.clinicIds as string[]) ?? []).includes(clinicId));
  const services = lk.services.filter((s) => s.doctorId === doctorId && s.active);
  const chosen = services.filter((s) => ((f.serviceIds as string[]) ?? []).includes(s.id));
  const total = chosen.reduce((s, x) => s + Number(x.charges), 0);

  useEffect(() => {
    if (!clinicId || !doctorId || !date) return setSlots([]);
    void gw.slots({ clinicId, doctorId, date, excludeId: id }).then(setSlots);
  }, [gw, clinicId, doctorId, date, id]);

  const currentSlot = useMemo(() => (f.start ? `${String(f.start)}-${String(f.end)}` : ''), [f.start, f.end]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!clinicId || !doctorId || !f.patientId || chosen.length === 0 || !date || !f.start) {
      setError('Completa clinica, doctor, servicios, paciente, fecha y horario');
      return;
    }
    try {
      const data = { ...f, serviceIds: chosen.map((s) => s.id) };
      if (id) await gw.update('appointments', id, data);
      else await gw.create('appointments', data);
      toast('Cita guardada');
      nav('/appointments');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <>
      <PageHead crumbs={['Citas', id ? 'Editar' : 'Nueva']}>
        <button className="btn btn-primary btn-sm" onClick={() => nav(-1)}><Icon name="left" size={15} /> Volver</button>
      </PageHead>
      <form className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(260px,1fr)', alignItems: 'start' }} onSubmit={submit}>
        <div className="card">
          <div className="card-head"><h5>{id ? `Editar cita #${id}` : 'Agregar cita'}</h5></div>
          {error && <div className="error-box">{error}</div>}
          <div className="grid g2">
            <Field label="Clinica" required>
              <select className="input" value={clinicId} onChange={(e) => setF((x) => ({ ...x, clinicId: e.target.value, doctorId: '', serviceIds: [], start: '', end: '' }))}>
                <option value="">Seleccionar clinica</option>
                {clinicOpts(lk).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="Doctor" required>
              <select className="input" value={doctorId} disabled={!clinicId} onChange={(e) => setF((x) => ({ ...x, doctorId: e.target.value, serviceIds: [], start: '', end: '' }))}>
                <option value="">{clinicId ? 'Seleccionar doctor' : 'Primero elegi la clinica'}</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>Dr/a. {personName(d)}</option>)}
              </select>
            </Field>
            <Field label="Servicios" required>
              {doctorId ? <Pills options={services.map((s) => [s.id, `${String(s.name)} (${money(s.charges)})`])} value={(f.serviceIds as string[]) ?? []} onChange={(v) => set('serviceIds', v)} /> : <span className="muted small">Primero elegi el doctor</span>}
            </Field>
            <Field label="Paciente" required>
              <select className="input" value={String(f.patientId ?? '')} onChange={(e) => set('patientId', e.target.value)}>
                <option value="">Seleccionar paciente</option>
                {patientOpts(lk).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="Fecha" required>
              <input className="input" type="date" value={date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value, start: '', end: '' }))} />
            </Field>
            <Field label="Estado" required>
              <select className="input" value={String(f.status)} onChange={(e) => set('status', e.target.value)}>
                {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="Horario disponible" required className="span2">
              {!date || !doctorId ? (
                <span className="muted small">Elegi doctor y fecha para ver los turnos</span>
              ) : slots.length === 0 ? (
                <span className="muted small">No hay turnos para ese dia (sin sesion del doctor o feriado){f.start ? ` · actual: ${String(f.start)}` : ''}</span>
              ) : (
                <div className="slots">
                  {slots.map((s) => {
                    const key = `${s.start}-${s.end}`;
                    return (
                      <button type="button" key={key} disabled={!s.available && key !== currentSlot} className={`slot-btn${key === currentSlot ? ' on' : ''}`} onClick={() => setF((x) => ({ ...x, start: s.start, end: s.end }))}>
                        {s.start}
                      </button>
                    );
                  })}
                </div>
              )}
            </Field>
            <Field label="Medio de pago">
              <select className="input" value={String(f.paymentMode)} onChange={(e) => set('paymentMode', e.target.value)}>
                {lk.settings.paymentModes.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="¿Es una cita de seguimiento?">
              <label className="row" style={{ paddingTop: 8 }}><input type="checkbox" checked={!!f.isFollowUp} onChange={(e) => set('isFollowUp', e.target.checked)} /> Si</label>
            </Field>
            <Field label="Descripcion" className="span2">
              <textarea className="input" value={String(f.description ?? '')} onChange={(e) => set('description', e.target.value)} />
            </Field>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={() => nav(-1)}>Cancelar</button>
            <button className="btn btn-primary"><Icon name="check" size={16} /> Guardar</button>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h5>Resumen</h5></div>
          {chosen.length === 0 ? <p className="muted">No hay servicios seleccionados</p> : chosen.map((s) => (
            <div key={s.id} className="row" style={{ justifyContent: 'space-between', padding: '6px 0' }}><span>{String(s.name)}</span><b>{money(s.charges)}</b></div>
          ))}
          <hr style={{ border: 0, borderTop: '1px solid var(--border)' }} />
          <div className="row" style={{ justifyContent: 'space-between' }}><b>Total</b><b style={{ color: 'var(--brand-primary)' }}>{money(total)}</b></div>
          {f.start ? <p className="small muted">Turno: {date} {String(f.start)} - {String(f.end)}</p> : null}
        </div>
      </form>
    </>
  );
}
