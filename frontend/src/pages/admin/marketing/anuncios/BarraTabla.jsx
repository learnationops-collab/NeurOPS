import { useEffect, useRef, useState } from 'react';
import { Download, Maximize2, RotateCcw } from 'lucide-react';
import { IconButton, Input } from '../../../../components/standard';
import PanelExportar from '../../../comercial/components/PanelExportar';
import { Alternar, Grupo, Opciones } from '../unificado/FiltroCabecera';
import { Juntar, Orden, Vistas } from './PanelColumnas';
import { GRUPOS } from './columnasTabla';
import { AGRUPAR } from './arbolDeFilas';

/**
 * Los controles de la tabla de anuncios en el Filtro de la cabecera de Marketing (ADR-W456): en vez de la fila de botones
 * del panel, dos secciones (Tabla y Columnas) que se suman a las de la página, y en la cabecera solo Exportar y Pantalla
 * completa. `f`: los filtros de `useFiltrosTabla`; `vista`: la de `useVistaDeColumnas`.
 */
export const seccionesTabla = ({ f, vista, modo, setModo, archivados }) => {
    const nTabla = (f.agrupar !== 'campanas') + Boolean(f.busqueda.trim()) + f.soloConGasto + f.soloActivas + f.verArchivados + (modo !== 'lista');
    const todosJuntos = vista.juntados.length === GRUPOS.length;
    return [
        {
            key: 'tabla', label: 'Tabla', n: nTabla,
            eleg: [AGRUPAR.find((x) => x.key === f.agrupar)?.label, f.soloConGasto && 'con gasto', f.soloActivas && 'activas'].filter(Boolean).join(' · '),
            contenido: (
                <>
                    <Grupo titulo="Agrupar" ayuda="Por campaña: cada campaña se abre en sus conjuntos y cada conjunto en sus palabras clave. Sin agrupar: todas las palabras clave juntas.">
                        <Opciones valor={f.agrupar} onElegir={f.setAgrupar} opciones={AGRUPAR.map((n) => ({ value: n.key, label: n.label }))} />
                    </Grupo>
                    <Grupo titulo="Buscar">
                        <Input type="search" value={f.busqueda} placeholder="Palabra clave, campaña o conjunto"
                            aria-label="Buscar palabra clave, campaña o conjunto" onChange={(e) => f.setBusqueda(e.target.value)} />
                    </Grupo>
                    <Grupo titulo="Mostrar">
                        <div className="mku-filtro-chips">
                            <Alternar on={f.soloConGasto} onCambiar={f.setSoloConGasto}>Solo con gasto</Alternar>
                            <Alternar on={f.soloActivas} onCambiar={f.setSoloActivas}>Solo activas en Meta</Alternar>
                            {archivados > 0 && <Alternar on={f.verArchivados} onCambiar={f.setVerArchivados}>{`Archivadas (${archivados})`}</Alternar>}
                        </div>
                    </Grupo>
                    <Grupo titulo="Forma">
                        <Opciones valor={modo} onElegir={setModo} opciones={[{ value: 'lista', label: 'Tabla' }, { value: 'tarjetas', label: 'Tarjetas' }]} />
                    </Grupo>
                </>
            ),
        },
        {
            key: 'columnas', label: 'Columnas', n: vista.personalizada ? 1 : 0,
            eleg: [vista.juntados.length && 'agrupadas', vista.colores && 'con colores'].filter(Boolean).join(' · '),
            contenido: (
                <>
                    <Grupo titulo="Ver">
                        <div className="mku-filtro-chips">
                            <Alternar on={vista.juntados.length > 0} onCambiar={() => vista.juntarTodos(!todosJuntos)}>Agrupar columnas</Alternar>
                            <Alternar on={vista.colores} onCambiar={vista.alternarColores}>Colores</Alternar>
                        </div>
                    </Grupo>
                    <div className="menu mku-filtro-menu" role="menu" aria-label="Columnas">
                        <Vistas vista={vista} />
                        <Orden vista={vista} />
                        <Juntar vista={vista} />
                        <button type="button" className="menu-item mk-menu-restablecer" onClick={vista.restablecer} disabled={!vista.personalizada}>
                            <RotateCcw size={13} aria-hidden="true" />
                            <span className="trunc">Columnas y anchos por defecto</span>
                        </button>
                    </div>
                </>
            ),
        },
    ];
};

/** Vuelve la tabla a lo de siempre (las columnas no: tienen su propio «por defecto»). */
export const limpiarTabla = ({ f, setModo }) => {
    f.setAgrupar('campanas');
    f.setBusqueda('');
    f.setSoloConGasto(false);
    f.setSoloActivas(false);
    f.setVerArchivados(false);
    setModo('lista');
};

/** Exportar y Pantalla completa, en la cabecera. */
export const HerramientasCabecera = ({ exportar, pantalla }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        return () => document.removeEventListener('mousedown', fuera);
    }, [abierto]);
    return (
        <div className="mk-herr mku-herr" ref={caja}>
            <IconButton label="Exportar un CSV" onClick={() => setAbierto((a) => !a)} icon={<Download aria-hidden="true" />} />
            <IconButton label="Ver la tabla a pantalla completa" onClick={pantalla.alternar} icon={<Maximize2 aria-hidden="true" />} />
            {abierto && <PanelExportar {...exportar} onCerrar={() => setAbierto(false)} />}
        </div>
    );
};
