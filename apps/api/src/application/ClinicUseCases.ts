import { DomainError } from '../domain/DomainError.js';
import type { Appointment, Bill, DoctorSession, Encounter, EncounterTemplate, Holiday, Service, Settings } from '../domain/entities.js';
import { buildSlots, type Slot } from '../domain/rules.js';
import type { CrudService, Row } from './CrudService.js';
import type { ActivityLogger, Clock, Repository } from './ports/index.js';
import type { Repos, ResourceName } from './resources.js';

const as = <T>(rows: Row[]): T[] => rows as unknown as T[];

/** Casos de uso que cruzan varios recursos: agenda, historia clinica, tablero, reportes y configuracion. */
export class ClinicUseCases {
  constructor(
    private readonly repos: Repos,
    private readonly crud: Record<ResourceName, CrudService>,
    private readonly settingsRepo: Repository<Row>,
    private readonly clock: Clock,
    private readonly logger: ActivityLogger,
  ) {}

  /** Turnos disponibles para un doctor en una clinica y fecha. */
  async availableSlots(q: { doctorId: string; clinicId: string; date: string; excludeId?: string }): Promise<Slot[]> {
    const sessions = as<DoctorSession>(await this.repos.sessions.findAll()).filter((s) => s.doctorId === q.doctorId && s.clinicId === q.clinicId);
    const taken = as<Appointment>(await this.repos.appointments.findAll()).filter(
      (a) => a.doctorId === q.doctorId && a.date === q.date && a.status !== 'cancelled' && a.id !== q.excludeId,
    );
    const holidays = as<Holiday>(await this.repos.holidays.findAll()).filter(
      (h) => (h.scope === 'clinic' && h.refId === q.clinicId) || (h.scope === 'doctor' && h.refId === q.doctorId),
    );
    return buildSlots(q.date, sessions, taken, holidays);
  }

  async closeEncounter(id: string): Promise<Row> {
    const enc = as<Encounter>([await this.crud.encounters.get(id)])[0]!;
    if (enc.status === 'closed') throw DomainError.conflict('El encuentro ya esta cerrado');
    return this.crud.encounters.update(id, { status: 'closed' });
  }

  /** Copia problemas/observaciones/notas/recetas de una plantilla al encuentro (sin duplicar). */
  async applyTemplate(encounterId: string, templateId: string): Promise<Row> {
    const enc = as<Encounter>([await this.crud.encounters.get(encounterId)])[0]!;
    await this.assertEditable(enc);
    const tpl = as<EncounterTemplate>([await this.crud.templates.get(templateId)])[0]!;
    const merge = (a: string[], b: string[]) => [...new Set([...a, ...b])];
    return this.crud.encounters.update(encounterId, {
      problems: merge(enc.problems, tpl.problems),
      observations: merge(enc.observations, tpl.observations),
      notes: merge(enc.notes, tpl.notes),
      prescriptions: [...enc.prescriptions, ...tpl.prescriptions],
    });
  }

  async updateEncounter(id: string, changes: Record<string, unknown>): Promise<Row> {
    const enc = as<Encounter>([await this.crud.encounters.get(id)])[0]!;
    if (!('status' in changes && Object.keys(changes).length === 1)) await this.assertEditable(enc);
    return this.crud.encounters.update(id, changes);
  }

  /** Genera la factura de un encuentro a partir de los servicios de su cita. */
  async billEncounter(id: string): Promise<Row> {
    const enc = as<Encounter>([await this.crud.encounters.get(id)])[0]!;
    const existing = as<Bill>(await this.repos.bills.findAll()).find((b) => b.encounterId === id);
    if (existing) return existing as unknown as Row;
    const appt = enc.appointmentId ? as<Appointment>([await this.crud.appointments.get(enc.appointmentId)])[0] : undefined;
    const services = as<Service>(await this.repos.services.findAll());
    const chosen = appt ? services.filter((s) => appt.serviceIds.includes(s.id)) : services.filter((s) => s.doctorId === enc.doctorId).slice(0, 1);
    if (chosen.length === 0) throw DomainError.validation('No hay servicios para facturar en este encuentro');
    return this.crud.bills.create({
      encounterId: id,
      appointmentId: enc.appointmentId,
      patientId: enc.patientId,
      doctorId: enc.doctorId,
      clinicId: enc.clinicId,
      date: this.clock.now().toISOString().slice(0, 10),
      items: chosen.map((s) => ({ serviceId: s.id, name: s.name, price: s.charges, quantity: 1, discount: 0 })),
    });
  }

