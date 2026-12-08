import type { ClinicGateway } from '../application/ClinicGateway';
import type { Dashboard, Reports, ResourceName, Row, Settings, Slot } from '../domain/types';

export class ApiError extends Error {}

async function http<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${url}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new ApiError(data.message ?? `Error ${res.status}`);
  return data as T;
}

const qs = (q: Record<string, string | undefined>) =>
  '?' + new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1])).toString();

/** Adaptador HTTP del gateway contra la API Express. */
export class HttpClinicGateway implements ClinicGateway {
  list = (r: ResourceName) => http<Row[]>('GET', `/${r}`);
  get = (r: ResourceName, id: string) => http<Row>('GET', `/${r}/${id}`);
  create = (r: ResourceName, data: Record<string, unknown>) => http<Row>('POST', `/${r}`, data);
  update = (r: ResourceName, id: string, data: Record<string, unknown>) => http<Row>('PUT', `/${r}/${id}`, data);
  remove = (r: ResourceName, id: string) => http<void>('DELETE', `/${r}/${id}`);
  dashboard = (q: { from?: string; to?: string }) => http<Dashboard>('GET', `/dashboard${qs(q)}`);
  reports = (q: Record<string, string>) => http<Reports>('GET', `/reports${qs(q)}`);
  slots = (q: { doctorId: string; clinicId: string; date: string; excludeId?: string }) => http<Slot[]>('GET', `/appointments/slots${qs(q)}`);
  closeEncounter = (id: string) => http<Row>('POST', `/encounters/${id}/close`);
  applyTemplate = (id: string, templateId: string) => http<Row>('POST', `/encounters/${id}/apply-template`, { templateId });
  billEncounter = (id: string) => http<Row>('POST', `/encounters/${id}/bill`);
  settings = () => http<Settings>('GET', '/settings');
  saveSettings = (s: Partial<Settings>) => http<Settings>('PUT', '/settings', s);
  clearLogs = () => http<void>('DELETE', '/logs');
}
