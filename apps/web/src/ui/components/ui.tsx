import type { ReactNode } from 'react';
import { initials } from '../data';
import { Icon } from './Icon';

export function PageHead({ crumbs, title, children }: { crumbs: string[]; title?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <div className="crumbs">
          <span>Inicio</span>
          {crumbs.map((c, i) => (
            <span key={i} className="row" style={{ gap: 8 }}>
              <span>»</span>
              {i === crumbs.length - 1 ? <b>{c}</b> : <span>{c}</span>}
            </span>
          ))}
        </div>
        {title && <h4>{title}</h4>}
      </div>
      <div className="row">{children}</div>
    </div>
  );
}

const STATUS_CLASS: Record<string, string> = {
  booked: 'primary', pending: 'warning', checkin: 'info', checkout: 'success', cancelled: 'danger',
  open: 'success', closed: 'muted', paid: 'success', unpaid: 'danger', completed: 'success',
  active: 'success', inactive: 'danger', routine: 'info', urgent: 'warning', emergency: 'danger',
  high: 'danger', medium: 'warning', low: 'info', success: 'success', failed: 'danger',
};
export const STATUS_LABEL: Record<string, string> = {
  booked: 'Reservada', pending: 'Pendiente', checkin: 'Check-in', checkout: 'Check-out', cancelled: 'Cancelada',
  open: 'Abierto', closed: 'Cerrado', paid: 'Pagada', unpaid: 'Impaga', completed: 'Completado', active: 'Activo', inactive: 'Inactivo',
  routine: 'Rutina', urgent: 'Urgente', emergency: 'Emergencia', high: 'Alta', medium: 'Media', low: 'Baja', success: 'Exito', failed: 'Fallo',
};

export const Badge = ({ status }: { status: string }) => <span className={`badge ${STATUS_CLASS[status] ?? 'muted'}`}>{STATUS_LABEL[status] ?? status}</span>;

export const Avatar = ({ name, sm }: { name: string; sm?: boolean }) => <span className={`avatar${sm ? ' sm' : ''}`}>{initials(name)}</span>;

export function Who({ name, sub, lines }: { name: string; sub?: string; lines?: [string, string][] }) {
  return (
    <div className="who">
      <Avatar name={name} />
      <div>
        <span className="t">{name}</span>
        {sub && <small>{sub}</small>}
        {lines?.map(([k, v]) => (
          <small key={k}>
            {k}: <span style={{ color: 'var(--brand-primary)' }}>{v}</span>
          </small>
        ))}
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <h5>{title}</h5>
          <button className="icon-btn plain" onClick={onClose} aria-label="Cerrar">
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, required, children, className }: { label: string; required?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={`field ${className ?? ''}`}>
      <label>
        {label}
        {required && <span className="req">*</span>}
      </label>
      {children}
    </div>
  );
}

export const Switch = ({ on, onChange, title }: { on: boolean; onChange: (v: boolean) => void; title?: string }) => (
  <button type="button" title={title} className={`switch${on ? ' on' : ''}`} onClick={() => onChange(!on)} aria-pressed={on} />
);

export function Pills({ options, value, onChange }: { options: [string, string][]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="checks">
      {options.map(([v, l]) => (
        <span key={v} className={`check-pill${value.includes(v) ? ' on' : ''}`} onClick={() => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])}>
          {l}
        </span>
      ))}
      {options.length === 0 && <span className="muted small">Sin opciones</span>}
    </div>
  );
}
