import { DomainError } from '../domain/DomainError.js';
import type { Appointment, Bill, Holiday, Service, Tax } from '../domain/entities.js';
import { assertAppointmentFits, computeBillTotals } from '../domain/rules.js';
import { CrudService, type CrudOptions, type Row } from './CrudService.js';
import type { ActivityLogger, Clock, Repository } from './ports/index.js';

export const RESOURCES = [
  'clinics',
  'doctors',
  'patients',
  'receptionists',
  'services',
  'sessions',
  'appointments',
  'followups',
  'encounters',
  'templates',
  'taxes',
  'bills',
  'holidays',
  'logs',
] as const;
export type ResourceName = (typeof RESOURCES)[number];
export type Repos = Record<ResourceName, Repository<Row>>;

const fullName = (r: Row): string => `${String(r.firstName ?? '')} ${String(r.lastName ?? '')}`.trim();
const PERSON = ['firstName', 'lastName', 'email', 'phone', 'gender'];

/** Configuracion de cada recurso: obligatorios, defaults y reglas de negocio que dependen de otros repos. */
export function buildCrudServices(repos: Repos, clock: Clock, logger: ActivityLogger): Record<ResourceName, CrudService> {
  const holidaysFor = async (clinicId: string, doctorId: string): Promise<Holiday[]> =>
    ((await repos.holidays.findAll()) as unknown as Holiday[]).filter(
      (h) => (h.scope === 'clinic' && h.refId === clinicId) || (h.scope === 'doctor' && h.refId === doctorId),
    );

  const inUse = (label: string, checks: [ResourceName, (r: Row) => boolean][]) => async (row: Row) => {
    for (const [res, uses] of checks) {
      if ((await repos[res].findAll()).some(uses))
        throw DomainError.conflict(`No se puede eliminar: ${label} tiene registros asociados en ${res}`);
    }
  };
  const has = (field: string, id: string) => (r: Row) => r[field] === id || (Array.isArray(r[field]) && (r[field] as string[]).includes(id));

  const opts: Record<ResourceName, CrudOptions> = {
    clinics: {
      label: 'Clinica',
      category: 'Clinicas',
      required: ['name', 'email', 'phone', 'address', 'city', 'country'],
      defaults: { active: true, specialties: [] },
      describe: (r) => String(r.name),
      beforeDelete: (r) => inUse('la clinica', [['appointments', has('clinicId', r.id)], ['doctors', has('clinicIds', r.id)]])(r),
    },
    doctors: {
      label: 'Doctor',
      category: 'Usuarios',
      required: [...PERSON, 'clinicIds', 'specialties'],
      defaults: { active: true },
      describe: fullName,
      beforeDelete: (r) => inUse('el doctor', [['appointments', has('doctorId', r.id)], ['encounters', has('doctorId', r.id)]])(r),
    },
    patients: {
      label: 'Paciente',
      category: 'Usuarios',
      required: [...PERSON, 'clinicIds'],
      defaults: { active: true },
      describe: fullName,
      beforeDelete: (r) => inUse('el paciente', [['appointments', has('patientId', r.id)], ['bills', has('patientId', r.id)]])(r),
    },
    receptionists: { label: 'Recepcionista', category: 'Usuarios', required: [...PERSON, 'clinicId'], defaults: { active: true }, describe: fullName },
    services: {
      label: 'Servicio',
      category: 'Clinicas',
      required: ['name', 'category', 'clinicId', 'doctorId'],
      defaults: { active: true, telemed: false, multiple: true, isPublic: true, duration: 30, charges: 0 },
      describe: (r) => String(r.name),
      prepare: (r) => {
        if (Number(r.charges) < 0) throw DomainError.validation('El cargo no puede ser negativo');
        return { ...r, charges: Number(r.charges), duration: Number(r.duration) };
      },
    },
    sessions: {
      label: 'Sesion de doctor',
      category: 'Clinicas',
      required: ['doctorId', 'clinicId', 'days', 'morningStart', 'morningEnd'],
      defaults: { slotMinutes: 30 },
      prepare: (r) => {
        if (String(r.morningEnd) <= String(r.morningStart)) throw DomainError.validation('El horario de fin debe ser posterior al de inicio');
        return { ...r, slotMinutes: Number(r.slotMinutes) };
      },
    },
    appointments: {
      label: 'Cita',
      category: 'Citas',
      required: ['clinicId', 'doctorId', 'patientId', 'serviceIds', 'date', 'start', 'end'],
      defaults: { status: 'booked', paymentMode: 'Manual', isFollowUp: false },
      describe: (r) => `${String(r.date)} ${String(r.start)}`,
      prepare: async (r) => {
        const appt = r as unknown as Appointment;
        const services = (await repos.services.findAll()) as unknown as Service[];
        const charges = appt.serviceIds.reduce((s, id) => s + (services.find((x) => x.id === id)?.charges ?? 0), 0);
        if (appt.status !== 'cancelled') {
          const others = (await repos.appointments.findAll()) as unknown as Appointment[];
          assertAppointmentFits(appt, others, await holidaysFor(appt.clinicId, appt.doctorId));
        }
        return { ...r, charges };
      },
    },
    followups: {
      label: 'Seguimiento',
      category: 'Citas',
      required: ['patientId', 'doctorId', 'clinicId', 'date', 'reason'],
      defaults: { priority: 'routine', status: 'pending' },
    },
    encounters: {
      label: 'Encuentro',
      category: 'Historia clinica',
      required: ['patientId', 'doctorId', 'clinicId', 'date'],
      defaults: { status: 'open', problems: [], observations: [], notes: [], prescriptions: [], bodyChart: [] },
      beforeDelete: (r) => inUse('el encuentro', [['bills', has('encounterId', r.id)]])(r),
    },
    templates: {
      label: 'Plantilla de encuentro',
      category: 'Historia clinica',
      required: ['name'],
      defaults: { problems: [], observations: [], notes: [], prescriptions: [] },
      describe: (r) => String(r.name),
    },
    taxes: {
      label: 'Impuesto',
      category: 'Finanzas',
      required: ['name', 'type', 'rate'],
      defaults: { active: true },
      describe: (r) => String(r.name),
      prepare: (r) => {
        const rate = Number(r.rate);
        if (!(rate >= 0) || (r.type === 'percent' && rate > 100)) throw DomainError.validation('Tasa de impuesto invalida');
        return { ...r, rate };
      },
    },
    bills: {
      label: 'Factura',
      category: 'Finanzas',
      required: ['patientId', 'doctorId', 'clinicId', 'date', 'items'],
      defaults: { discount: 0, status: 'unpaid' },
      describe: (r) => `#${r.id} (${String(r.total)})`,
      prepare: async (r) => {
        const bill = r as unknown as Bill;
        const items = bill.items.map((i) => ({ ...i, price: Number(i.price), quantity: Number(i.quantity) || 1, discount: Number(i.discount) || 0 }));
        const taxes = (await repos.taxes.findAll()) as unknown as Tax[];
        return { ...r, items, discount: Number(bill.discount) || 0, ...computeBillTotals({ ...bill, items, discount: Number(bill.discount) || 0 }, taxes) };
      },
    },
    holidays: {
      label: 'Feriado',
      category: 'Configuracion',
      required: ['scope', 'refId', 'from', 'to'],
      prepare: (r) => {
        if (String(r.to) < String(r.from)) throw DomainError.validation('La fecha "hasta" debe ser posterior a "desde"');
        return r;
      },
    },
    logs: { label: 'Log', category: 'Sistema' },
  };

  const silent: ActivityLogger = { log: async () => {} };
  return Object.fromEntries(
    RESOURCES.map((name) => [name, new CrudService(repos[name], clock, name === 'logs' ? silent : logger, opts[name])]),
  ) as Record<ResourceName, CrudService>;
}
