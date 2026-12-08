import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ClinicGateway } from '../application/ClinicGateway';
import type { Row, Settings } from '../domain/types';

/** Datos de referencia compartidos (para mostrar nombres en lugar de ids) + utilidades de UI. */
export interface Lookups {
  clinics: Row[];
  doctors: Row[];
  patients: Row[];
  services: Row[];
  templates: Row[];
  settings: Settings;
}

interface Ctx {
  gw: ClinicGateway;
  lk: Lookups;
  ready: boolean;
  reload: () => Promise<void>;
  toast: (msg: string, kind?: 'ok' | 'err') => void;
  money: (n: unknown) => string;
}

const DEFAULT_SETTINGS: Settings = {
  brandName: 'Clinic CRM', currencyPrefix: '$', currencyPostfix: '', countryCode: '+54', showOtherGender: true,
  allowEditClosedEncounter: false, defaultSlotMinutes: 30, allowSameDayBooking: true, specialties: [], serviceCategories: [],
  bloodGroups: [], paymentModes: ['Manual'],
};

const DataCtx = createContext<Ctx | null>(null);

export function DataProvider({ gateway, children }: { gateway: ClinicGateway; children: ReactNode }) {
  const [lk, setLk] = useState<Lookups>({ clinics: [], doctors: [], patients: [], services: [], templates: [], settings: DEFAULT_SETTINGS });
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const reload = useCallback(async () => {
    const [clinics, doctors, patients, services, templates, settings] = await Promise.all([
      gateway.list('clinics'), gateway.list('doctors'), gateway.list('patients'), gateway.list('services'), gateway.list('templates'), gateway.settings(),
    ]);
    setLk({ clinics, doctors, patients, services, templates, settings });
    setReady(true);
  }, [gateway]);

  useEffect(() => {
    let tries = 0;
    const attempt = () =>
      reload().catch(() => {
        if (++tries < 10) window.setTimeout(attempt, 1000);
        else setMsg({ text: 'No se pudo conectar con la API', kind: 'err' });
      });
    void attempt();
  }, [reload]);

  const toast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setMsg({ text, kind });
    window.setTimeout(() => setMsg(null), 3000);
  }, []);

  const value = useMemo<Ctx>(() => {
    const fmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
    return {
      gw: gateway, lk, ready, reload, toast,
      money: (n) => `${lk.settings.currencyPrefix}${fmt.format(Number(n) || 0)}${lk.settings.currencyPostfix}`,
    };
  }, [gateway, lk, ready, reload, toast]);

  return (
    <DataCtx.Provider value={value}>
      {children}
      {msg && <div className={`toast ${msg.kind}`}>{msg.text}</div>}
    </DataCtx.Provider>
  );
}

export function useData(): Ctx {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useData fuera de DataProvider');
  return c;
}

// ===== helpers de presentacion =====
export const personName = (r?: Row): string => (r ? `${String(r.firstName ?? '')} ${String(r.lastName ?? '')}`.trim() : '—');
export const byId = (rows: Row[], id: unknown): Row | undefined => rows.find((r) => r.id === id);
export const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
export const fmtDate = (d: unknown): string => {
  if (!d) return '—';
  const s = String(d);
  const date = new Date(s.length === 10 ? `${s}T12:00:00` : s);
  return Number.isNaN(date.getTime()) ? s : date.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const today = (): string => new Date().toLocaleDateString('sv-SE');

export const lookupName = (lk: Lookups, kind: 'clinic' | 'doctor' | 'patient' | 'service', id: unknown): string => {
  if (kind === 'clinic') return String(byId(lk.clinics, id)?.name ?? '—');
  if (kind === 'service') return String(byId(lk.services, id)?.name ?? '—');
  const r = byId(kind === 'doctor' ? lk.doctors : lk.patients, id);
  return r ? (kind === 'doctor' ? `Dr/a. ${personName(r)}` : personName(r)) : '—';
};

export function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
