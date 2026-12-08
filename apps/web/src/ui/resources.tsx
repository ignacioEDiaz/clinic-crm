import type { ReactNode } from 'react';
import type { ResourceName, Row } from '../domain/types';
import { Badge, Who } from './components/ui';
import { byId, fmtDate, lookupName, personName, today, type Lookups } from './data';

/** Definicion declarativa de cada modulo CRUD: columnas, filtros y formulario. */
export type FieldType = 'text' | 'email' | 'tel' | 'date' | 'time' | 'number' | 'textarea' | 'select' | 'multi' | 'toggle' | 'gender' | 'days' | 'lines';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: (lk: Lookups, form: Record<string, unknown>) => [string, string][];
  section?: string;
  wide?: boolean;
}

export interface ColumnDef {
  label: string;
  render: (r: Row, lk: Lookups, money: (n: unknown) => string) => ReactNode;
  csv?: (r: Row, lk: Lookups) => string | number;
}

export interface FilterDef {
  label: string;
  options: (lk: Lookups) => [string, string][];
  match: (r: Row, value: string) => boolean;
}

export interface ResourceDef {
  name: ResourceName;
  title: string;
  singular: string;
  group: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  search: (r: Row, lk: Lookups) => string;
  filters?: FilterDef[];
  tabs?: { label: string; match: (r: Row) => boolean }[];
  dateField?: string;
  readonly?: boolean;
  /** Ruta propia para alta/edicion (formularios especiales). */
  customForm?: boolean;
  extraActions?: (r: Row) => { icon: 'eye' | 'heart' | 'play' | 'receipt'; title: string; to: string }[];
}

const opt = (rows: Row[], label: (r: Row) => string): [string, string][] => rows.map((r) => [r.id, label(r)]);
export const clinicOpts = (lk: Lookups) => opt(lk.clinics, (r) => String(r.name));
export const doctorOpts = (lk: Lookups) => opt(lk.doctors, (r) => `Dr/a. ${personName(r)}`);
export const patientOpts = (lk: Lookups) => opt(lk.patients, personName);
const list = (xs: string[]): [string, string][] => xs.map((x) => [x, x]);
const statusOpts: [string, string][] = [['true', 'Activo'], ['false', 'Inactivo']];

const ID: ColumnDef = { label: 'ID', render: (r) => `#${r.id}`, csv: (r) => r.id };
const ACTIVE: ColumnDef = { label: 'Estado', render: (r) => <Badge status={r.active ? 'active' : 'inactive'} />, csv: (r) => (r.active ? 'Activo' : 'Inactivo') };
const activeFilter: FilterDef = { label: 'Estado', options: () => statusOpts, match: (r, v) => String(!!r.active) === v };
const clinicFilter = (field: string): FilterDef => ({
  label: 'Clinica', options: clinicOpts, match: (r, v) => r[field] === v || (Array.isArray(r[field]) && (r[field] as string[]).includes(v)),
});
const doctorFilter: FilterDef = { label: 'Doctor', options: doctorOpts, match: (r, v) => r.doctorId === v };

const personFields = (extra: FieldDef[]): FieldDef[] => [
  { name: 'firstName', label: 'Nombre', type: 'text', required: true, section: 'Informacion basica' },
  { name: 'lastName', label: 'Apellido', type: 'text', required: true },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'phone', label: 'Telefono', type: 'tel', required: true },
  { name: 'dob', label: 'Fecha de nacimiento', type: 'date' },
  ...extra,
  { name: 'active', label: 'Activo', type: 'toggle' },
  { name: 'gender', label: 'Genero', type: 'gender', required: true },
  { name: 'address', label: 'Direccion', type: 'text', section: 'Otra informacion', wide: true },
  { name: 'city', label: 'Ciudad', type: 'text' },
  { name: 'country', label: 'Pais', type: 'text' },
  { name: 'postalCode', label: 'Codigo postal', type: 'text' },
];

const visitWho = (r: Row, lk: Lookups) => (
  <Who name={lookupName(lk, 'patient', r.patientId)} lines={[['Doctor', lookupName(lk, 'doctor', r.doctorId)], ['Clinica', lookupName(lk, 'clinic', r.clinicId)]]} />
);
const visitSearch = (r: Row, lk: Lookups) => [lookupName(lk, 'patient', r.patientId), lookupName(lk, 'doctor', r.doctorId), lookupName(lk, 'clinic', r.clinicId)].join(' ');
const clinicsCell = (r: Row, lk: Lookups) => ((r.clinicIds as string[]) ?? []).map((id) => <span key={id} className="tag">{lookupName(lk, 'clinic', id)}</span>);

