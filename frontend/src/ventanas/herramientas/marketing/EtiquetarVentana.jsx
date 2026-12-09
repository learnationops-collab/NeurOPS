import { useState } from 'react';
import { Segmented } from '../../../components/standard';
import ConexionMeta from '../../../pages/admin/marketing/anuncios/ConexionMeta';
import CajaMarketing, { periodoDe, textoPeriodo, useTableroDe } from './CajaMarketing';
import { avisarCambio } from './abrir';

/**
 * Herramientas › Etiquetar anuncios (ADR-W461, antes Marketing › Ajustes): la palabra clave, el embudo y el programa de
 * cada anuncio de Meta, con la cobertura arriba. `item.filtro`: 'sinClave' o 'clave:<palabra>' (desde el aviso de
 * Rendimiento o el «⋯» de una palabra clave).
 */
const filtroDe = (f) => (f === 'sinClave' ? 'sinClave' : f?.startsWith('clave:') ? { clave: f.slice(6) } : null);

export default function EtiquetarVentana({ item }) {
    const [version, setVersion] = useState(0);
    const [elegido, setElegido] = useState({ de: item.filtro ?? null, valor: item.filtro ?? 'todos' });
    // Abierta otra vez con otro filtro, gana el nuevo.
    const valor = elegido.de === (item.filtro ?? null) ? elegido.valor : (item.filtro ?? 'todos');
    const elegir = (v) => setElegido({ de: item.filtro ?? null, valor: v });
    const periodo = periodoDe(item);
    const tablero = useTableroDe(periodo, version);
    const cambio = () => { setVersion((v) => v + 1); avisarCambio(); };
    const opciones = [
        { value: 'todos', label: 'Todos' },
        { value: 'sinClave', label: 'Sin palabra clave' },
        ...(item.filtro?.startsWith('clave:') ? [{ value: item.filtro, label: `Solo ${item.filtro.slice(6)}` }] : []),
    ];
    return (
        <CajaMarketing>
            <div className="mkv-barra">
                <Segmented value={valor} label="Qué anuncios ver" onChange={elegir} options={opciones} />
                <span className="t-cap mut">{textoPeriodo(periodo)}</span>
            </div>
            <ConexionMeta desde={periodo.desde} hasta={periodo.hasta} filasTablero={tablero?.filas} moneda={tablero?.moneda}
                cuentas={tablero?.meta?.cuentas || []} version={version} onCambio={cambio}
                partes={['cobertura', 'tabla']} filtro={filtroDe(valor === 'todos' ? null : valor)} />
        </CajaMarketing>
    );
}
