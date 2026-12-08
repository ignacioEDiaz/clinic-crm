import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Field, PageHead, Pills, Switch } from '../components/ui';
import { useData } from '../data';
import { DAY_LABEL, type FieldDef, type ResourceDef } from '../resources';

type Form = Record<string, unknown>;

/** Formulario generico de alta/edicion construido a partir de la definicion del recurso. */
export function ResourceForm({ def }: { def: ResourceDef }) {
  const { id } = useParams();
  const { gw, lk, toast, reload } = useData();
  const nav = useNavigate();
  const [form, setForm] = useState<Form>({ active: true });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) gw.get(def.name, id).then(setForm).catch((e: Error) => setError(e.message));
  }, [gw, def.name, id]);

  const set = (name: string, v: unknown) => setForm((f) => ({ ...f, [name]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const missing = def.fields.filter((f) => f.required && (form[f.name] === undefined || form[f.name] === '' || (Array.isArray(form[f.name]) && (form[f.name] as unknown[]).length === 0)));
    if (missing.length) {
      setError(`Completa: ${missing.map((f) => f.label).join(', ')}`);
      return;
    }
    const data: Form = { ...form };
    for (const f of def.fields) {
      if (f.type === 'number' && data[f.name] !== undefined && data[f.name] !== '') data[f.name] = Number(data[f.name]);
      if (f.type === 'select' && data[f.name] === '') data[f.name] = undefined;
    }
    setSaving(true);
    try {
      if (id) await gw.update(def.name, id, data);
      else await gw.create(def.name, data);
      toast(`${def.singular} guardado`);
      await reload();
      nav(`/${def.name}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const input = (f: FieldDef) => {
    const v = form[f.name];
    switch (f.type) {
      case 'textarea':
        return <textarea className="input" value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
      case 'lines':
        return <textarea className="input" value={((v as string[]) ?? []).join('\n')} onChange={(e) => set(f.name, e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))} />;
      case 'select':
        return (
          <select className="input" value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)}>
            <option value="">Seleccionar...</option>
            {f.options?.(lk, form).map(([val, l]) => <option key={val} value={val}>{l}</option>)}
          </select>
        );
      case 'multi':
        return <Pills options={f.options?.(lk, form) ?? []} value={(v as string[]) ?? []} onChange={(x) => set(f.name, x)} />;
      case 'days':
        return <Pills options={Object.entries(DAY_LABEL)} value={(v as string[]) ?? []} onChange={(x) => set(f.name, x)} />;
      case 'toggle':
        return <div style={{ paddingTop: 8 }}><Switch on={!!v} onChange={(x) => set(f.name, x)} /></div>;
      case 'gender':
        return (
          <div className="radios">
            {([['male', 'Masculino'], ['female', 'Femenino'], ...(lk.settings.showOtherGender ? [['other', 'Otro']] : [])] as [string, string][]).map(([g, l]) => (
              <label key={g}><input type="radio" checked={v === g} onChange={() => set(f.name, g)} /> {l}</label>
            ))}
          </div>
        );
      default:
        return <input className="input" type={f.type} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
    }
  };

  return (
    <>
      <PageHead crumbs={[def.title, id ? 'Editar' : 'Nuevo']}>
        <button className="btn btn-primary btn-sm" onClick={() => nav(-1)}><Icon name="left" size={15} /> Volver</button>
      </PageHead>
      <form className="card" onSubmit={submit}>
        <div className="card-head"><h5>{id ? `Editar ${def.singular.toLowerCase()} #${id}` : `Agregar ${def.singular.toLowerCase()}`}</h5></div>
        {error && <div className="error-box">{error}</div>}
        <div className="grid g3">
          {def.fields.map((f) => [
            f.section ? <div key={`s-${f.name}`} className="form-section" style={{ gridColumn: '1 / -1' }}>{f.section}</div> : null,
            <Field key={f.name} label={f.label} required={f.required} className={f.wide ? 'span2' : ''}>{input(f)}</Field>,
          ])}
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => nav(-1)}>Cancelar</button>
          <button className="btn btn-primary" disabled={saving}><Icon name="check" size={16} /> Guardar</button>
        </div>
      </form>
    </>
  );
}
