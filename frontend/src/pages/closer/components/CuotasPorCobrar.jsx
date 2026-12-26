// Cuotas por cobrar, arriba de todo en Seguir (Mario, 12/12/2026: «lo primero que me debería aparecer es
// las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le toca pagar hoy»). Una tarjeta por
// cliente; tocarla abre su cobro (el mismo modal de «Cobros»). «Mías» por defecto; un admin puede ver «Todas».
// Filtros (ADR-W572): cuándo vence (o venció), señas por convertir o cuotas de quienes ya pagan, y si es
// cobrable. La gestión permite marcar, pedir feedback o hacer ambas cosas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, ArrowDown, ArrowUp, CalendarClock, CalendarDays, CircleDashed, CircleDollarSign, Clock, Activity, DollarSign, FileCheck, GraduationCap, HelpCircle, Hourglass, MessageSquare, Reply, RefreshCw, Columns, Repeat, MoreHorizontal, Tag, ThumbsDown, ThumbsUp, UserCheck, Wallet } from 'lucide-react';
import { createPortal } from 'react-dom';
import CajaDesplazable from '../../../components/listas/CajaDesplazable';
import useEnPantalla from '../../../components/ui/useEnPantalla';
import { Button, IconButton, Segmented, Switch } from '../../../components/standard';
import { Hueso, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import api from '../../../services/api';
import { guardarCache, leerCache } from '../../../services/cacheDeVistas';
import { money } from './seguimientosPiezas';
import { CLASES_COBRO, useCuenta } from './RailSeguir';
import PedirUpdateCobro from './PedirUpdateCobro';
import GruposCobro, { useCerrar } from './GruposCobro';
import { nuevaRegla, pasaReglas, activa, compilar, grupo, hojas, usePersonal } from './Reglas';

const CLAVE = 'closer:cuotas-por-cobrar-v4';
const ALCANCES = [{ value: 'mias', label: 'Mías' }, { value: 'todas', label: 'Todas' }];

const GRUPOS = [
    { clave: 'vencidas', label: 'Vencidas', cls: 'rose', es: (d) => d < 0 },
    { clave: 'hoy', label: 'Hoy', cls: 'amber', es: (d) => d === 0 },
    { clave: 'semana', label: 'Por vencer', cls: 'emerald', es: (d) => d > 0 },
];
const grupoDe = (dias) => GRUPOS.find(g => g.es(dias));

// Rango de días respecto de hoy (negativo = vencida hace N días).
const INF = 100000;
// Desplegable con tildes (Mario: «permíteme seleccionar más de uno»): sin nada tildado, vencidas y próximos 7 días.
const CUANDO_DEFECTO = [-INF, 7];
const porVencer = <CalendarClock size={14} />, vencida = <AlarmClock size={14} />;
const CUANDO = [
    { value: 'ventana', label: 'Alrededor de hoy', icon: porVencer },
    { value: 'hoy', label: 'Vencen hoy', rango: [0, 0], icon: porVencer, iconColor: 'var(--cl-aviso, #F3D08A)' },
    ...[7, 14, 30, 45].map(d => ({
        value: 'venc' + d, label: 'Últimos ' + d + ' días', rango: [-d, -1], icon: vencida, iconColor: 'var(--cl-mal, #F5A99C)',
    })),
    ...[7, 14, 30, 45].map(d => ({
        value: 'prox' + d, label: 'Hoy y próximos ' + d + ' días', rango: [0, d], icon: porVencer, iconColor: 'var(--cl-ok, #7DEAC0)',
    })),
    { value: 'venc30mas', label: 'Vencidas · más de 30 días', rango: [-INF, -31], icon: vencida, iconColor: 'var(--cl-mal, #F5A99C)' },
    { value: 'vencidas', label: 'Todas las vencidas', rango: [-INF, -1], icon: vencida, iconColor: 'var(--cl-mal, #F5A99C)' },
    { value: 'rango', label: 'Elegir fechas…', rango: null, icon: <CalendarDays size={14} /> },
];
const ICONO_CLASE = { sena: CircleDollarSign, nuevas: CircleDashed, pagando: Repeat };
const TIPOS = [
    { value: 'sena', label: 'Señas', icon: <CircleDollarSign size={14} />, iconColor: '#FF3FA4' },
    { value: 'cuota', label: 'Split', icon: <Repeat size={14} />, iconColor: 'var(--cl-azul, #76A9FF)' },
];
const PAGOS = [
    { value: 'con', label: 'Con pagos anteriores' },
    { value: 'sin', label: 'Sin pagos anteriores' },
];
const tipoCobro = item => (item.cuota.tras_sena ?? item.tras_sena) ? 'sena' : 'cuota';
const pagosDe = item => (item.cuota.pagos_anteriores ?? item.pagos_anteriores) ? 'con' : 'sin';
// El resumen de caja conserva sus tres segmentos. Los filtros se evalúan por separado.
export const claseDe = item => tipoCobro(item) === 'sena' ? 'sena' : pagosDe(item) === 'con' ? 'pagando' : 'nuevas';
const fuenteDe = i => i.cuota.fuente || i.fuente || 'Sin atribuir';
const setterDe = i => i.cuota.setter || (i.cuota.fuente ? null : i.setter_name) || 'Sin asignar';
const origenDe = i => fuenteDe(i) === 'Setting' && setterDe(i) !== 'Sin asignar' ? 'S: ' + setterDe(i) : fuenteDe(i);
const closerDe = i => i.cuota.closer || ('closer_id' in i.cuota ? null : i.closer_name) || 'Sin asignar';
// Sin nada tildado, cobrables y sin marcar: las no cobrables se ven solo si se piden.
const COBRABLE = [
    { value: 'si', label: 'Cobrables', icon: <ThumbsUp size={14} />, iconColor: 'var(--cl-ok, #7DEAC0)' },
    { value: 'sin', label: 'Sin marcar', icon: <HelpCircle size={14} /> },
    { value: 'no', label: 'No cobrables', icon: <ThumbsDown size={14} />, iconColor: 'var(--cl-mal, #F5A99C)' },
];
const marcaDe = (c) => (c === true ? 'si' : c === false ? 'no' : 'sin');
const UPDATES = [
    { value: 'sin', label: 'Sin pedir', icon: <MessageSquare size={14} /> },
    { value: 'espera', label: 'Esperando', icon: <Clock size={14} />, iconColor: 'var(--cl-aviso, #F3D08A)' },
    { value: 'ok', label: 'Respondido', icon: <Reply size={14} />, iconColor: 'var(--cl-ok, #7DEAC0)' },
];
// El Pulso mide días de calendario, igual que el expediente de Fulfillment.
const ACTIVIDAD = [
    { value: 'con', label: 'Con actividad' },
    { value: 'sin', label: 'Sin actividad' },
    { value: 'd1', label: 'Hoy' },
    { value: 'ayer', label: 'Ayer' },
    ...[7, 14, 30].map(dias => ({ value: 'd' + dias, label: 'Últimos ' + dias + ' días', dias })),
    { value: 'mas30', label: 'Hace más de 30 días' },
    { value: 'sin_acceso', label: 'Sin acceso a la Academia' },
    { value: 'sin_datos', label: 'Sin datos' },
];
const diasSinActividad = item => item.academia?.dias_sin_actividad ?? null;
const actividadDe = item => {
    const d = diasSinActividad(item);
    if (d == null) return [item.academia?.estado || 'sin_datos'];
    const valores = ['con', ...ACTIVIDAD.filter(o => o.dias && d <= o.dias).map(o => o.value)];
    if (d === 0) valores.push('d1');
    if (d === 1) valores.push('ayer');
    if (d > 30) valores.push('mas30');
    return valores;
};
const inicial = () => grupo([nuevaRegla('vence')]);
const opcionesDe = (items, de) => [...new Set(items.map(de).filter(Boolean))].sort().map(v => ({ value: v, label: v }));
// Lo que suma un cliente dentro de un rango de días: sus cuotas del plan que caen ahí o, sin plan, el cobro agendado.
const montoEn = (item, a, b) => {
    const en = item.cuotas.filter(c => c.dias >= a && c.dias <= b);
    const plan = en.filter(c => !c.agendado);
    return (plan.length ? plan : en.slice(0, 1)).reduce((s, c) => s + (c.monto || 0), 0);
};

const isoHoy = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const diasDesdeHoy = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${isoHoy()}T00:00:00`)) / 864e5);

function seleccionarFechas(r, vals) {
    if (vals.includes('ventana') && vals.length > 1) {
        vals = r.vals.includes('ventana') ? vals.filter(v => v !== 'ventana') : ['ventana'];
    }
    return vals.includes('rango') ? { vals, desde: r.desde || isoHoy(), hasta: r.hasta || isoHoy() } : { vals };
}

function rangosDe(r) {
    return r.vals.map(v => {
        if (v === 'ventana') return [-(r.atras ?? 7), r.adelante ?? 7];
        if (v === 'rango') return [diasDesdeHoy(r.desde || isoHoy()), diasDesdeHoy(r.hasta || isoHoy())];
        return CUANDO.find(o => o.value === v)?.rango;
    }).filter(Boolean);
}

// Cada alternativa conserva su propio horizonte y su propia marca de cobro.
// Al combinar con Y hay como máximo cuatro combinaciones, incluso con grupos anidados.
const FECHA = 1, MARCA = 2;
function combinarCobros(op, pruebas) {
    return fila => {
        let coincidencias = op === 'o' ? [] : [0];
        for (const prueba of pruebas) {
            const ramas = prueba(fila);
            if (op === 'y' && !ramas.length) return [];
            const opciones = op === 'o' ? [...coincidencias, ...ramas]
                : coincidencias.flatMap(a => ramas.map(b => a | b));
            coincidencias = [...new Set(opciones)];
        }
        return coincidencias;
    };
}

function filtrarCuotas(item, acepta) {
    const cuotas = item.cuotas.filter(cuota => acepta({ ...item, cuota }));
    if (!cuotas.length) return [];
    const fila = { ...item, cuotas, cuota: cuotas[0] };
    return [{ ...fila, por_cobrar: montoEn(fila, -INF, INF), vencido: montoEn(fila, -INF, -1) }];
}

const cuando = (dias, fecha) => {
    if (dias < 0) return `${-dias} d tarde`;
    if (dias === 0) return 'Hoy';
    if (dias === 1) return 'Mañana';
    return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
};

const recordar = (k, def) => localStorage.getItem(`seguir:cuotas-${k}`) ?? def;
const useRecordado = (k, def) => {
    const [v, setV] = useState(() => recordar(k, def));
    return [v, (nuevo) => { setV(nuevo); localStorage.setItem(`seguir:cuotas-${k}`, nuevo); }];
};

const tipoDe = (item) => {
    const c = item.cuota, clave = claseDe(item), I = ICONO_CLASE[clave];
    const color = CLASES_COBRO.find(x => x.clave === clave).color;
    const numero = c.numero_pago || c.numero_cuota;
    const vencimiento = c.agendado ? 'Cobro agendado · ' : '';
    const sena = clave === 'sena';
    const txt = sena ? 'Seña' : 'Split';
    const pago = sena ? '1ª cuota pendiente' : numero ? 'Cuota ' + numero + (c.total_pagos ? '/' + c.total_pagos : '') : 'Saldo';
    const tip = vencimiento + (sena ? 'Primer pago para pasar a Split o Paid in Full' : 'Cuota pendiente del plan Split');
    return { color, icon: <I size={14} />, txt, pago, tip };
};

const Academia = ({ item }) => {
    const a = item.academia || {};
    if (a.estado === 'sin_acceso') return <span className="cz-act cz-act--mal" title="No tiene cuenta en la Academia"><i aria-hidden="true" />Sin acceso</span>;
    const d = diasSinActividad(item);
    if (d == null) return <span className="cz-act">{a.estado === 'sin' ? 'Sin actividad' : 'Sin datos'}</span>;
    const tono = d <= 7 ? 'ok' : d <= 30 ? 'medio' : 'mal';
    const txt = d === 0 ? 'Hoy' : d === 1 ? 'Ayer' : `Hace ${d} d`;
    return (
        <span className={`cz-act cz-act--${tono}`} title={`Última actividad · ${a.ultima_actividad} · ${a.ejecuciones} ejecuciones`}>
            <i aria-hidden="true" />{txt}
        </span>
    );
};

function Columnas({ ocultas, cambiar }) {
    const [abierto, abrir] = useState(false);
    const ancla = useRef(null);
    const ref = useEnPantalla();
    useCerrar(ancla, abierto, abrir);
    return <div className="rf-ancla" ref={ancla}>
        <Button icon={<Columns size={14} />} aria-expanded={abierto} onClick={() => abrir(!abierto)}>Columnas</Button>
        {abierto && <div ref={ref} className="rf-panel cz-columnas" role="dialog" aria-label="Columnas visibles">
            {COLUMNAS.filter(c => c.clave !== 'acciones' && c.clave !== 'cliente').map(c =>
                <button key={c.clave} type="button" role="switch" aria-checked={!ocultas.includes(c.clave)}
                    onClick={() => cambiar(ocultas.includes(c.clave) ? ocultas.filter(k => k !== c.clave) : [...ocultas, c.clave])}>
                    {c.label}<Switch checked={!ocultas.includes(c.clave)} />
                </button>)}
            <Button variant="ghost" onClick={() => cambiar([])}>Mostrar todas</Button>
        </div>}
    </div>;
}

// La barrita de urgencia: más atrasada, más alta su intensidad (0 a 1, tope a los 60 días).
const urgencia = (dias) => (dias >= 0 ? 0.25 : Math.min(1, 0.4 + (-dias / 60) * 0.6));

const CuotaFila = ({ item, orden, escalonar, elegido, onElegir, onOpen, ocultas, onPedir }) => {
    const c = item.cuota;
    const mas = item.cuotas.length - 1;
    const tipo = tipoDe(item);
    const g = grupoDe(c.dias);
    return (
        <tr className={`cz-fila cz-fila--${g.cls}${item.cobrable === false ? ' cz-fila--no' : ''}${elegido ? ' is-elegida' : ''}`} onClick={() => onOpen(item)}
            style={{ '--u': urgencia(c.dias), animationDelay: `${escalonar ? escalonDe(orden) : 0}ms` }}>
            <td className="cz-check" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" checked={elegido} onChange={onElegir} aria-label={`Elegir a ${item.lead_name}`} />
            </td>
            <td className="cz-cliente">
                <button type="button" className="cz-nombre" onClick={(e) => { e.stopPropagation(); onOpen(item); }}>{item.lead_name}</button>
                {item.programa_nombre && <small>{item.programa_nombre}</small>}
            </td>
            {!ocultas.includes('tipo') && <td className="cz-tipo" title={tipo.tip}>
                <span style={{ '--ct': tipo.color }}>{tipo.icon}{tipo.txt}</span><small>{tipo.pago}</small>
            </td>}
            {!ocultas.includes('vence') && <td className="cz-vence" title={c.fecha_vencimiento}><span>{cuando(c.dias, c.fecha_vencimiento)}</span></td>}
            {!ocultas.includes('monto') && <td className="cz-monto">
                {mas > 0 && <small title={money(item.por_cobrar) + ' en total'}>+{mas}</small>}
                <b>{money(c.monto)}</b>
            </td>}
            {[['setter', setterDe], ['closer', closerDe], ['fuente', origenDe]].map(([clave, leer]) =>
                !ocultas.includes(clave) && <td className="cz-dato" key={clave}>
                    <span title={leer(item)}>{leer(item) === 'Sin asignar' ? '—' : leer(item)}</span>
                </td>)}
            {!ocultas.includes('academia') && <td className="cz-acad"><Academia item={item} /></td>}
            <td className="cz-acciones" onClick={e => e.stopPropagation()}>
                <IconButton size="xs" className={'cz-gestionar cz-gestionar--' + marcaDe(item.cobrable)}
                    label={'Gestionar cobro de ' + item.lead_name} title="Marcar o pedir feedback"
                    icon={<MoreHorizontal size={16} />} onClick={() => onPedir([item])} />
            </td>
        </tr>
    );
};

const porTexto = leer => (a, b) => leer(a).localeCompare(leer(b), 'es', { numeric: true, sensitivity: 'base' });
const COLUMNAS = [
    { clave: 'cliente', label: 'Cliente', ordena: porTexto(i => i.lead_name || '') },
    { clave: 'tipo', label: 'Tipo', ordena: porTexto(i => tipoCobro(i) === 'sena' ? 'Seña' : 'Split ' + i.cuota.numero_pago) },
    { clave: 'vence', label: 'Vencimiento', ordena: (a, b) => a.cuota.dias - b.cuota.dias },
    { clave: 'monto', label: 'Monto', ordena: (a, b) => a.cuota.monto - b.cuota.monto, cls: 'cz-th--der' },
    { clave: 'setter', label: 'Setter', ordena: porTexto(setterDe) },
    { clave: 'closer', label: 'Closer', ordena: porTexto(closerDe) },
    { clave: 'fuente', label: 'Fuente', ordena: porTexto(origenDe) },
    { clave: 'academia', label: 'Última actividad', ordena: (a, b) => (diasSinActividad(a) ?? 1e6) - (diasSinActividad(b) ?? 1e6) },
    { clave: 'acciones', label: '', cls: 'cz-th--der' },
];

const normalizar = texto => (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const CuotasPorCobrar = ({ refreshKey = 0, onOpen, onResumen, busqueda = '', limpiarBusqueda, barraAlcance }) => {
    const [alcance, elegirAlcance] = useRecordado('alcance', 'mias');
    const [arbol, setArbol] = usePersonal('cuotas', inicial);
    const reglas = useMemo(() => hojas(arbol).filter(activa), [arbol]);
    const [datos, setDatos] = useState(() => leerCache(`${CLAVE}:${alcance}`)?.datos || null);
    const items = datos?.items ?? null;
    const puedeTodas = !!datos?.puede_ver_todas;
    const [entrando, abrirEntrada] = useVentanaDeEntrada();
    const sinCache = useRef(items === null);
    const [cargando, setCargando] = useState(false);
    const [recarga, setRecarga] = useState(0);
    const [pidiendo, setPidiendo] = useState(null);
    const [ocultas, setOcultas] = usePersonal('columnas-cobros', () => []);
    const [preferencia, setOrden] = usePersonal('orden-cobros', () => ({ col: 'vence', dir: 1 }));
    const orden = ocultas.includes(preferencia.col) ? { col: 'cliente', dir: 1 } : preferencia;
    // Las filas tildadas: «Pedir update» es para esas (Mario: «es de los específicos, no de todos»).
    const [elegidos, setElegidos] = useState(() => new Set());
    useEffect(() => setElegidos(new Set()), [busqueda]);
    const alternar = (id) => setElegidos(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const ordenar = col => setOrden(orden.col === col ? { col, dir: -orden.dir } : { col, dir: col === 'monto' ? -1 : 1 });

    const diasAdelante = Math.min(365, Math.max(14, ...reglas.filter(r => r.prop === 'vence').flatMap(rangosDe).map(r => r[1])));

    useEffect(() => {
        const actualizar = ({ detail: { clientId, uso } }) => {
            setDatos(prev => {
                if (!prev?.items.some(i => i.client_id === clientId)) return prev;
                const items = prev.items.map(i => i.client_id !== clientId ? i : {
                    ...i, academia: {
                        ...i.academia, estado: uso.ultima_actividad ? 'con' : 'sin', no_disponible: false,
                        ultima_actividad: uso.ultima_actividad?.slice(0, 10) ?? null,
                        dias_sin_actividad: uso.dias_sin_actividad, ejecuciones: uso.entregas ?? i.academia?.ejecuciones,
                    },
                });
                return { ...prev, items };
            });
        };
        window.addEventListener('academia:pulso', actualizar);
        return () => window.removeEventListener('academia:pulso', actualizar);
    }, []);

    useEffect(() => {
        let vivo = true;
        setCargando(true);
        api.get(`/closer/followups/cuotas?alcance=${alcance}&dias=${diasAdelante}`)
            .then(res => {
                if (!vivo) return;
                const nuevos = { items: res.data.items || [], puede_ver_todas: !!res.data.puede_ver_todas };
                setDatos(nuevos);
                if (sinCache.current) { sinCache.current = false; abrirEntrada(); }
                guardarCache(`${CLAVE}:${alcance}`, nuevos);
            })
            .catch(err => {
                console.error('Error cargando las cuotas por cobrar', err);
                if (vivo) setDatos(prev => ({ ...prev, items: prev?.items || [], error: true }));
            })
            .finally(() => { if (vivo) setCargando(false); });
        return () => { vivo = false; };
    }, [refreshKey, recarga, alcance, diasAdelante, abrirEntrada]);

    // Cambiar Mías / Todas: lo recordado de ese alcance al instante, o la lista actual atenuada hasta que llega.
    const cambiarAlcance = (v) => {
        if (v === alcance) return;
        setElegidos(new Set());
        const guardado = leerCache(`${CLAVE}:${v}`)?.datos;
        if (guardado) setDatos(guardado); else setCargando(true);
        abrirEntrada();
        elegirAlcance(v);
    };

    const propiedades = useMemo(() => [
        { clave: 'vence', label: 'Vencimiento', icon: <CalendarClock size={14} />, color: '#d9a441', tipo: 'lista', opciones: CUANDO,
            placeholder: 'Vencidas y próximos 7 días',
            seleccionar: seleccionarFechas },
        { clave: 'tipo', label: 'Tipo', icon: <Tag size={14} />, color: '#FF3FA4', tipo: 'lista', opciones: TIPOS, placeholder: 'Señas y Split', valor: tipoCobro },
        { clave: 'actividad', label: 'Actividad', icon: <Activity size={14} />, color: '#2fbf8f', tipo: 'lista',
            opciones: ACTIVIDAD, valor: actividadDe },
        { clave: 'pagos', label: 'Pagos', icon: <Wallet size={14} />, color: 'var(--cl-azul, #76A9FF)', tipo: 'lista',
            opciones: PAGOS, valor: pagosDe, ayuda: 'La seña o el primer abono por sí solos no cuentan como pagos anteriores.' },
        { clave: 'fuente', label: 'Fuente', tipo: 'lista', opciones: ['Workshop', 'Setting', 'Sin atribuir'].map(value => ({ value, label: value })), valor: fuenteDe },
        { clave: 'setter', label: 'Setter', tipo: 'lista', opciones: opcionesDe((items || []).flatMap(i =>
            i.cuotas.map(cuota => setterDe({ ...i, cuota }))), nombre => nombre), valor: setterDe },
        { clave: 'closer', label: 'Closer', tipo: 'lista', opciones: opcionesDe((items || []).flatMap(i =>
            i.cuotas.map(cuota => closerDe({ ...i, cuota }))), nombre => nombre), valor: closerDe },
        { clave: 'antiguedad', label: 'Ingresó', icon: <Hourglass size={14} />, color: '#8B5CF6', tipo: 'tiempo', unidad: 'meses',
            valor: (i) => (i.enrollment_date ? -diasDesdeHoy(String(i.enrollment_date).slice(0, 10)) : null) },
        { clave: 'ejecuciones', label: 'Ejecuciones', icon: <FileCheck size={14} />, color: '#3B82F6', tipo: 'numero', valor: (i) => i.academia?.ejecuciones },
        { clave: 'cobrable', label: 'Cobrabilidad', icon: <ThumbsUp size={14} />, color: '#2fbf8f', tipo: 'lista', opciones: COBRABLE, placeholder: 'Cobrables y sin marcar', valor: (i) => marcaDe(i.cobrable) },
        { clave: 'monto', label: 'Monto', icon: <DollarSign size={14} />, color: '#2fbf8f', tipo: 'numero', prefijo: '$', valor: (i) => i.cuota?.monto ?? 0 },
        { clave: 'programa', label: 'Programa', icon: <GraduationCap size={14} />, color: '#3B82F6', tipo: 'lista', opciones: opcionesDe(items || [], i => i.programa_nombre), valor: (i) => i.programa_nombre },
        { clave: 'update', label: 'Feedback', icon: <MessageSquare size={14} />, color: '#3B82F6', tipo: 'lista', opciones: UPDATES,
            valor: (i) => (!i.pedido ? 'sin' : i.pedido.respondido ? 'ok' : 'espera') },
        { clave: 'cobra', label: 'Cobra', icon: <UserCheck size={14} />, color: '#8B5CF6', tipo: 'lista', opciones: opcionesDe(items || [], i => i.cobra?.nombre), valor: (i) => i.cobra?.nombre },
    ], [items]);
    const consulta = normalizar(busqueda.trim());
    const acepta = useMemo(() => {
        const prueba = compilar(arbol, r => {
            if (r.prop === 'vence') {
                const rangos = rangosDe(r);
                return fila => rangos.some(([a, b]) => fila.cuota.dias >= a && fila.cuota.dias <= b) ? [FECHA] : [];
            }
            return fila => pasaReglas(fila, [r], propiedades) ? [r.prop === 'cobrable' ? MARCA : 0] : [];
        }, combinarCobros);
        return fila => {
            const requiere = (fila.cobrable === false ? MARCA : 0) | (fila.cuota.dias > CUANDO_DEFECTO[1] ? FECHA : 0);
            return (prueba ? prueba(fila) : [0]).some(rama => (rama & requiere) === requiere);
        };
    }, [arbol, propiedades]);
    const lista = useMemo(() => (items || []).flatMap(item => {
        if (consulta && !normalizar(item.lead_name).includes(consulta)) return [];
        return filtrarCuotas(item, acepta);
    }), [items, acepta, consulta]);
    const activos = reglas.length;
    const cambiarGrupos = nuevos => {
        setArbol(nuevos);
        setElegidos(new Set());
    };
    const limpiar = () => {
        limpiarBusqueda?.();
        cambiarGrupos(inicial());
        setOrden({ col: 'vence', dir: 1 });
    };

    const ordenada = useMemo(() => {
        const col = COLUMNAS.find(c => c.clave === orden.col);
        return col?.ordena ? [...lista].sort((a, b) => col.ordena(a, b) * orden.dir) : lista;
    }, [lista, orden]);

    const visiblesElegidos = lista.filter(i => elegidos.has(i.client_id));
    const todosElegidos = lista.length > 0 && visiblesElegidos.length === lista.length;
    const elegirTodos = () => setElegidos(todosElegidos ? new Set() : new Set(lista.map(i => i.client_id)));

    const total = lista.reduce((s, i) => s + (i.por_cobrar || 0), 0);
    const vencido = lista.reduce((s, i) => s + (i.vencido || 0), 0);
    const cuenta = useCuenta(total);

    // El contador superior mantiene su horizonte de 7 días. El riel resume la selección.
    useEffect(() => {
        if (!onResumen || items === null) return;
        const porClase = Object.fromEntries(CLASES_COBRO.map(c => [c.clave, { monto: 0, n: 0 }]));
        const porFuente = { Workshop: 0, Setting: 0, 'Sin atribuir': 0 };
        const pendientes = items.filter(i => i.cobrable !== false && montoEn(i, ...CUANDO_DEFECTO));
        const nVencidos = pendientes.filter(i => montoEn(i, -INF, -1)).length;
        for (const item of lista) {
            const parte = porClase[claseDe(item)];
            parte.monto += item.por_cobrar;
            parte.n += 1;
            const plan = item.cuotas.filter(c => !c.agendado);
            for (const cuota of plan.length ? plan : [item.cuota]) {
                porFuente[fuenteDe({ ...item, cuota })] += cuota.monto || 0;
            }
        }
        onResumen({ total, vencido, n: pendientes.length, nVencidos, porClase, porFuente, ids: new Set(items.map(i => i.client_id)) });
    }, [items, lista, total, vencido, onResumen]);

    const marcar = async (cuales, valor) => {
        const ids = new Set(cuales.map(i => i.client_id));
        const { data } = await api.post('/closer/followups/cuotas/cobrable', { client_ids: [...ids], cobrable: valor });
        if (data.marcados !== ids.size) throw new Error('No se actualizaron todas las marcas.');
        const cambiar = d => ({ ...d, items: d.items.map(i => ids.has(i.client_id) ? { ...i, cobrable: valor } : i) });
        setDatos(cambiar);
        guardarCache(`${CLAVE}:${alcance}`, cambiar(datos));
    };

    if (items === null) {
        return (
            <section className="sg-sec sg-sec--cuotas" aria-busy="true">
                <div className="sg-sec__cab">
                    <span className="sg-sec__ico" aria-hidden="true"><Wallet size={18} /></span>
                    <h3 className="flex-1">Cuotas</h3>
                </div>
                <div className="cz-tabla-caja" aria-hidden="true">
                    {[0, 1, 2, 3].map(i => (
                        <div key={i} className="cz-hueso">
                            <Hueso alto={16} ancho={16} radio={5} paso={i} />
                            <Hueso alto={14} ancho="28%" paso={i} />
                            <Hueso alto={22} ancho={90} radio={999} paso={i} style={{ marginLeft: 'auto' }} />
                            <Hueso alto={16} ancho={60} paso={i} />
                            <Hueso alto={30} ancho={110} radio={999} paso={i} />
                        </div>
                    ))}
                </div>
            </section>
        );
    }

    return (
        <section className="sg-sec sg-sec--cuotas">
            {puedeTodas && barraAlcance && createPortal(
                <Segmented size="sm" value={alcance} options={ALCANCES} onChange={cambiarAlcance} label="De quién" />, barraAlcance)}
            <div className="sg-cuotas__filtros">
                <GruposCobro clave="cuotas" arbol={arbol} cambiar={cambiarGrupos} propiedades={propiedades}
                    orden={orden} setOrden={setOrden} hoy={isoHoy()} limite={isoHoy(365)} limpiar={limpiar} />
                <Columnas ocultas={ocultas} cambiar={setOcultas} />
                <IconButton size="sm" label="Actualizar cobros y actividad" title="Actualizar cobros y actividad"
                    disabled={cargando} icon={<RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />}
                    onClick={() => setRecarga(n => n + 1)} />
                <span className="sg-cuotas__total">{lista.length} {lista.length === 1 ? 'cliente' : 'clientes'} · <b>{money(cuenta)}</b></span>
                {visiblesElegidos.length > 0 && <span className="sg-cuotas__tanda">
                    <Button variant="primary" onClick={() => setPidiendo(visiblesElegidos)}>Gestionar · {visiblesElegidos.length}</Button>
                </span>}
            </div>

            {(datos.error || items.some(i => i.academia?.no_disponible)) && <div role="status" className="sg-vacio st-vacio">
                {datos.error ? 'No se pudieron actualizar los cobros.' : 'La Academia no respondió. Falta confirmar la actividad.'}
                <button type="button" disabled={cargando} onClick={() => setRecarga(n => n + 1)}>Reintentar</button>
            </div>}
            {!datos.error && lista.length === 0 && <div className="sg-vacio st-vacio">
                {items.length ? 'No hay cuotas para esta selección.' : 'Nada por cobrar.'}
                {(consulta || activos > 0) && <button type="button" onClick={limpiar}>Limpiar filtros</button>}
            </div>}
            {lista.length > 0 && (
                <CajaDesplazable className="cz-tabla-caja cz-desplazable" claseArriba="cz-scroll">
                    <table className="cz-tabla" aria-busy={cargando}>
                        <thead>
                            <tr>
                                <th className="cz-check" scope="col">
                                    <input type="checkbox" checked={todosElegidos} aria-label="Elegir todas"
                                        ref={(el) => { if (el) el.indeterminate = visiblesElegidos.length > 0 && !todosElegidos; }}
                                        onChange={elegirTodos} />
                                </th>
                                {COLUMNAS.filter(col => !ocultas.includes(col.clave)).map(col => (
                                    <th key={col.clave} className={col.cls} scope="col"
                                        aria-sort={orden.col === col.clave ? (orden.dir > 0 ? 'ascending' : 'descending') : undefined}>
                                        {col.ordena ? (
                                            <button type="button" onClick={() => ordenar(col.clave)} className={orden.col === col.clave ? 'is-activo' : ''}>
                                                {col.label}
                                                {orden.col === col.clave && (orden.dir > 0 ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" />)}
                                            </button>
                                        ) : col.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {ordenada.map((item, i) => (
                                <CuotaFila key={item.client_id} item={item} orden={i} escalonar={entrando} elegido={elegidos.has(item.client_id)}
                                    onElegir={() => alternar(item.client_id)} onOpen={onOpen} ocultas={ocultas} onPedir={setPidiendo} />
                            ))}
                        </tbody>
                    </table>
                </CajaDesplazable>
            )}

            {pidiendo && (
                <PedirUpdateCobro items={pidiendo} onMarcar={marcar} onCerrar={() => setPidiendo(null)}
                    onEnviado={() => { setPidiendo(null); setElegidos(new Set()); setRecarga(n => n + 1); }} />
            )}
        </section>
    );
};

export default CuotasPorCobrar;
