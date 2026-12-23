import { useState } from 'react';
import { ArrowUpDown, Columns, Eye, EyeOff, Filter, Gauge, GripVertical, Group, PanelRight, Plus, RotateCcw, Settings, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { IconButton } from '../../../../../components/standard';
import { Icono, iconoDeValor } from '../comun/iconos';
import { MODOS_HOJA, useModoHoja } from '../comun/modoHoja';
import { useArrastre } from '../comun/useArrastre';
import { agregarValor, crearCriterio, devolverValores, ocultosDe, renombrarCriterio, renombrarValor, sacarValor } from '../datos/criterios';
import { RITMOS, ritmo } from '../datos/modelo';
import Panel, { Corte, Renglon } from './Panel';

const ic = (I) => <I size={15} aria-hidden="true" />;

function ListaColumnas({ columnas, visibles, onCambio }) {
    const { manija, zona } = useArrastre(visibles, (id, hasta) => { const l = visibles.filter((k) => k !== id); l.splice(hasta, 0, id); onCambio(l); });
    const ocultas = columnas.filter((c) => !visibles.includes(c.key));
    const ren = (c, on) => (
        <div key={c.key} className={`prd-col-ren${on ? '' : ' is-off'}`} {...(on ? zona(c.key) : {})}>
            {on ? <span className="prd-manija" {...manija(c.key, c.header)}><GripVertical size={14} aria-hidden="true" /></span> : <span />}
            <button type="button" role="menuitemcheckbox" aria-checked={on} onClick={() => onCambio(on ? visibles.filter((k) => k !== c.key) : [...visibles, c.key])}>
                <i style={{ color: c.color }}><Icono n={c.icono} size={15} /></i><span>{c.header}</span>{on ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
            </button>
        </div>
    );
    return <><Corte>En la tabla</Corte>{visibles.map((k) => ren(columnas.find((c) => c.key === k), true))}<Corte>Ocultas</Corte>{ocultas.map((c) => ren(c, false))}<p>El ojo muestra o esconde; la manija cambia el orden.</p></>;
}

/** Un nombre que se escribe en el lugar: se guarda al salir o con Enter. */
function Escribir({ icono, color, valor = '', placeholder, onGuardar, onSacar }) {
    return (
        <div className="prd-escribe">
            <i style={{ color }}>{icono}</i>
            <input defaultValue={valor} placeholder={placeholder} aria-label={placeholder || valor}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== valor) { onGuardar(v); if (!valor) e.currentTarget.value = ''; } }} />
            {onSacar && <button type="button" aria-label={`Sacar ${valor}`} onClick={onSacar}><X size={13} aria-hidden="true" /></button>}
        </div>
    );
}