  async dashboard(range: { from?: string; to?: string }) {
    const inRange = (d: string) => (!range.from || d >= range.from) && (!range.to || d <= range.to);
    const appts = as<Appointment>(await this.repos.appointments.findAll()).filter((a) => inRange(a.date));
    const bills = as<Bill>(await this.repos.bills.findAll()).filter((b) => inRange(b.date));
    const today = this.clock.now().toISOString().slice(0, 10);
    const statusCount = (s: string) => appts.filter((a) => a.status === s).length;
    const byDoctor = new Map<string, number>();
    for (const a of appts) byDoctor.set(a.doctorId, (byDoctor.get(a.doctorId) ?? 0) + 1);
    return {
      totals: {
        appointments: appts.length,
        patients: (await this.repos.patients.findAll()).length,
        clinics: (await this.repos.clinics.findAll()).length,
        doctors: (await this.repos.doctors.findAll()).length,
        activeServices: as<Service>(await this.repos.services.findAll()).filter((s) => s.active).length,
        revenue: bills.filter((b) => b.status === 'paid').reduce((s, b) => s + b.total, 0),
      },
      upcoming: as<Appointment>(await this.repos.appointments.findAll())
        .filter((a) => a.date >= today && a.status !== 'cancelled')
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
        .slice(0, 6),
      topDoctors: [...byDoctor.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([doctorId, count]) => ({ doctorId, count })),
      bookingStatus: ['booked', 'checkin', 'checkout', 'pending', 'cancelled'].map((status) => ({ status, count: statusCount(status) })),
      payments: [...appts].sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start)).slice(0, 8),
    };
  }

  /** Ingresos (facturas pagas) y cantidad de citas por clinica, doctor y mes. */
  async reports(f: { clinicId?: string; doctorId?: string; month?: string; year: string }) {
    const match = (r: { clinicId: string; doctorId: string; date: string }) =>
      r.date.startsWith(f.year) && (!f.month || r.date.slice(5, 7) === f.month.padStart(2, '0')) && (!f.clinicId || r.clinicId === f.clinicId) && (!f.doctorId || r.doctorId === f.doctorId);
    const bills = as<Bill>(await this.repos.bills.findAll()).filter((b) => b.status === 'paid' && match(b));
    const appts = as<Appointment>(await this.repos.appointments.findAll()).filter(match);
    const sumBy = <T>(rows: T[], key: (r: T) => string, val: (r: T) => number) => {
      const m: Record<string, number> = {};
      for (const r of rows) m[key(r)] = (m[key(r)] ?? 0) + val(r);
      return m;
    };
    const monthly: Record<string, Record<string, number>> = {};
    for (const b of bills) {
      const mth = b.date.slice(5, 7);
      (monthly[b.clinicId] ??= {})[mth] = (monthly[b.clinicId]?.[mth] ?? 0) + b.total;
    }
    return {
      revenueByClinic: sumBy(bills, (b) => b.clinicId, (b) => b.total),
      revenueByClinicMonth: monthly,
      revenueByDoctor: sumBy(bills, (b) => b.doctorId, (b) => b.total),
      appointmentsByClinic: sumBy(appts, (a) => a.clinicId, () => 1),
      appointmentsByDoctor: sumBy(appts, (a) => a.doctorId, () => 1),
    };
  }

  async getSettings(): Promise<Settings> {
    const s = await this.settingsRepo.findById('general');
    if (!s) throw DomainError.notFound('Configuracion', 'general');
    return s as unknown as Settings;
  }

  async updateSettings(changes: Partial<Settings>): Promise<Settings> {
    const current = await this.getSettings();
    const next = { ...current, ...changes, id: 'general', updatedAt: this.clock.now().toISOString() };
    if (!String(next.brandName).trim()) throw DomainError.validation('El nombre de la marca es obligatorio');
    await this.settingsRepo.save(next as unknown as Row);
    await this.logger.log({ action: 'Editar Configuracion', detail: 'General', category: 'Configuracion', priority: 'medium' });
    return next;
  }

  async clearLogs(): Promise<void> {
    await this.repos.logs.clear();
  }

  private async assertEditable(enc: Encounter): Promise<void> {
    if (enc.status === 'closed' && !(await this.getSettings()).allowEditClosedEncounter)
      throw DomainError.conflict('El encuentro esta cerrado; habilita "editar encuentros cerrados" en Configuracion');
  }
}
