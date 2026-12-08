/** Modelos que consume la UI (espejo liviano de las entidades de la API). */
export type Row = { id: string; createdAt: string; updatedAt: string } & Record<string, unknown>;

export interface Settings {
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

export interface Slot { start: string; end: string; available: boolean }

export interface Dashboard {
  totals: { appointments: number; patients: number; clinics: number; doctors: number; activeServices: number; revenue: number };
  upcoming: Row[];
  topDoctors: { doctorId: string; count: number }[];
  bookingStatus: { status: string; count: number }[];
  payments: Row[];
}

export interface Reports {
  revenueByClinic: Record<string, number>;
  revenueByClinicMonth: Record<string, Record<string, number>>;
  revenueByDoctor: Record<string, number>;
  appointmentsByClinic: Record<string, number>;
  appointmentsByDoctor: Record<string, number>;
}

export type ResourceName =
  | 'clinics' | 'doctors' | 'patients' | 'receptionists' | 'services' | 'sessions' | 'appointments'
  | 'followups' | 'encounters' | 'templates' | 'taxes' | 'bills' | 'holidays' | 'logs';
