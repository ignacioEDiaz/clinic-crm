/** Entidades del dominio clinico. Todas comparten id numerico (string) y marcas de tiempo. */
export interface Entity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export type Gender = 'male' | 'female' | 'other';

export interface Clinic extends Entity {
  name: string;
  email: string;
  phone: string;
  active: boolean;
  specialties: string[];
  address: string;
  city: string;
  country: string;
  postalCode: string;
  mapUrl?: string;
  adminFirstName: string;
  adminLastName: string;
  adminEmail: string;
  adminPhone: string;
}

interface Person extends Entity {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: Gender;
  active: boolean;
  dob?: string;
  address?: string;
  city?: string;
  country?: string;
  postalCode?: string;
}

export interface Doctor extends Person {
  clinicIds: string[];
  specialties: string[];
  experience?: number;
  description?: string;
  qualifications?: string;
}

export interface Patient extends Person {
  clinicIds: string[];
  bloodGroup?: string;
}

export interface Receptionist extends Person {
  clinicId: string;
}

export interface Service extends Entity {
  name: string;
  category: string;
  charges: number;
  telemed: boolean;
  clinicId: string;
  doctorId: string;
  duration: number;
  active: boolean;
  multiple: boolean;
  isPublic: boolean;
}

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface DoctorSession extends Entity {
  doctorId: string;
  clinicId: string;
  days: Weekday[];
  slotMinutes: number;
  morningStart: string;
  morningEnd: string;
  eveningStart?: string;
  eveningEnd?: string;
}

export const APPOINTMENT_STATUSES = ['booked', 'pending', 'checkin', 'checkout', 'cancelled'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export interface Appointment extends Entity {
  clinicId: string;
  doctorId: string;
  patientId: string;
  serviceIds: string[];
  date: string; // YYYY-MM-DD
  start: string; // HH:mm
  end: string; // HH:mm
  status: AppointmentStatus;
  paymentMode: string;
  isFollowUp: boolean;
  description?: string;
  charges: number;
}

export interface FollowUp extends Entity {
  patientId: string;
  doctorId: string;
  clinicId: string;
  encounterId?: string;
  date: string;
  priority: 'routine' | 'urgent' | 'emergency';
  reason: string;
  treatmentChain?: string;
  status: 'pending' | 'completed' | 'cancelled';
}

export interface Prescription {
  name: string;
  frequency: string;
  duration: string;
  instruction?: string;
}

export interface ClinicalData {
  problems: string[];
  observations: string[];
  notes: string[];
  prescriptions: Prescription[];
}

export interface Encounter extends Entity, ClinicalData {
  patientId: string;
  doctorId: string;
  clinicId: string;
  appointmentId?: string;
  date: string;
  description?: string;
  status: 'open' | 'closed';
  bodyChart: { area: string; note: string }[];
}

export interface EncounterTemplate extends Entity, ClinicalData {
  name: string;
}

export interface Tax extends Entity {
  name: string;
  type: 'percent' | 'fixed';
  rate: number;
  clinicId?: string;
  doctorId?: string;
  serviceId?: string;
  active: boolean;
}

export interface BillItem {
  serviceId?: string;
  name: string;
  price: number;
  quantity: number;
  discount: number;
}

export interface AppliedTax {
  name: string;
  amount: number;
}

export interface Bill extends Entity {
  encounterId?: string;
  appointmentId?: string;
  patientId: string;
  doctorId: string;
  clinicId: string;
  date: string;
  items: BillItem[];
  discount: number;
  status: 'paid' | 'unpaid';
  paymentMode?: string;
  subtotal: number;
  taxTotal: number;
  appliedTaxes: AppliedTax[];
  total: number;
}

export interface Holiday extends Entity {
  scope: 'clinic' | 'doctor';
  refId: string;
  from: string;
  to: string;
  reason?: string;
}

export interface ActivityLog extends Entity {
  priority: 'high' | 'medium' | 'low';
  category: string;
  user: string;
  action: string;
  detail: string;
  status: 'success' | 'failed';
}

export interface Settings extends Entity {
  brandName: string;
  currencyPrefix: string;
  currencyPostfix: string;
  countryCode: string;
  showOtherGender: boolean;
  allowEditClosedEncounter: boolean;
  defaultSlotMinutes: number;
  allowSameDayBooking: boolean;
  specialties: string[];
  serviceCategories: string[];
  bloodGroups: string[];
  paymentModes: string[];
}
