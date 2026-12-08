import { DomainError } from './DomainError.js';
import type { AppliedTax, Appointment, BillItem, DoctorSession, Holiday, Tax, Weekday } from './entities.js';

/** Reglas de negocio puras (sin I/O): turnos, solapamientos y totales de facturacion. */

const WEEKDAYS: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export const toHHMM = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export const weekdayOf = (date: string): Weekday => WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()] ?? 'mon';

export interface Slot {
  start: string;
  end: string;
  available: boolean;
}

/** Genera los turnos de un doctor para una fecha segun sus sesiones, marcando ocupados y feriados. */
export function buildSlots(
  date: string,
  sessions: DoctorSession[],
  taken: Pick<Appointment, 'start' | 'end'>[],
  holidays: Holiday[],
): Slot[] {
  if (holidays.some((h) => date >= h.from && date <= h.to)) return [];
  const day = weekdayOf(date);
  const slots: Slot[] = [];
  for (const s of sessions.filter((x) => x.days.includes(day))) {
    const ranges: [string, string][] = [[s.morningStart, s.morningEnd]];
    if (s.eveningStart && s.eveningEnd) ranges.push([s.eveningStart, s.eveningEnd]);
    for (const [from, to] of ranges) {
      for (let t = toMinutes(from); t + s.slotMinutes <= toMinutes(to); t += s.slotMinutes) {
        const slot = { start: toHHMM(t), end: toHHMM(t + s.slotMinutes) };
        slots.push({ ...slot, available: !taken.some((a) => overlaps(a, slot)) });
      }
    }
  }
  return slots.sort((a, b) => a.start.localeCompare(b.start));
}

export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }): boolean =>
  toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end);

/** Una cita no puede pisar otra activa del mismo doctor ni caer en un feriado. */
export function assertAppointmentFits(appt: Appointment, others: Appointment[], holidays: Holiday[]): void {
  if (toMinutes(appt.end) <= toMinutes(appt.start)) throw DomainError.validation('La hora de fin debe ser posterior al inicio');
  if (holidays.some((h) => appt.date >= h.from && appt.date <= h.to))
    throw DomainError.conflict('La fecha elegida es feriado para la clinica o el doctor');
  const clash = others.find(
    (o) => o.id !== appt.id && o.status !== 'cancelled' && o.doctorId === appt.doctorId && o.date === appt.date && overlaps(o, appt),
  );
  if (clash) throw DomainError.conflict(`El doctor ya tiene una cita de ${clash.start} a ${clash.end}`);
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Impuestos que aplican a una factura: activos y cuyo alcance (clinica/doctor/servicio) coincide. */
export function computeBillTotals(
  bill: { items: BillItem[]; discount: number; clinicId: string; doctorId: string },
  taxes: Tax[],
): { subtotal: number; taxTotal: number; appliedTaxes: AppliedTax[]; total: number } {
  if (bill.items.length === 0) throw DomainError.validation('La factura necesita al menos un servicio');
  const lines = bill.items.map((i) => ({ ...i, net: Math.max(0, i.price * i.quantity - i.discount) }));
  const subtotal = round2(lines.reduce((s, l) => s + l.net, 0));
  const base = Math.max(0, subtotal - bill.discount);
  const appliedTaxes: AppliedTax[] = [];
  for (const t of taxes.filter((x) => x.active)) {
    if (t.clinicId && t.clinicId !== bill.clinicId) continue;
    if (t.doctorId && t.doctorId !== bill.doctorId) continue;
    const scoped = t.serviceId ? lines.filter((l) => l.serviceId === t.serviceId) : lines;
    if (scoped.length === 0) continue;
    const scopedBase = t.serviceId ? scoped.reduce((s, l) => s + l.net, 0) : base;
    const amount = t.type === 'percent' ? (scopedBase * t.rate) / 100 : t.rate;
    appliedTaxes.push({ name: t.name, amount: round2(amount) });
  }
  const taxTotal = round2(appliedTaxes.reduce((s, t) => s + t.amount, 0));
  return { subtotal, taxTotal, appliedTaxes, total: round2(base + taxTotal) };
}
