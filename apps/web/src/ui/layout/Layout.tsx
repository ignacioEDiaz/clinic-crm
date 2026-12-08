import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon';
import { Avatar } from '../components/ui';
import { useData } from '../data';

interface Item { to: string; label: string; icon: IconName; children?: { to: string; label: string }[] }

const MENU: { title: string; items: Item[] }[] = [
  { title: 'Principal', items: [
    { to: '/dashboard', label: 'Tablero', icon: 'grid' },
    { to: '/calendar', label: 'Calendario', icon: 'calendar' },
    { to: '/appointments', label: 'Citas', icon: 'clipboard', children: [{ to: '/appointments', label: 'Lista de citas' }, { to: '/followups', label: 'Seguimientos' }] },
    { to: '/encounters', label: 'Encuentros', icon: 'heart', children: [{ to: '/encounters', label: 'Lista de encuentros' }, { to: '/templates', label: 'Plantillas' }] },
  ] },
  { title: 'Usuarios', items: [
    { to: '/patients', label: 'Pacientes', icon: 'users' },
    { to: '/doctors', label: 'Doctores', icon: 'steth' },
    { to: '/receptionists', label: 'Recepcionistas', icon: 'headset' },
  ] },
  { title: 'Clinica', items: [
    { to: '/clinics', label: 'Clinicas', icon: 'building' },
    { to: '/services', label: 'Servicios', icon: 'box' },
    { to: '/sessions', label: 'Sesiones de doctores', icon: 'clock' },
  ] },
  { title: 'Finanzas', items: [
    { to: '/taxes', label: 'Impuestos', icon: 'percent' },
    { to: '/bills', label: 'Facturacion', icon: 'receipt' },
    { to: '/reports', label: 'Reportes', icon: 'chart' },
  ] },
  { title: 'Sistema', items: [
    { to: '/logs', label: 'Registro de actividad', icon: 'activity' },
    { to: '/settings', label: 'Configuracion', icon: 'gear' },
  ] },
  { title: 'Soporte', items: [{ to: '/help', label: 'Ayuda', icon: 'help' }] },
];

const ROLES = ['Administrador', 'Admin de clinica', 'Doctor', 'Recepcionista'];

export function Layout({ children }: { children: ReactNode }) {
  const { lk } = useData();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') ?? 'light');
  const [role, setRole] = useState(ROLES[0]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);
  useEffect(() => {
    document.title = lk.settings.brandName;
  }, [lk.settings.brandName]);

  const isActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);
  const [first, ...rest] = lk.settings.brandName.split(' ');

  return (
    <div className={`shell${collapsed ? ' collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <span className="mark"><Icon name="pulse" size={20} /></span>
            <span className="brand-name"><b>{first}</b> {rest.join(' ')}</span>
          </div>
          <button className="icon-btn" onClick={() => setCollapsed((c) => !c)} aria-label="Colapsar menu"><Icon name="menu" size={16} /></button>
        </div>
        <nav className="nav">
          {MENU.map((g) => (
            <div key={g.title}>
              <div className="group-title">{g.title}</div>
              {g.items.map((it) => {
                const childActive = it.children?.some((c) => isActive(c.to)) ?? false;
                if (!it.children)
                  return (
                    <NavLink key={it.to} to={it.to} className={`nav-item${isActive(it.to) ? ' active' : ''}`}>
                      <Icon name={it.icon} /><span className="label">{it.label}</span>
                    </NavLink>
                  );
                const expanded = open === it.label || (open === null && childActive);
                return (
                  <div key={it.label}>
                    <button className={`nav-item${childActive ? ' active' : ''}${expanded ? ' open' : ''}`} onClick={() => setOpen(expanded ? '' : it.label)}>
                      <Icon name={it.icon} /><span className="label">{it.label}</span><span className="chev"><Icon name="chevron" size={14} /></span>
                    </button>
                    {expanded && !collapsed && (
                      <div className="subnav">
                        {it.children.map((c) => (
                          <NavLink key={c.to} to={c.to} className={`nav-item${isActive(c.to) ? ' active' : ''}`}><span className="label">{c.label}</span></NavLink>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="user-card">
          <Avatar name="Admin Demo" sm />
          <div className="user-info"><div>Admin Demo</div><small>admin@clinic.local</small></div>
          <NavLink to="/settings" className="icon-btn plain" aria-label="Configuracion"><Icon name="gear" size={16} /></NavLink>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <NavLink to="/appointments/add" className="chip-btn"><Icon name="plus" size={15} /> Nueva cita</NavLink>
          <NavLink to="/patients/add" className="chip-btn"><Icon name="user" size={15} /> Nuevo paciente</NavLink>
          <div className="spacer" />
          <select className="input" style={{ width: 170 }} value={role} onChange={(e) => setRole(e.target.value)} title="Rol (vista)">
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="icon-btn plain" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Cambiar tema"><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
          <button className="icon-btn plain" onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void document.documentElement.requestFullscreen())} aria-label="Pantalla completa"><Icon name="expand" /></button>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
