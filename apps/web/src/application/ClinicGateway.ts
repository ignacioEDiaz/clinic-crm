import type { Dashboard, Reports, ResourceName, Row, Settings, Slot } from '../domain/types';

/** Puerto de salida de la UI: la app solo conoce esta interfaz, no HTTP. */
export interface ClinicGateway {
  list(r: ResourceName): Promise<Row[]>;
  get(r: ResourceName, id: string): Promise<Row>;
  create(r: ResourceName, data: Record<string, unknown>): Promise<Row>;
  update(r: ResourceName, id: string, data: Record<string, unknown>): Promise<Row>;
  remove(r: ResourceName, id: string): Promise<void>;
  dashboard(q: { from?: string; to?: string }): Promise<Dashboard>;
  reports(q: Record<string, string>): Promise<Reports>;
  slots(q: { doctorId: string; clinicId: string; date: string; excludeId?: string }): Promise<Slot[]>;
  closeEncounter(id: string): Promise<Row>;
  applyTemplate(id: string, templateId: string): Promise<Row>;
  billEncounter(id: string): Promise<Row>;
  settings(): Promise<Settings>;
  saveSettings(s: Partial<Settings>): Promise<Settings>;
  clearLogs(): Promise<void>;
}