export const RESOURCE_DEFS: ResourceDef[] = [
  {
    name: 'appointments', title: 'Citas', singular: 'Cita', group: 'Citas', customForm: true, dateField: 'date',
    tabs: [
      { label: 'Proximas', match: (r) => String(r.date) >= today() },
      { label: 'Pasadas', match: (r) => String(r.date) < today() },
      { label: 'Todas', match: () => true },
    ],
    filters: [clinicFilter('clinicId'), doctorFilter, { label: 'Estado', options: () => [['booked', 'Reservada'], ['pending', 'Pendiente'], ['checkin', 'Check-in'], ['checkout', 'Check-out'], ['cancelled', 'Cancelada']], match: (r, v) => r.status === v }],
    columns: [
      { label: 'Detalle de la cita', render: visitWho, csv: (r, lk) => visitSearch(r, lk) },
      { label: 'Fecha y hora', render: (r) => (<div>{fmtDate(r.date)}<small className="muted" style={{ display: 'block' }}>{String(r.start)} - {String(r.end)}</small></div>), csv: (r) => `${String(r.date)} ${String(r.start)}` },
      { label: 'Servicios', render: (r, lk) => ((r.serviceIds as string[]) ?? []).map((id) => lookupName(lk, 'service', id)).join(', '), csv: (r, lk) => ((r.serviceIds as string[]) ?? []).map((id) => lookupName(lk, 'service', id)).join(' / ') },
      { label: 'Cargos', render: (r, _lk, money) => money(r.charges), csv: (r) => Number(r.charges) },
      { label: 'Medio de pago', render: (r) => String(r.paymentMode ?? '—'), csv: (r) => String(r.paymentMode) },
      { label: 'Estado', render: (r) => <Badge status={String(r.status)} />, csv: (r) => String(r.status) },
    ],
    fields: [],
    search: visitSearch,
  },
  {
    name: 'followups', title: 'Seguimientos', singular: 'Seguimiento', group: 'Citas', dateField: 'date',
    tabs: [{ label: 'Proximos', match: (r) => String(r.date) >= today() }, { label: 'Todos', match: () => true }],
    filters: [{ label: 'Prioridad', options: () => [['routine', 'Rutina'], ['urgent', 'Urgente'], ['emergency', 'Emergencia']], match: (r, v) => r.priority === v }],
    columns: [
      { label: 'Detalle', render: visitWho, csv: visitSearch },
      { label: 'Fecha', render: (r) => fmtDate(r.date), csv: (r) => String(r.date) },
      { label: 'Prioridad', render: (r) => <Badge status={String(r.priority)} />, csv: (r) => String(r.priority) },
      { label: 'Motivo', render: (r) => String(r.reason), csv: (r) => String(r.reason) },
      { label: 'Cadena de tratamiento', render: (r) => String(r.treatmentChain || '—') },
      { label: 'Estado', render: (r) => <Badge status={String(r.status)} />, csv: (r) => String(r.status) },
    ],
    fields: [
      { name: 'patientId', label: 'Paciente', type: 'select', required: true, options: patientOpts },
      { name: 'doctorId', label: 'Doctor', type: 'select', required: true, options: doctorOpts },
      { name: 'clinicId', label: 'Clinica', type: 'select', required: true, options: clinicOpts },
      { name: 'date', label: 'Fecha', type: 'date', required: true },
      { name: 'priority', label: 'Prioridad', type: 'select', required: true, options: () => [['routine', 'Rutina'], ['urgent', 'Urgente'], ['emergency', 'Emergencia']] },
      { name: 'status', label: 'Estado', type: 'select', required: true, options: () => [['pending', 'Pendiente'], ['completed', 'Completado'], ['cancelled', 'Cancelado']] },
      { name: 'reason', label: 'Motivo', type: 'textarea', required: true, wide: true },
      { name: 'treatmentChain', label: 'Cadena de tratamiento', type: 'text', wide: true },
    ],
    search: (r, lk) => `${visitSearch(r, lk)} ${String(r.reason)}`,
  },
  {
    name: 'encounters', title: 'Encuentros', singular: 'Encuentro', group: 'Encuentros', dateField: 'date',
    filters: [{ label: 'Estado', options: () => [['open', 'Abierto'], ['closed', 'Cerrado']], match: (r, v) => r.status === v }, clinicFilter('clinicId'), doctorFilter],
    columns: [
      ID,
      { label: 'Detalle del encuentro', render: visitWho, csv: visitSearch },
      { label: 'Fecha', render: (r) => fmtDate(r.date), csv: (r) => String(r.date) },
      { label: 'Estado', render: (r) => <Badge status={String(r.status)} />, csv: (r) => String(r.status) },
    ],
    fields: [
      { name: 'patientId', label: 'Paciente', type: 'select', required: true, options: patientOpts },
      { name: 'clinicId', label: 'Clinica', type: 'select', required: true, options: clinicOpts },
      { name: 'doctorId', label: 'Doctor', type: 'select', required: true, options: doctorOpts },
      { name: 'date', label: 'Fecha', type: 'date', required: true },
      { name: 'description', label: 'Descripcion', type: 'textarea', wide: true },
    ],
    search: visitSearch,
    extraActions: (r) => [{ icon: 'heart', title: 'Abrir encuentro', to: `/encounters/dashboard/${r.id}` }],
  },
  {
    name: 'templates', title: 'Plantillas de encuentro', singular: 'Plantilla', group: 'Encuentros',
    columns: [ID, { label: 'Nombre de la plantilla', render: (r) => <b>{String(r.name)}</b>, csv: (r) => String(r.name) }, { label: 'Contenido', render: (r) => `${(r.problems as string[]).length} problemas · ${(r.observations as string[]).length} observaciones · ${(r.prescriptions as unknown[]).length} recetas` }],
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true, wide: true },
      { name: 'problems', label: 'Problemas (uno por linea)', type: 'lines' },
      { name: 'observations', label: 'Observaciones (una por linea)', type: 'lines' },
      { name: 'notes', label: 'Notas (una por linea)', type: 'lines', wide: true },
    ],
    search: (r) => String(r.name),
  },
  {
    name: 'patients', title: 'Pacientes', singular: 'Paciente', group: 'Usuarios', dateField: 'createdAt',
    filters: [clinicFilter('clinicIds'), activeFilter],
    columns: [
      ID,
      { label: 'Paciente', render: (r) => <Who name={personName(r)} sub={String(r.email)} />, csv: (r) => personName(r) },
      { label: 'Clinica', render: clinicsCell, csv: (r, lk) => ((r.clinicIds as string[]) ?? []).map((id) => lookupName(lk, 'clinic', id)).join(' / ') },
      { label: 'Telefono', render: (r) => String(r.phone), csv: (r) => String(r.phone) },
      { label: 'Alta', render: (r) => fmtDate(r.createdAt), csv: (r) => String(r.createdAt).slice(0, 10) },
      ACTIVE,
    ],
    fields: personFields([
      { name: 'clinicIds', label: 'Clinicas', type: 'multi', required: true, options: clinicOpts },
      { name: 'bloodGroup', label: 'Grupo sanguineo', type: 'select', options: (lk) => list(lk.settings.bloodGroups) },
    ]),
    search: (r) => `${personName(r)} ${String(r.email)} ${String(r.phone)}`,
    extraActions: (r) => [{ icon: 'eye', title: 'Perfil', to: `/patients/profile/${r.id}` }],
  },
  {
    name: 'doctors', title: 'Doctores', singular: 'Doctor', group: 'Usuarios',
    filters: [clinicFilter('clinicIds'), { label: 'Especialidad', options: (lk) => list(lk.settings.specialties), match: (r, v) => ((r.specialties as string[]) ?? []).includes(v) }, activeFilter],
    columns: [
      ID,
      { label: 'Doctor', render: (r) => <Who name={`Dr/a. ${personName(r)}`} sub={String(r.email)} />, csv: (r) => personName(r) },
      { label: 'Clinica', render: clinicsCell },
      { label: 'Telefono', render: (r) => String(r.phone), csv: (r) => String(r.phone) },
      { label: 'Especialidad', render: (r) => ((r.specialties as string[]) ?? []).map((s) => <span key={s} className="tag">{s}</span>), csv: (r) => ((r.specialties as string[]) ?? []).join(' / ') },
      ACTIVE,
    ],
    fields: personFields([
      { name: 'clinicIds', label: 'Clinicas', type: 'multi', required: true, options: clinicOpts },
      { name: 'specialties', label: 'Especialidades', type: 'multi', required: true, options: (lk) => list(lk.settings.specialties) },
      { name: 'experience', label: 'Experiencia (anios)', type: 'number' },
      { name: 'qualifications', label: 'Titulos / calificaciones', type: 'text' },
      { name: 'description', label: 'Descripcion', type: 'textarea', wide: true },
    ]),
    search: (r) => `${personName(r)} ${String(r.email)} ${((r.specialties as string[]) ?? []).join(' ')}`,
  },
  {
    name: 'receptionists', title: 'Recepcionistas', singular: 'Recepcionista', group: 'Usuarios',
    filters: [clinicFilter('clinicId'), activeFilter],
    columns: [
      ID,
      { label: 'Recepcionista', render: (r) => <Who name={personName(r)} sub={String(r.email)} />, csv: (r) => personName(r) },
      { label: 'Clinica', render: (r, lk) => lookupName(lk, 'clinic', r.clinicId), csv: (r, lk) => lookupName(lk, 'clinic', r.clinicId) },
      { label: 'Telefono', render: (r) => String(r.phone), csv: (r) => String(r.phone) },
      ACTIVE,
    ],
    fields: personFields([{ name: 'clinicId', label: 'Clinica', type: 'select', required: true, options: clinicOpts }]),
    search: (r) => `${personName(r)} ${String(r.email)}`,
  },
  {
    name: 'clinics', title: 'Clinicas', singular: 'Clinica', group: 'Clinica',
    filters: [activeFilter],
    columns: [
      ID,
      { label: 'Clinica', render: (r) => <Who name={String(r.name)} sub={String(r.email)} />, csv: (r) => String(r.name) },
      { label: 'Admin de la clinica', render: (r) => <Who name={`${String(r.adminFirstName)} ${String(r.adminLastName)}`} sub={String(r.adminEmail)} /> },
      { label: 'Telefono', render: (r) => String(r.phone), csv: (r) => String(r.phone) },
      { label: 'Especialidad', render: (r) => ((r.specialties as string[]) ?? []).map((s) => <span key={s} className="tag">{s}</span>) },
      { label: 'Direccion', render: (r) => `${String(r.address)}, ${String(r.city)}, ${String(r.country)}`, csv: (r) => `${String(r.address)}, ${String(r.city)}` },
      ACTIVE,
    ],
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true, section: 'Informacion basica' },
      { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'phone', label: 'Telefono', type: 'tel', required: true },
      { name: 'active', label: 'Activa', type: 'toggle' },
      { name: 'specialties', label: 'Especialidades', type: 'multi', required: true, options: (lk) => list(lk.settings.specialties), wide: true },
      { name: 'address', label: 'Direccion', type: 'text', required: true, wide: true },
      { name: 'country', label: 'Pais', type: 'text', required: true },
      { name: 'city', label: 'Ciudad', type: 'text', required: true },
      { name: 'postalCode', label: 'Codigo postal', type: 'text' },
      { name: 'mapUrl', label: 'URL de Google Maps', type: 'text' },
      { name: 'adminFirstName', label: 'Nombre', type: 'text', section: 'Administrador de la clinica' },
      { name: 'adminLastName', label: 'Apellido', type: 'text' },
      { name: 'adminEmail', label: 'Email', type: 'email' },
      { name: 'adminPhone', label: 'Telefono', type: 'tel' },
    ],
    search: (r) => `${String(r.name)} ${String(r.email)} ${String(r.city)}`,
  },
  {
    name: 'services', title: 'Servicios', singular: 'Servicio', group: 'Clinica',
    filters: [clinicFilter('clinicId'), doctorFilter, { label: 'Categoria', options: (lk) => list(lk.settings.serviceCategories), match: (r, v) => r.category === v }, activeFilter],
    columns: [
      ID,
      { label: 'Servicio', render: (r) => <Who name={String(r.name)} sub={`Servicio ID: ${r.id}`} />, csv: (r) => String(r.name) },
      { label: 'Clinica y doctor', render: (r, lk) => <Who name={lookupName(lk, 'doctor', r.doctorId)} sub={lookupName(lk, 'clinic', r.clinicId)} />, csv: (r, lk) => lookupName(lk, 'doctor', r.doctorId) },
      { label: 'Cargo', render: (r, _lk, money) => money(r.charges), csv: (r) => Number(r.charges) },
      { label: 'Duracion', render: (r) => `${String(r.duration)} min`, csv: (r) => Number(r.duration) },
      { label: 'Categoria', render: (r) => <span className="tag">{String(r.category)}</span>, csv: (r) => String(r.category) },
      ACTIVE,
    ],
    fields: [
      { name: 'category', label: 'Categoria', type: 'select', required: true, options: (lk) => list(lk.settings.serviceCategories) },
      { name: 'name', label: 'Nombre del servicio', type: 'text', required: true },
      { name: 'charges', label: 'Cargo', type: 'number', required: true },
      { name: 'duration', label: 'Duracion (min)', type: 'number' },
      { name: 'clinicId', label: 'Clinica', type: 'select', required: true, options: clinicOpts },
      { name: 'doctorId', label: 'Doctor', type: 'select', required: true, options: doctorOpts },
      { name: 'telemed', label: 'Telemedicina', type: 'toggle' },
      { name: 'active', label: 'Activo', type: 'toggle' },
      { name: 'multiple', label: 'Permitir seleccion multiple al reservar', type: 'toggle' },
      { name: 'isPublic', label: 'Servicio publico', type: 'toggle' },
    ],
    search: (r) => `${String(r.name)} ${String(r.category)}`,
  },
  {
    name: 'sessions', title: 'Sesiones de doctores', singular: 'Sesion', group: 'Clinica',
    filters: [clinicFilter('clinicId'), doctorFilter],
    columns: [
      ID,
      { label: 'Doctor', render: (r, lk) => <Who name={lookupName(lk, 'doctor', r.doctorId)} />, csv: (r, lk) => lookupName(lk, 'doctor', r.doctorId) },
      { label: 'Clinica', render: (r, lk) => lookupName(lk, 'clinic', r.clinicId), csv: (r, lk) => lookupName(lk, 'clinic', r.clinicId) },
      { label: 'Dias', render: (r) => ((r.days as string[]) ?? []).map((d) => <span key={d} className="tag">{DAY_LABEL[d]}</span>), csv: (r) => ((r.days as string[]) ?? []).join(' ') },
      { label: 'Horario', render: (r) => `${String(r.morningStart)}-${String(r.morningEnd)}${r.eveningStart ? ` / ${String(r.eveningStart)}-${String(r.eveningEnd)}` : ''}` },
      { label: 'Turno', render: (r) => `${String(r.slotMinutes)} min`, csv: (r) => Number(r.slotMinutes) },
    ],
    fields: [
      { name: 'doctorId', label: 'Doctor', type: 'select', required: true, options: doctorOpts },
      { name: 'clinicId', label: 'Clinica', type: 'select', required: true, options: clinicOpts },
      { name: 'days', label: 'Dias de atencion', type: 'days', required: true, wide: true },
      { name: 'slotMinutes', label: 'Duracion del turno (min)', type: 'number', required: true },
      { name: 'morningStart', label: 'Manana: desde', type: 'time', required: true },
      { name: 'morningEnd', label: 'Manana: hasta', type: 'time', required: true },
      { name: 'eveningStart', label: 'Tarde: desde', type: 'time' },
      { name: 'eveningEnd', label: 'Tarde: hasta', type: 'time' },
    ],
    search: (r, lk) => `${lookupName(lk, 'doctor', r.doctorId)} ${lookupName(lk, 'clinic', r.clinicId)}`,
  },
  {
    name: 'taxes', title: 'Impuestos', singular: 'Impuesto', group: 'Finanzas',
    filters: [activeFilter],
    columns: [
      ID,
      { label: 'Nombre', render: (r) => <b>{String(r.name)}</b>, csv: (r) => String(r.name) },
      { label: 'Tasa', render: (r, _lk, money) => (r.type === 'percent' ? `${String(r.rate)}%` : money(r.rate)), csv: (r) => `${String(r.rate)}${r.type === 'percent' ? '%' : ''}` },
      { label: 'Clinica', render: (r, lk) => (r.clinicId ? lookupName(lk, 'clinic', r.clinicId) : 'Todas') },
      { label: 'Doctor', render: (r, lk) => (r.doctorId ? lookupName(lk, 'doctor', r.doctorId) : 'Todos') },
      { label: 'Servicio', render: (r, lk) => (r.serviceId ? lookupName(lk, 'service', r.serviceId) : 'Todos') },
      ACTIVE,
    ],
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true },
      { name: 'type', label: 'Tipo', type: 'select', required: true, options: () => [['percent', 'Porcentaje'], ['fixed', 'Monto fijo']] },
      { name: 'rate', label: 'Tasa', type: 'number', required: true },
      { name: 'active', label: 'Activo', type: 'toggle' },
      { name: 'clinicId', label: 'Clinica (vacio = todas)', type: 'select', options: clinicOpts },
      { name: 'doctorId', label: 'Doctor (vacio = todos)', type: 'select', options: doctorOpts },
      { name: 'serviceId', label: 'Servicio (vacio = todos)', type: 'select', options: (lk) => opt(lk.services, (s) => `${String(s.name)} · ${lookupName(lk, 'doctor', s.doctorId)}`) },
    ],
    search: (r) => String(r.name),
  },
  {
    name: 'bills', title: 'Facturacion', singular: 'Factura', group: 'Finanzas', customForm: true, dateField: 'date',
    filters: [{ label: 'Estado', options: () => [['paid', 'Pagada'], ['unpaid', 'Impaga']], match: (r, v) => r.status === v }, clinicFilter('clinicId'), doctorFilter],
    columns: [
      { label: 'Factura', render: (r) => `#${r.id}`, csv: (r) => r.id },
      { label: 'Detalle', render: visitWho, csv: visitSearch },
      { label: 'Fecha', render: (r) => fmtDate(r.date), csv: (r) => String(r.date) },
      { label: 'Servicios', render: (r) => ((r.items as { name: string }[]) ?? []).map((i) => i.name).join(', ') },
      { label: 'Importe', render: (r, _lk, money) => (<div className="small">Subtotal: {money(r.subtotal)}<br />Desc.: {money(r.discount)} · Imp.: {money(r.taxTotal)}<br /><b>Total: {money(r.total)}</b></div>), csv: (r) => Number(r.total) },
      { label: 'Estado', render: (r) => <Badge status={String(r.status)} />, csv: (r) => String(r.status) },
    ],
    fields: [],
    search: visitSearch,
    extraActions: (r) => [{ icon: 'eye', title: 'Ver factura', to: `/bills/view/${r.id}` }, ...(r.encounterId ? [{ icon: 'heart' as const, title: 'Ir al encuentro', to: `/encounters/dashboard/${String(r.encounterId)}` }] : [])],
  },
  {
    name: 'holidays', title: 'Feriados', singular: 'Feriado', group: 'Configuracion',
    columns: [
      ID,
      { label: 'Aplica a', render: (r, lk) => (r.scope === 'clinic' ? `Clinica: ${lookupName(lk, 'clinic', r.refId)}` : lookupName(lk, 'doctor', r.refId)) },
      { label: 'Desde', render: (r) => fmtDate(r.from), csv: (r) => String(r.from) },
      { label: 'Hasta', render: (r) => fmtDate(r.to), csv: (r) => String(r.to) },
      { label: 'Motivo', render: (r) => String(r.reason ?? '—') },
    ],
    fields: [
      { name: 'scope', label: 'Aplica a', type: 'select', required: true, options: () => [['clinic', 'Clinica'], ['doctor', 'Doctor']] },
      { name: 'refId', label: 'Clinica o doctor', type: 'select', required: true, options: (lk, f) => (f.scope === 'doctor' ? doctorOpts(lk) : clinicOpts(lk)) },
      { name: 'from', label: 'Desde', type: 'date', required: true },
      { name: 'to', label: 'Hasta', type: 'date', required: true },
      { name: 'reason', label: 'Motivo', type: 'text', wide: true },
    ],
    search: (r) => String(r.reason ?? ''),
  },
];

export const DAY_LABEL: Record<string, string> = { mon: 'Lun', tue: 'Mar', wed: 'Mie', thu: 'Jue', fri: 'Vie', sat: 'Sab', sun: 'Dom' };
export const defOf = (name: string): ResourceDef | undefined => RESOURCE_DEFS.find((d) => d.name === name);
export { byId };
