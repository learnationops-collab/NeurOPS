import { useState } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { PillMenu } from '../../../comercial/components/Shared';
import { useEstadoGuardado } from '../../../../hooks/useEstadoGuardado';
import { CLAVES_FILTRO } from '../filtroTalleres';
import './analisis.css';

const MAX_VISTAS = 20;
const INICIAL = { lista: [] };

/** Las claves del filtro que tiene puestas la URL ({clave: valor}, sin las vacías). */
export const filtroDeLaUrl = (params) => Object.fromEntries(
    CLAVES_FILTRO.filter((k) => params.get(k)).map((k) => [k, params.get(k)]));

const mismas = (a, b) => CLAVES_FILTRO.every((k) => (a[k] || '') === (b[k] || ''));

/**
 * Vistas guardadas de Workshop (02/12/2026): un nombre para un filtro (qué talleres y contra qué se
 * comparan) que se aplica con un clic. Se guardan por usuario en este navegador (`useEstadoGuardado`);
 * para pasarle una vista a otra persona alcanza con el link, porque el filtro vive en la URL.
 *
 * La vista que coincide con lo que se ve queda marcada; si se cambia el filtro deja de estarlo. Guardar
 * con un nombre que ya existe la reemplaza.
 */
const VistasGuardadas = ({ params, onAplicar }) => {
    const [guardadas, poner] = useEstadoGuardado('ws_vistas', INICIAL);
    const lista = Array.isArray(guardadas.lista) ? guardadas.lista : [];
    const [nombre, setNombre] = useState('');
    const [error, setError] = useState('');
    const actual = filtroDeLaUrl(params);
    const activa = lista.find((v) => mismas(v.filtro || {}, actual));

    const guardar = (e) => {
        e.preventDefault();
        const limpio = nombre.trim();
        if (!limpio) { setError('Escribí un nombre para la vista.'); return; }
        poner((previo) => {
            const otras = (previo.lista || []).filter((v) => v.nombre.toLowerCase() !== limpio.toLowerCase());
            return { lista: [{ nombre: limpio, filtro: actual }, ...otras].slice(0, MAX_VISTAS) };
        });
        setNombre('');
        setError('');
    };

    const borrar = (vista) => poner((previo) => ({ lista: (previo.lista || []).filter((v) => v.nombre !== vista.nombre) }));

    const pie = (
        <div className="wa-vistas-pie">
            {!lista.length && <p className="t-cap mut" style={{ margin: 0 }}>Todavía no guardaste vistas.</p>}
            {activa && (
                <button type="button" className="wa-vistas-borrar" onClick={() => borrar(activa)}>
                    <Trash2 size={13} aria-hidden="true" /> Borrar «{activa.nombre}»
                </button>
            )}
            <form className="wa-vistas-form" onSubmit={guardar}>
                <label className="t-cap mut" htmlFor="wa-vista-nombre">Guardar lo que estás viendo</label>
                <div className="wa-vistas-fila">
                    <input id="wa-vista-nombre" type="text" className="wa-vistas-input" value={nombre} maxLength={60}
                        placeholder="Últimos 4 contra octubre" aria-invalid={Boolean(error)}
                        onChange={(e) => { setNombre(e.target.value); if (error) setError(''); }} />
                    <button type="submit" className="btn btn--sm">Guardar</button>
                </div>
                {error && <p className="wa-vistas-error" role="alert">{error}</p>}
            </form>
        </div>
    );

    return (
        <PillMenu icono={<Bookmark />} rotulo="vistas guardadas"
            texto={activa ? activa.nombre : 'Vistas'}
            detalle={!activa && lista.length ? String(lista.length) : null}
            opciones={lista.map((v) => ({ key: v.nombre, label: v.nombre }))}
            valor={activa?.nombre} ancho={280} pie={pie} lado="izq"
            onChange={(key) => {
                const vista = lista.find((v) => v.nombre === key);
                if (vista) onAplicar(Object.fromEntries(CLAVES_FILTRO.map((k) => [k, vista.filtro?.[k] || null])));
            }} />
    );
};

export default VistasGuardadas;
