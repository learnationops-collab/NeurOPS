import { useEffect, useMemo, useState } from 'react';
import { Link2 } from 'lucide-react';
import api from '../../../../../services/api';
import { Button, Chip, EmptyState, Panel, Segmented, toast } from '../../../../../components/standard';
import { mensajeDe } from '../datos/api';
import { estadoDe, lista, nuevoId, ordenFinal } from '../datos/modelo';
import { coleccionDe, guardar } from '../datos/store';
import ParaPublicar from './ParaPublicar';

const EN_META = ['testeo', 'escalado', 'apagado'];
const ESTADO_DE_META = (s) => (['ACTIVE', 'IN_PROCESS', 'PENDING_REVIEW', 'PREAPPROVED', 'WITH_ISSUES'].includes(s) ? 'testeo' : 'apagado');

function EnMeta({ datos }) {
    const ads = lista(datos.ads).filter((a) => a.metaId && EN_META.includes(a.estado));
    const campanas = Object.fromEntries((datos.criterios.campana?.valores || []).map((v) => [v.id, v.label]));
    if (!ads.length) return <EmptyState title="Todavía no hay anuncios en Meta desde Producción" />;
    return (
        <Panel className="prd-lista">
            {ads.map((a) => {
                const e = estadoDe(a.estado);
                return (
                    <div key={a.id} className="prd-ad">
                        <span className="prd-ad__que"><b>{a.codigo}</b><small>{campanas[a.criterios?.campana] || ''}{a.kw ? ` · ${a.kw}` : ''}</small></span>
                        <Chip color={e.color} subtle>{e.label}</Chip>
                    </div>
                );
            })}
        </Panel>
    );
}

/** Crea en Producción la contraparte de un anuncio hecho en el Administrador: un creativo (o el que ya tiene ese
 *  nombre) con un anuncio que apunta al de Meta. Así entra al mismo seguimiento que lo publicado desde acá. */
function crearContraparte(x) {
    const nombre = String(x.nombre || 'Anuncio').split(/[|·]/)[0].trim() || 'Anuncio';
    const creativos = lista(coleccionDe('creativos'));
    let cid = creativos.find((c) => String(c.nombre || '').trim().toLowerCase() === nombre.toLowerCase())?.id;
    if (!cid) {
        cid = nuevoId('c');
        guardar('creativos', cid, { nombre, criterios: {}, body: x.texto || '', bodyBloques: x.texto ? [x.texto] : [], estado: 'testeo', app: 'anuncios',
            origen: 'meta', orden: ordenFinal(creativos), creado: new Date().toISOString() });
    }
    guardar('ads', nuevoId('a'), { creativoId: cid, codigo: x.nombre, metaId: x.meta_ad_id, estado: ESTADO_DE_META(x.estado), destino: 'meta',
        kw: x.clave || '', origen: 'meta', criterios: {}, versiones: [], orden: ordenFinal(lista(coleccionDe('ads'))), creado: new Date().toISOString() });
}

function Externos({ onCuenta }) {
    const [filas, setFilas] = useState(null);
    const [todos, setTodos] = useState(false);
    useEffect(() => {
        api.get('/marketing-app/externos').then((r) => { setFilas(r.data.anuncios); onCuenta(r.data.anuncios.filter((x) => x.estado === 'ACTIVE').length); })
            .catch((e) => { toast(mensajeDe(e, 'No se pudieron leer los anuncios de Meta'), 'error'); setFilas([]); });
    }, [onCuenta]);
    if (filas == null) return <p className="prd-vacio">Buscando anuncios de Meta sin contraparte…</p>;
    if (!filas.length) return <EmptyState title="Todo lo de Meta ya está en Producción" />;
    const activos = filas.filter((x) => x.estado === 'ACTIVE');
    const vistos = todos ? filas : activos;
    const quitar = (id) => { setFilas((l) => l.filter((x) => x.meta_ad_id !== id)); onCuenta(activos.filter((x) => x.meta_ad_id !== id).length); };
    return (
        <Panel className="prd-lista">
            <p className="prd-nota">Anuncios creados en el Administrador de anuncios (últimos 60 días) que no salieron de Producción. Creá su contraparte y quedan en el mismo seguimiento.</p>
            {vistos.map((x) => (
                <div key={x.meta_ad_id} className="prd-ad">
                    {x.miniatura && <img className="prd-ad__mini" src={x.miniatura} alt="" />}
                    <span className="prd-ad__que"><b>{x.nombre}</b><small>{x.campana} · {x.conjunto}{x.clave ? ` · ${x.clave}` : ' · sin keyword'}</small></span>
                    <Chip subtle>{x.estado || '—'}</Chip>
                    <Button icon={<Link2 size={14} aria-hidden="true" />} onClick={() => { crearContraparte(x); quitar(x.meta_ad_id); toast('Contraparte creada'); }}>Crear contraparte</Button>
                </div>
            ))}
            {!todos && filas.length > activos.length && (
                <Button variant="ghost" onClick={() => setTodos(true)}>Ver también los {filas.length - activos.length} apagados</Button>
            )}
        </Panel>
    );
}

/** Publicación: lo nuevo de Producción. Arma y publica en Meta (con los videos subidos solos desde Drive) u orgánico. */
export default function Publicacion({ datos }) {
    const [vista, setVista] = useState('publicar');
    const [fuera, setFuera] = useState(null);
    const ads = useMemo(() => lista(datos.ads), [datos.ads]);
    const listos = ads.filter((a) => (a.estado === 'montaje' || a.estado === 'publicacion') && !a.metaId).length;
    const enMeta = ads.filter((a) => a.metaId && EN_META.includes(a.estado)).length;
    return (
        <div className="prd-publicacion">
            <Segmented value={vista} onChange={setVista} label="Vista de Publicación"
                options={[{ value: 'publicar', label: 'Para publicar', count: listos }, { value: 'meta', label: 'En Meta', count: enMeta },
                    { value: 'fuera', label: 'Hechos por fuera', ...(fuera != null ? { count: fuera } : {}) }]} />
            {vista === 'publicar' && <ParaPublicar datos={datos} />}
            {vista === 'meta' && <EnMeta datos={datos} />}
            {vista === 'fuera' && <Externos onCuenta={setFuera} />}
        </div>
    );
}
