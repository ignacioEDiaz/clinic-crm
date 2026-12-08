import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Row } from '../../domain/types';
import { Icon } from '../components/Icon';
import { PageHead, Switch } from '../components/ui';
import { downloadCsv, useData } from '../data';
import type { ResourceDef } from '../resources';

const PAGE = 10;

/** Listado generico: pestanas, filtros, rango de fechas, busqueda, exportacion, seleccion masiva y paginacion. */
export function ResourceList({ def }: { def: ResourceDef }) {
  const { gw, lk, money, toast, reload } = useData();
  const nav = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(0);
  const [q, setQ] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Record<number, string>>({});
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setRows(await gw.list(def.name));
    setLoading(false);
  }, [gw, def.name]);

  useEffect(() => {
    setTab(0); setQ(''); setFilters({}); setFrom(''); setTo(''); setPage(1); setSel([]);
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (def.tabs && !def.tabs[tab]?.match(r)) return false;
      for (const [i, v] of Object.entries(filters)) if (v && !def.filters?.[Number(i)]?.match(r, v)) return false;
      if (def.dateField) {
        const d = String(r[def.dateField] ?? '').slice(0, 10);
        if ((from && d < from) || (to && d > to)) return false;
      }
      return !needle || `#${r.id} ${def.search(r, lk)}`.toLowerCase().includes(needle);
    });
  }, [rows, def, tab, filters, from, to, q, lk]);

  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const shown = visible.slice((page - 1) * PAGE, page * PAGE);
  const editPath = (id: string) => `/${def.name}/edit/${id}`;

  const remove = async (ids: string[]) => {
    if (!window.confirm(`¿Eliminar ${ids.length > 1 ? `${ids.length} registros` : 'este registro'}?`)) return;
    try {
      for (const id of ids) await gw.remove(def.name, id);
      toast('Eliminado correctamente');
    } catch (e) {
      toast((e as Error).message, 'err');
    }
    setSel([]);
    await load();
    await reload();
  };

  const toggleActive = async (r: Row) => {
    try {
      await gw.update(def.name, r.id, { active: !r.active });
      await load();
      await reload();
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  };

  const exportCsv = () => {
    const cols = def.columns.filter((c) => c.csv);
    downloadCsv(`${def.name}.csv`, [cols.map((c) => c.label), ...visible.map((r) => cols.map((c) => c.csv!(r, lk)))]);
  };

  const hasActive = rows.some((r) => typeof r.active === 'boolean');

  return (
    <>
      <PageHead crumbs={[def.group, def.title]} />
      <div className="card">
        <div className="card-head">
          <h5>{def.title}</h5>
          <div className="row">
            {!def.readonly && (
              <Link className="btn btn-accent" to={`/${def.name}/add`}>
                <Icon name="plus" size={16} /> Agregar {def.singular.toLowerCase()}
              </Link>
            )}
            {def.filters && (
              <button className="btn btn-primary" onClick={() => setShowFilters((s) => !s)}>
                <Icon name="filter" size={16} /> Filtros
              </button>
            )}
          </div>
        </div>

        <div className="toolbar">
          {def.tabs && (
            <select className="input" style={{ width: 150 }} value={tab} onChange={(e) => { setTab(Number(e.target.value)); setPage(1); }}>
              {def.tabs.map((t, i) => <option key={t.label} value={i}>{t.label}</option>)}
            </select>
          )}
          {def.dateField && (
            <>
              <input className="input" style={{ width: 150 }} type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="Desde" />
              <input className="input" style={{ width: 150 }} type="date" value={to} onChange={(e) => setTo(e.target.value)} title="Hasta" />
            </>
          )}
          <div className="grow" />
          {sel.length > 0 && !def.readonly && (
            <button className="btn btn-danger btn-sm" onClick={() => void remove(sel)}>
              <Icon name="trash" size={15} /> Eliminar ({sel.length})
            </button>
          )}
          <div className="search">
            <Icon name="search" size={16} />
            <input className="input" placeholder="Buscar..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
          <button className="btn btn-outline btn-sm" onClick={exportCsv} title="Exportar CSV">
            <Icon name="download" size={15} /> CSV
          </button>
        </div>

        {showFilters && def.filters && (
          <div className="grid g4" style={{ marginBottom: 16 }}>
            {def.filters.map((f, i) => (
              <select key={f.label} className="input" value={filters[i] ?? ''} onChange={(e) => { setFilters({ ...filters, [i]: e.target.value }); setPage(1); }}>
                <option value="">{f.label}: todos</option>
                {f.options(lk).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ))}
          </div>
        )}

        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                {!def.readonly && (
                  <th style={{ width: 36 }}>
                    <input type="checkbox" checked={shown.length > 0 && shown.every((r) => sel.includes(r.id))} onChange={(e) => setSel(e.target.checked ? shown.map((r) => r.id) : [])} />
                  </th>
                )}
                {def.columns.map((c) => <th key={c.label}>{c.label}</th>)}
                {hasActive && <th>Activo</th>}
                {!def.readonly && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  {!def.readonly && (
                    <td><input type="checkbox" checked={sel.includes(r.id)} onChange={(e) => setSel(e.target.checked ? [...sel, r.id] : sel.filter((x) => x !== r.id))} /></td>
                  )}
                  {def.columns.map((c) => <td key={c.label}>{c.render(r, lk, money)}</td>)}
                  {hasActive && <td><Switch on={!!r.active} onChange={() => void toggleActive(r)} title="Activar / desactivar" /></td>}
                  {!def.readonly && (
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {def.extraActions?.(r).map((a) => (
                        <button key={a.title} className="act view" title={a.title} onClick={() => nav(a.to)}><Icon name={a.icon} size={15} /></button>
                      ))}
                      <button className="act edit" title="Editar" onClick={() => nav(editPath(r.id))}><Icon name="edit" size={15} /></button>
                      <button className="act del" title="Eliminar" onClick={() => void remove([r.id])}><Icon name="trash" size={15} /></button>
                    </td>
                  )}
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td className="empty" colSpan={99}>{loading ? 'Cargando...' : 'No hay registros para mostrar'}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span>Mostrando {shown.length ? (page - 1) * PAGE + 1 : 0} a {(page - 1) * PAGE + shown.length} de {visible.length} registros</span>
          <div className="pages">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button key={p} className={p === page ? 'on' : ''} onClick={() => setPage(p)}>{p}</button>
            ))}
            <button disabled={page === pages} onClick={() => setPage(page + 1)}>Siguiente</button>
          </div>
        </div>
      </div>
    </>
  );
}