/** El engranaje de la cabecera: un menú con una vista por ajuste, como el de Learnation Marketing. */
export default function Configuracion({ columnas, visibles, pref, poner, limpiar, filtrables, criterios, borrados, onPapelera }) {
    const [vista, setVista] = useState('');
    const [modo, setModo] = useModoHoja();
    const filtros = Object.values(pref.filtros).filter((v) => v?.length).length;
    const ordenables = [{ key: '', header: 'Manual' }, { key: 'nombre', header: 'Nombre' }, ...columnas.filter((c) => c.orden)];
    const [tipo, id] = [vista.slice(0, 2), vista.slice(2)];
    const nombre = (l, k, si) => l.find((x) => x.key === k)?.[si] || '';
    const elegir = (campo) => (v) => () => poner({ [campo]: v });

    const filtro = tipo === 'f:' && filtrables.find((f) => f.key === id);
    const criterio = tipo === 'k:' && criterios.find((k) => k.id === id);
    const tocarFiltro = (v) => { const l = pref.filtros[id] || []; poner({ filtros: { ...pref.filtros, [id]: l.includes(v) ? l.filter((x) => x !== v) : [...l, v] } }); };

    const VISTAS = {
        '': ['Configuración', null, (cerrar) => (
            <>
                <Renglon icono={ic(PanelRight)} label="Visualización" valor={MODOS_HOJA.find((m) => m.id === modo).label} onClick={() => setVista('modo')} />
                <Corte />
                <Renglon icono={ic(Filter)} label="Filtrar" valor={filtros || 'Sin filtros'} onClick={() => setVista('filtrar')} />
                <Renglon icono={ic(Columns)} label="Columnas" valor={`${visibles.length} de ${columnas.length}`} onClick={() => setVista('columnas')} />
                <Renglon icono={ic(ArrowUpDown)} label="Ordenar" valor={`${nombre(ordenables, pref.orden, 'header')}${pref.orden ? (pref.dir === 'desc' ? ' ↓' : ' ↑') : ''}`} onClick={() => setVista('ordenar')} />
                <Renglon icono={ic(Group)} label="Agrupar" valor={[pref.grupo ? nombre(filtrables, pref.grupo, 'label') : 'Sin agrupar', pref.grupo && nombre(filtrables, pref.grupo2, 'label')].filter(Boolean).join(' · ')} onClick={() => setVista('agrupar')} />
                <Corte />
                <Renglon icono={ic(Gauge)} label="Ritmo de lectura" valor={`${ritmo()} ppm`} onClick={() => setVista('ritmo')} />
                <Renglon icono={ic(SlidersHorizontal)} label="Administrar criterios" onClick={() => setVista('criterios')} />
                <Corte />
                <Renglon icono={ic(Trash2)} label="Papelera" valor={borrados || 'Vacía'} onClick={() => { cerrar(); onPapelera(); }} />
                {(filtros > 0 || pref.cols || pref.grupo || pref.orden) && <><Corte /><Renglon plano icono={ic(RotateCcw)} label="Volver a como viene" onClick={limpiar} /></>}
            </>
        )],
        modo: ['Visualización', '', () => MODOS_HOJA.map((m) => <Renglon key={m.id} label={m.label} marcado={modo === m.id} onClick={() => setModo(m.id)} />)],
        filtrar: ['Filtrar', '', () => filtrables.filter((f) => f.opciones.length).map((f) => (
            <Renglon key={f.key} icono={<Icono n={f.icono} size={15} />} color={f.color} label={f.label} valor={pref.filtros[f.key]?.length || 'Todos'} onClick={() => setVista(`f:${f.key}`)} />
        ))],
        columnas: ['Columnas', '', () => <ListaColumnas columnas={columnas} visibles={visibles} onCambio={(cols) => poner({ cols })} />],
        ordenar: ['Ordenar', '', () => (
            <>
                {ordenables.map((o) => <Renglon key={o.key} icono={o.icono && <Icono n={o.icono} size={15} />} color={o.color} label={o.header} marcado={pref.orden === o.key} onClick={elegir('orden')(o.key)} />)}
                <Corte />
                {pref.orden ? <><Renglon label="Ascendente" marcado={pref.dir !== 'desc'} onClick={elegir('dir')('asc')} /><Renglon label="Descendente" marcado={pref.dir === 'desc'} onClick={elegir('dir')('desc')} /></>
                    : <p>El orden manual es el que armás arrastrando las filas.</p>}
            </>
        )],
        agrupar: ['Agrupar', '', () => (
            <>
                <Renglon label="Sin agrupar" marcado={!pref.grupo} onClick={elegir('grupo')('')} />
                {filtrables.map((f) => <Renglon key={f.key} icono={<Icono n={f.icono} size={15} />} color={f.color} label={f.label} marcado={pref.grupo === f.key} onClick={elegir('grupo')(f.key)} />)}
                {pref.grupo && <><Corte>Dividir cada grupo por</Corte><Renglon label="Sin dividir" marcado={!pref.grupo2} onClick={elegir('grupo2')('')} />
                    {filtrables.filter((f) => f.key !== pref.grupo).map((f) => <Renglon key={f.key} icono={<Icono n={f.icono} size={15} />} color={f.color} label={f.label} marcado={pref.grupo2 === f.key} onClick={elegir('grupo2')(f.key)} />)}</>}
            </>
        )],
        ritmo: ['Ritmo de lectura', '', () => (
            <>
                {RITMOS.map((n) => <Renglon key={n} label={`${n} palabras por minuto`} marcado={ritmo() === n} onClick={() => { localStorage.setItem('prd-ritmo', n); poner({}); }} />)}
                <p>De acá sale la duración que ves en las tablas y en la hoja. Ajustalo a cómo hablás: cronometrá un guion ya grabado y dividí las palabras por los minutos.</p>
            </>
        )],
        criterios: ['Criterios', '', () => (
            <>
                {criterios.filter((k) => !k.soloAd).map((k) => <Renglon key={k.id} icono={<Icono n={k.icono} size={15} />} color={k.color} label={k.nombre} valor={`${k.valores.length}${k.base ? '' : ' · propio'}`} onClick={() => setVista(`k:${k.id}`)} />)}
                <Corte />
                <Escribir icono={ic(Plus)} placeholder="Crear un criterio" onGuardar={(v) => setVista(`k:${crearCriterio(v)}`)} />
            </>
        )],
    };
    if (filtro) VISTAS[vista] = [filtro.label, 'filtrar', () => filtro.opciones.map((o) => <Renglon key={o.value} icono={iconoDeValor(filtro, o)} color={o.color || filtro.color} label={o.label} marcado={(pref.filtros[id] || []).includes(o.value)} onClick={() => tocarFiltro(o.value)} />)];
    if (criterio) {
        VISTAS[vista] = [criterio.nombre, 'criterios', () => (
            <div key={id}>
                <Corte>Criterio</Corte>
                <Escribir icono={<Icono n={criterio.icono} size={15} />} color={criterio.color} valor={criterio.nombre} onGuardar={(v) => renombrarCriterio(id, v)} />
                <Corte>Valores</Corte>
                {criterio.valores.map((v) => <Escribir key={v.id} icono={iconoDeValor(criterio, v)} color={criterio.color} valor={v.label} onGuardar={(t) => renombrarValor(id, v.id, t)} onSacar={() => sacarValor(id, v.id)} />)}
                <Escribir icono={ic(Plus)} placeholder="Agregar un valor" onGuardar={(t) => agregarValor(id, t)} />
                {ocultosDe(id).length > 0 && <Renglon plano icono={ic(RotateCcw)} label="Devolver los que sacaste" onClick={() => devolverValores(id)} />}
            </div>
        )];
    }
    const [titulo, volver, cuerpo] = VISTAS[vista] || VISTAS[''];
    return (
        <Panel titulo={titulo} onVolver={volver == null ? null : () => setVista(volver)} onCerrado={() => setVista('')}
            boton={(p) => (
                <>
                    <IconButton label="Configuración" className="prd-engranaje" icon={<Settings size={17} aria-hidden="true" />} {...p} />
                    {filtros > 0 && <i className="prd-ajustes__n" aria-label={`${filtros} filtros puestos`}>{filtros}</i>}
                </>
            )}>{cuerpo}</Panel>
    );
}
