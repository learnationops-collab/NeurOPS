// Los programas y los métodos de pago con sus comisiones: lo único de la vieja «Base de Datos» sin otra pantalla.

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../../services/api';
import { Button, FieldError, Input, Panel, Skeleton, SkeletonPanel, Status } from '../../../components/standard';

const TABLAS = [
  { titulo: 'Programas', url: '/admin/db/programs', campos: [{ key: 'price', label: 'Precio', ver: v => `$${v ?? 0}` }] },
  { titulo: 'Métodos de pago', url: '/admin/db/payment-methods', campos: [
    { key: 'fee_percent', label: 'Comisión %', ver: v => `${v ?? 0}%` },
    { key: 'fee_fixed', label: 'Comisión fija', ver: v => `$${v ?? 0}` },
  ] },
];

function Tabla({ titulo, url, campos }) {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState(null);
  const [edicion, setEdicion] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try { setFilas((await api.get(url)).data); }
    catch (e) { setError(e?.response?.data?.message || 'No se pudo cargar la lista'); }
  }, [url]);
  useEffect(() => { cargar(); }, [cargar]);

  const cambiar = (key) => (e) => setEdicion(v => ({ ...v, [key]: e.target.value }));
  const guardar = async () => {
    const numeros = Object.fromEntries(campos.map(c => [c.key, Number(edicion[c.key])]));
    if (!edicion.name.trim() || Object.values(numeros).some(n => !Number.isFinite(n) || n < 0)) {
      toast.error('Revisá el nombre y los números');
      return;
    }
    setGuardando(true);
    try {
      await api.post(url, { id: edicion.id, name: edicion.name.trim(), ...numeros });
      setEdicion(null);
      await cargar();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'No se pudo guardar');
    } finally { setGuardando(false); }
  };

  if (error) return <FieldError>{error}</FieldError>;
  if (!filas) return <Skeleton label={`Cargando ${titulo.toLowerCase()}…`}><SkeletonPanel rows={4} rowHeight={44} /></Skeleton>;
  return (
    <Panel>
      <h2 className="ln-t-h3" style={{ margin: '0 0 var(--space-4)' }}>{titulo}</h2>
      <div className="ln-table" style={{ '--cols': `1.6fr ${campos.map(() => '0.8fr').join(' ')} 0.7fr 1fr` }}>
        <div className="ln-table-head">
          <span>Nombre</span>{campos.map(c => <span key={c.key}>{c.label}</span>)}<span>Estado</span><span />
        </div>
        {filas.map(f => {
          const editando = edicion?.id === f.id;
          return (
            <div key={f.id} className="ln-table-row">
              <span className="ln-cell-label">
                {editando ? <Input aria-label="Nombre" value={edicion.name || ''} onChange={cambiar('name')} /> : f.name}
              </span>
              {campos.map(c => (
                <span key={c.key} className="ln-t-body-sm">
                  {editando
                    ? <Input type="number" min="0" step="0.01" aria-label={c.label} value={edicion[c.key] ?? ''} onChange={cambiar(c.key)} />
                    : c.ver(f[c.key])}
                </span>
              ))}
              <span><Status color={f.is_active ? 'var(--ln-success)' : undefined}>{f.is_active ? 'Activo' : 'Inactivo'}</Status></span>
              <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
                {editando ? (
                  <>
                    <Button variant="primary" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
                    <Button variant="ghost" onClick={() => setEdicion(null)} disabled={guardando}>Cancelar</Button>
                  </>
                ) : <Button onClick={() => setEdicion({ ...f })}>Editar</Button>}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export default function ProgramasYCobros() {
  return <div style={{ display: 'grid', gap: 'var(--space-5)' }}>{TABLAS.map(t => <Tabla key={t.url} {...t} />)}</div>;
}
