// Cuotas por cobrar, arriba de todo en Seguir (Mario, 12/12/2026: «lo primero que me debería aparecer es
// las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le toca pagar hoy»). Una tarjeta por
// cliente; tocarla abre su cobro (el mismo modal de «Cobros»). «Mías» por defecto; un admin puede ver «Todas».
// Filtros (ADR-W572): cuándo vence (o venció), señas por convertir o cuotas de quienes ya pagan, y si es
// cobrable. Cada tarjeta se marca cobrable o no, y «Pedir update» le pregunta a quien le cobra qué pasó.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, ArrowDown, ArrowUp, CalendarClock, CalendarDays, CircleDashed, CircleDollarSign, Clock, Activity, DollarSign, FileCheck, GraduationCap, HelpCircle, Hourglass, MessageSquare, Reply, PhoneCall, Repeat, Send, Tag, ThumbsDown, ThumbsUp, UserCheck, Wallet } from 'lucide-react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button, Input, InputGroup, Segmented, Select } from '../../../components/standard';
import toast from 'react-hot-toast';
import { Hueso, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import api from '../../../services/api';
import { guardarCache, leerCache } from '../../../services/cacheDeVistas';
import { money } from './seguimientosPiezas';
import { CLASES_COBRO, useCuenta } from './RailSeguir';
import PedirUpdateCobro from './PedirUpdateCobro';
import Reglas, { nuevaRegla, pasaReglas, reglaActiva, useReglas } from './Reglas';

const CLAVE = 'closer:cuotas-por-cobrar';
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
    { value: 'hoy', label: 'Vencen hoy', rango: [0, 0], icon: porVencer, iconColor: '#F3D08A' },
    { value: 'prox7', label: 'Por vencer · 7 días', rango: [0, 7], icon: porVencer, iconColor: '#7DEAC0' },
    { value: 'prox14', label: 'Por vencer · 14 días', rango: [0, 14], icon: porVencer, iconColor: '#7DEAC0' },
    { value: 'venc7', label: 'Vencidas · últimos 7 días', rango: [-7, -1], icon: vencida, iconColor: '#F5A99C' },
    { value: 'venc30', label: 'Vencidas · último mes', rango: [-30, -1], icon: vencida, iconColor: '#F5A99C' },
    { value: 'venc45', label: 'Vencidas · hasta 45 días', rango: [-45, -1], icon: vencida, iconColor: '#F5A99C' },
    { value: 'venc30mas', label: 'Vencidas · más de 30 días', rango: [-INF, -31], icon: vencida, iconColor: '#F5A99C' },
    { value: 'vencidas', label: 'Todas las vencidas', rango: [-INF, -1], icon: vencida, iconColor: '#F5A99C' },
    { value: 'rango', label: 'Elegir fechas…', rango: null, icon: <CalendarDays size={14} /> },
];
// Qué es lo que se cobra (Mario, 13/12/2026): una seña por convertir, la cuota de alguien que todavía no pagó
// ninguna, o la de alguien que ya viene pagando. Se tildan varias; sin ninguna, todas.
const ICONO_CLASE = { sena: CircleDollarSign, nuevas: CircleDashed, pagando: Repeat };
const TIPOS = CLASES_COBRO.map(c => { const I = ICONO_CLASE[c.clave]; return { value: c.clave, label: c.label, icon: <I size={14} />, iconColor: c.color }; });
export const claseDe = (item) => (item.tras_sena ? 'sena'
    : (item.ya_pago ?? (item.cuotas || []).some(c => !c.agendado && c.numero_cuota > 1)) ? 'pagando' : 'nuevas');
// Sin nada tildado, cobrables y sin marcar: las no cobrables se ven solo si se piden.
const COBRABLE = [
    { value: 'si', label: 'Cobrables', icon: <ThumbsUp size={14} />, iconColor: '#7DEAC0' },
    { value: 'sin', label: 'Sin marcar', icon: <HelpCircle size={14} /> },
    { value: 'no', label: 'No cobrables', icon: <ThumbsDown size={14} />, iconColor: '#F5A99C' },
];
const marcaDe = (c) => (c === true ? 'si' : c === false ? 'no' : 'sin');
const UPDATES = [
    { value: 'sin', label: 'Sin pedir', icon: <MessageSquare size={14} /> },
    { value: 'espera', label: 'Esperando', icon: <Clock size={14} />, iconColor: '#F3D08A' },
    { value: 'ok', label: 'Respondido', icon: <Reply size={14} />, iconColor: '#7DEAC0' },
];
// Las reglas de la primera vez: «Vence» sola (vencidas y próximos 7 días). Lo que se había elegido con los
// desplegables de antes (ADR-W573) pasa a ser sus reglas.
// Actividad en la Academia (ADR-W575): hace cuánto se lo vio estudiar, según la foto que guarda Work.
const ACTIVIDAD = [
    { value: 'd1', label: 'Últimas 24 horas', dias: 1 },
    { value: 'd7', label: 'Últimos 7 días', dias: 7 },
    { value: 'd14', label: 'Últimos 14 días', dias: 14 },
    { value: 'd30', label: 'Últimos 30 días', dias: 30 },
    { value: 'mas30', label: 'Hace más de 30 días' },
    { value: 'sin', label: 'Sin actividad vista' },
    { value: 'sin_acceso', label: 'Sin acceso a la Academia' },
].map(o => ({ ...o, icon: <Activity size={14} />, iconColor: o.dias ? '#7DEAC0' : o.value === 'mas30' ? '#F3D08A' : '#F5A99C' }));
const diasSinActividad = (item) => {
    const u = item.academia?.ultima_actividad;
    return u ? Math.max(0, (Date.now() - new Date(/Z|[+-]\d\d:?\d\d$/.test(u) ? u : `${u}Z`).getTime()) / 864e5) : null;
};
const actividadDe = (item) => {
    if (item.academia?.estado === 'sin_acceso') return ['sin_acceso'];
    const d = diasSinActividad(item);
    if (d == null) return ['sin'];
    const en = ACTIVIDAD.filter(o => o.dias && d <= o.dias).map(o => o.value);
    return en.length ? en : ['mas30'];
};
const viejo = (k) => { try { const x = JSON.parse(localStorage.getItem(`seguir:cuotas-${k}`) || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
const reglasPorDefecto = () => [nuevaRegla('vence')];
const reglasIniciales = () => [nuevaRegla('vence', { vals: viejo('cuandos') }),
    ...[['tipo', 'clases'], ['cobrable', 'marcas']].flatMap(([prop, k]) => (viejo(k).length ? [nuevaRegla(prop, { vals: viejo(k) })] : []))];
const opcionesDe = (items, de) => [...new Set(items.map(de).filter(Boolean))].sort().map(v => ({ value: v, label: v }));
// Lo que suma un cliente dentro de un rango de días: sus cuotas del plan que caen ahí o, sin plan, el cobro agendado.
const montoEn = (item, a, b) => {
    const en = item.cuotas.filter(c => c.dias >= a && c.dias <= b);
    const plan = en.filter(c => !c.agendado);
    return (plan.length ? plan : en.slice(0, 1)).reduce((s, c) => s + (c.monto || 0), 0);
};

const isoHoy = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const diasDesdeHoy = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${isoHoy()}T00:00:00`)) / 864e5);

const cuando = (dias, fecha) => {
    if (dias < 0) return `${-dias}d atrasada`;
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
    const cuota = item.cuotas_plan ? `Cuota ${c.numero_cuota} de ${item.cuotas_plan}` : c.numero_cuota ? `Cuota ${c.numero_cuota}` : 'Cuota';
    if (c.agendado) return { color, icon: <PhoneCall size={15} />, txt: clave === 'sena' ? 'Seña · agendado' : 'Agendado', tip: 'Cobro agendado para esta fecha' };
    if (clave === 'sena') return { color, icon: <I size={15} />, txt: 'Seña', tip: 'Dejó una seña: le toca pagar el resto' };
    return { color, icon: <I size={15} />, txt: cuota, tip: clave === 'pagando' ? 'Ya viene pagando sus cuotas' : 'Todavía no pagó ninguna cuota' };
};

const Pedido = ({ pedido }) => {
    if (!pedido) return <span className="cz-nada" aria-label="Sin update">—</span>;
    if (pedido.respondido) {
        return <span className="cz-pedido cz-pedido--ok" title={pedido.respuesta || ''}><Reply size={12} aria-hidden="true" />{pedido.para || 'Respondió'}</span>;
    }
    return <span className="cz-pedido cz-pedido--espera" title="Update pedido, sin respuesta todavía"><Clock size={12} aria-hidden="true" />{pedido.para || 'Triage'}</span>;
};

// Actividad en la Academia: un punto (verde hasta 7 días, ámbar hasta 30, rojo después) y hace cuánto; al lado, las ejecuciones.
const Academia = ({ item }) => {
    const a = item.academia || {};
    if (a.estado === 'sin_acceso') return <span className="cz-act cz-act--mal" title="No tiene cuenta en la Academia"><i aria-hidden="true" />Sin acceso</span>;
    const d = diasSinActividad(item);
    if (d == null) return <span className="cz-nada" title="Sin actividad vista en la Academia">—</span>;
    const tono = d <= 7 ? 'ok' : d <= 30 ? 'medio' : 'mal';
    const txt = d < 1 ? 'hoy' : d < 2 ? 'ayer' : `hace ${Math.round(d)} d`;
    return (
        <span className={`cz-act cz-act--${tono}`} title={`Última actividad vista ${txt}${a.racha ? ` · racha de ${a.racha} días` : ''}`}>
            <i aria-hidden="true" />{txt}
            {a.ejecuciones > 0 && <small title={`${a.ejecuciones} ejecuciones subidas`}><FileCheck size={11} aria-hidden="true" />{a.ejecuciones}</small>}
        </span>
    );
};

// 👍 / 👎 en una sola píldora: marcan cobrable o no; tocar la marcada la quita.
export const Voto = ({ valor, onVotar, etiqueta = '' }) => (
    <span className="cz-voto" role="group" aria-label="¿Cobrable?">
        <button type="button" className="cz-voto__si" aria-pressed={valor === true} title={valor === true ? 'Cobrable · tocá para quitar' : `Marcar ${etiqueta}cobrable`}
            onClick={(e) => { e.stopPropagation(); onVotar(valor === true ? null : true); }}><ThumbsUp size={14} aria-hidden="true" /></button>
        <button type="button" className="cz-voto__no" aria-pressed={valor === false} title={valor === false ? 'No cobrable · tocá para quitar' : `Marcar ${etiqueta}no cobrable`}
            onClick={(e) => { e.stopPropagation(); onVotar(valor === false ? null : false); }}><ThumbsDown size={14} aria-hidden="true" /></button>
    </span>
);

// La barrita de urgencia: más atrasada, más alta su intensidad (0 a 1, tope a los 60 días).
const urgencia = (dias) => (dias >= 0 ? 0.25 : Math.min(1, 0.4 + (-dias / 60) * 0.6));

const CuotaFila = ({ item, orden, escalonar, elegido, onElegir, onOpen, onMarcar, onPedir }) => {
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
            <td className="cz-tipo"><span title={tipo.tip} style={{ '--ct': tipo.color }}>{tipo.icon}{tipo.txt}</span></td>
            <td className="cz-vence"><span>{cuando(c.dias, c.fecha_vencimiento)}</span></td>
            <td className="cz-monto">
                {mas > 0 && <small title={`${mas} cuota${mas === 1 ? '' : 's'} más · ${money(item.por_cobrar)} en total`}>+{mas}</small>}
                <b>{money(c.monto)}</b>
            </td>
            <td className="cz-acad"><Academia item={item} /></td>
            <td className="cz-update"><Pedido pedido={item.pedido} /></td>
            <td className="cz-acciones">
                <Voto valor={item.cobrable} onVotar={(v) => onMarcar([item], v)} />
                <button type="button" className="cz-pedir" title={`Pedir update${item.cobra ? ` a ${item.cobra.nombre}` : ''}`}
                    aria-label={`Pedir update de ${item.lead_name}`} onClick={(e) => { e.stopPropagation(); onPedir([item]); }}>
                    <Send size={14} aria-hidden="true" />
                </button>
            </td>
        </tr>
    );
};

const COLUMNAS = [
    { clave: 'cliente', label: 'Cliente', ordena: (a, b) => a.lead_name.localeCompare(b.lead_name, 'es') },
    { clave: 'tipo', label: 'Tipo' },
    { clave: 'vence', label: 'Vence', ordena: (a, b) => a.cuota.dias - b.cuota.dias },
    { clave: 'monto', label: 'Monto', ordena: (a, b) => a.cuota.monto - b.cuota.monto, cls: 'cz-th--der' },
    { clave: 'academia', label: 'Academia', ordena: (a, b) => (diasSinActividad(a) ?? 1e6) - (diasSinActividad(b) ?? 1e6) },
    { clave: 'update', label: 'Update' },
    { clave: 'acciones', label: '', cls: 'cz-th--der' },
];

const normalizar = texto => (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ORDENES = [
    ['vence', 'Vencimiento más antiguo', 'Vencimiento más reciente'],
    ['monto', 'Menor monto', 'Mayor monto'],
    ['cliente', 'Cliente A–Z', 'Cliente Z–A'],
    ['academia', 'Actividad reciente', 'Menos actividad'],
].flatMap(([col, asc, desc]) => [
    { value: col + ':1', label: asc, icon: <ArrowUp size={14} /> },
    { value: col + ':-1', label: desc, icon: <ArrowDown size={14} /> },
]);

const CuotasPorCobrar = ({ refreshKey = 0, onOpen, onResumen }) => {
    const [alcance, elegirAlcance] = useRecordado('alcance', 'mias');
    const [reglas, setReglas] = useReglas('seguir:cuotas-reglas', reglasIniciales);
    const cuandoF = [...new Set(reglas.filter(r => r.prop === 'vence').flatMap(r => r.vals))];
    const conRango = cuandoF.includes('rango');
    const [desde, setDesde] = useRecordado('desde', isoHoy());
    const [hasta, setHasta] = useRecordado('hasta', isoHoy());
    const periodos = CUANDO.filter(o => cuandoF.includes(o.value)).map(o =>
        o.value === 'rango' ? `${desde} – ${hasta}` : o.label);
    const [datos, setDatos] = useState(() => leerCache(`${CLAVE}:${alcance}`)?.datos || null);
    const items = datos?.items ?? null;
    const puedeTodas = !!datos?.puede_ver_todas;
    const [entrando, abrirEntrada] = useVentanaDeEntrada();
    const sinCache = useRef(items === null);
    const [cargando, setCargando] = useState(false);
    const [recarga, setRecarga] = useState(0);
    const [pidiendo, setPidiendo] = useState(null);
    const [orden, setOrden] = useState({ col: 'vence', dir: 1 });
    const [busqueda, setBusqueda] = useState('');
    const [estado, setEstado] = useState('todo');
    const [verFiltros, setVerFiltros] = useState(() => reglas.some(r => r.vals.length || r.n !== ''));
    // Las filas tildadas: «Pedir update» es para esas (Mario: «es de los específicos, no de todos»).
    const [elegidos, setElegidos] = useState(() => new Set());
    const alternar = (id) => setElegidos(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const ordenar = (col) => setOrden(o => (o.col === col ? { col, dir: -o.dir } : { col, dir: col === 'monto' ? -1 : 1 }));

    // Cuántos días hacia adelante hacen falta: 14 para los filtros fijos, hasta la fecha elegida con «Elegir fechas».
    const diasAdelante = conRango ? Math.min(365, Math.max(14, diasDesdeHoy(hasta))) : 14;

    useEffect(() => {
        let vivo = true;
        api.get(`/closer/followups/cuotas?alcance=${alcance}&dias=${diasAdelante}`)
            .then(res => {
                if (!vivo) return;
                const nuevos = { items: res.data.items || [], puede_ver_todas: !!res.data.puede_ver_todas };
                setDatos(nuevos);
                if (sinCache.current) { sinCache.current = false; abrirEntrada(); }
                guardarCache(`${CLAVE}:${alcance}`, nuevos);
            })
            .catch(err => { console.error('Error cargando las cuotas por cobrar', err); if (vivo) setDatos(prev => prev || { items: [] }); })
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

    const rangos = cuandoF.length === 0 ? [CUANDO_DEFECTO] : cuandoF.map(v => (v === 'rango'
        ? [diasDesdeHoy(desde <= hasta ? desde : hasta), diasDesdeHoy(desde <= hasta ? hasta : desde)]
        : CUANDO.find(o => o.value === v)?.rango)).filter(Boolean);
    const claveRangos = JSON.stringify(rangos);

    // Qué se puede mirar en una regla. «Vence» elige además cuál de las cuotas del cliente se muestra, y sin una
    // regla de «Cobrable» las no cobrables quedan afuera: por eso esas dos se resuelven acá y no en `pasaReglas`.
    const propiedades = useMemo(() => [
        { clave: 'vence', label: 'Vence', icon: <CalendarClock size={14} />, color: '#d9a441', tipo: 'lista', opciones: CUANDO, placeholder: 'Vencidas y próximos 7 días' },
        { clave: 'tipo', label: 'Tipo', icon: <Tag size={14} />, color: '#FF3FA4', tipo: 'lista', opciones: TIPOS, placeholder: 'Señas y cuotas', valor: claseDe },
        { clave: 'antiguedad', label: 'Ingresó', icon: <Hourglass size={14} />, color: '#8B5CF6', tipo: 'tiempo', unidad: 'meses',
            valor: (i) => (i.enrollment_date ? -diasDesdeHoy(String(i.enrollment_date).slice(0, 10)) : null) },
        { clave: 'actividad', label: 'Actividad', icon: <Activity size={14} />, color: '#2fbf8f', tipo: 'lista', opciones: ACTIVIDAD, placeholder: 'Cualquiera', valor: actividadDe },
        { clave: 'ejecuciones', label: 'Ejecuciones', icon: <FileCheck size={14} />, color: '#3B82F6', tipo: 'numero', valor: (i) => i.academia?.ejecuciones ?? 0 },
        { clave: 'cobrable', label: 'Cobrable', icon: <ThumbsUp size={14} />, color: '#2fbf8f', tipo: 'lista', opciones: COBRABLE, placeholder: 'Cobrables y sin marcar', valor: (i) => marcaDe(i.cobrable) },
        { clave: 'monto', label: 'Monto', icon: <DollarSign size={14} />, color: '#2fbf8f', tipo: 'numero', prefijo: '$', valor: (i) => i.cuota?.monto ?? 0 },
        { clave: 'programa', label: 'Programa', icon: <GraduationCap size={14} />, color: '#3B82F6', tipo: 'lista', opciones: opcionesDe(items || [], i => i.programa_nombre), valor: (i) => i.programa_nombre },
        { clave: 'update', label: 'Update', icon: <MessageSquare size={14} />, color: '#3B82F6', tipo: 'lista', opciones: UPDATES,
            valor: (i) => (!i.pedido ? 'sin' : i.pedido.respondido ? 'ok' : 'espera') },
        { clave: 'cobra', label: 'Cobra', icon: <UserCheck size={14} />, color: '#8B5CF6', tipo: 'lista', opciones: opcionesDe(items || [], i => i.cobra?.nombre), valor: (i) => i.cobra?.nombre },
    ], [items]);
    const claveReglas = JSON.stringify(reglas);
    // Un cliente entra si alguna de sus cuotas cae en el rango; la tarjeta muestra la primera que cae.
    const consulta = normalizar(busqueda.trim());
    const resultados = useMemo(() => (items || []).flatMap(item => {
        if (consulta && !normalizar(item.lead_name).includes(consulta)) return [];
        const c = item.cuotas.find(x => rangos.some(([a, b]) => x.dias >= a && x.dias <= b));
        if (!c) return [];
        if (item.cobrable === false && !reglas.some(r => r.prop === 'cobrable' && r.vals.length)) return [];
        const fila = { ...item, cuota: c };
        return pasaReglas(fila, reglas.filter(r => r.prop !== 'vence'), propiedades) ? [fila] : [];
    }), [items, claveRangos, claveReglas, propiedades, consulta]); // eslint-disable-line react-hooks/exhaustive-deps

    const lista = useMemo(() => resultados.filter(i => estado === 'todo' || grupoDe(i.cuota.dias).clave === estado), [resultados, estado]);
    const estados = [
        { value: 'todo', label: 'Total', count: resultados.length },
        ...GRUPOS.map(g => ({
            value: g.clave, label: g.label, count: resultados.filter(i => g.es(i.cuota.dias)).length,
            icon: <i className={`sg-tipo__cab--${g.cls}`} aria-hidden="true" />,
        })),
    ];
    const activos = reglas.filter(r => reglaActiva(r, propiedades.find(p => p.clave === r.prop))).length;
    const limpiar = () => {
        setBusqueda('');
        setEstado('todo');
        setReglas(reglasPorDefecto());
        setElegidos(new Set());
    };

    const ordenada = useMemo(() => {
        const col = COLUMNAS.find(c => c.clave === orden.col);
        return col?.ordena ? [...lista].sort((a, b) => col.ordena(a, b) * orden.dir) : lista;
    }, [lista, orden]);

    const visiblesElegidos = lista.filter(i => elegidos.has(i.client_id));
    const todosElegidos = lista.length > 0 && visiblesElegidos.length === lista.length;
    const elegirTodos = () => setElegidos(todosElegidos ? new Set() : new Set(lista.map(i => i.client_id)));
    const objetivo = visiblesElegidos.length ? visiblesElegidos : lista;

    const total = lista.reduce((s, i) => s + (i.por_cobrar || 0), 0);
    const vencido = lista.reduce((s, i) => s + (i.vencido || 0), 0);
    const cuenta = useCuenta(total);

    // Para el riel y las pestañas: lo cobrable vencido y de los próximos 7 días, por clase; y quiénes están acá.
    useEffect(() => {
        if (!onResumen || items === null) return;
        const porClase = Object.fromEntries(CLASES_COBRO.map(c => [c.clave, { monto: 0, n: 0 }]));
        let suma = 0, venc = 0, n = 0, nVencidos = 0;
        items.forEach(item => {
            if (item.cobrable === false) return;
            const m = montoEn(item, ...CUANDO_DEFECTO);
            if (!m) return;
            const k = porClase[claseDe(item)];
            const v = montoEn(item, -INF, -1);
            k.monto += m; k.n += 1; suma += m; n += 1; venc += v; if (v) nVencidos += 1;
        });
        onResumen({ total: suma, vencido: venc, n, nVencidos, porClase, ids: new Set(items.map(i => i.client_id)) });
    }, [items, onResumen]);

    // Marcar cobrable / no cobrable / sin marcar, una tarjeta o todas las filtradas. Se ve al instante y se
    // deshace si el servidor no la guarda.
    const marcar = (cuales, valor) => {
        const ids = new Set(cuales.map(i => i.client_id));
        const antes = datos;
        const cambiar = (d) => ({ ...d, items: d.items.map(i => (ids.has(i.client_id) ? { ...i, cobrable: valor } : i)) });
        setDatos(cambiar);
        api.post('/closer/followups/cuotas/cobrable', { client_ids: [...ids], cobrable: valor })
            .then(() => {
                guardarCache(`${CLAVE}:${alcance}`, cambiar(antes));
                if (ids.size > 1) toast.success(`${ids.size} marcadas como ${valor ? 'cobrables' : valor === false ? 'no cobrables' : 'sin marcar'}`);
            })
            .catch(() => { setDatos(antes); toast.error('No se pudo guardar la marca'); });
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
            <div className="sg-sec__cab">
                <span className="sg-sec__ico" aria-hidden="true"><Wallet size={18} /></span>
                <h3 className="min-w-0">Cuotas</h3>
                {puedeTodas && <Segmented size="sm" value={alcance} options={ALCANCES} onChange={cambiarAlcance} label="De quién" />}
                <span className="sg-cuotas__total" title={vencido > 0 ? `${money(vencido)} ya vencido` : undefined}>
                    {vencido > 0 && total > 0 && <span className="sg-cuotas__barra" aria-hidden="true"><i style={{ width: `${Math.round((vencido / total) * 100)}%` }} /></span>}
                    <span>Por cobrar</span><b>{money(cuenta)}</b>
                </span>
            </div>

            <div className="cz-navegacion">
                <Segmented className="cz-estados" value={estado} options={estados} label="Estado de las cuotas"
                    onChange={v => { setEstado(v); setElegidos(new Set()); }} />
                <span className="cz-periodo" title={periodos.join(' · ')}>
                    {periodos.length > 1 ? `${periodos.length} períodos elegidos` : periodos[0] || 'Vencidas y próximos 7 días'}
                </span>
            </div>
            <div className="cz-herramientas">
                <InputGroup prefix={<Search size={16} aria-hidden="true" />}>
                    <input type="search" placeholder="Buscar cliente" aria-label="Buscar cliente" value={busqueda}
                        onChange={e => { setBusqueda(e.target.value); setElegidos(new Set()); }} />
                </InputGroup>
                <Select size="sm" label="Ordenar cuotas" options={ORDENES} value={orden.col + ':' + orden.dir}
                    onChange={v => {
                        const [col, dir] = v.split(':');
                        setOrden({ col, dir: Number(dir) });
                    }} />
                <Button icon={<SlidersHorizontal size={15} />} aria-expanded={verFiltros} onClick={() => setVerFiltros(!verFiltros)}>
                    Filtros{activos > 0 && ` · ${activos}`}
                </Button>
            </div>
            <div className="sg-cuotas__filtros">
                {verFiltros && <Reglas elegirPropiedad props={propiedades} reglas={reglas} porDefecto={reglasPorDefecto} etiqueta="Filtros de cuotas"
                    onChange={r => {
                        setReglas(r);
                        setEstado('todo');
                        setElegidos(new Set());
                    }}
                    extra={(r) => r.prop === 'vence' && r.vals.includes('rango') && (
                        <span className="sg-cuotas__fechas">
                            <Input variant="date" type="date" value={desde} max={hasta} onChange={(e) => e.target.value && setDesde(e.target.value)} aria-label="Desde" />
                            <span aria-hidden="true">→</span>
                            <Input variant="date" type="date" value={hasta} min={desde} onChange={(e) => e.target.value && setHasta(e.target.value)} aria-label="Hasta" />
                        </span>
                    )} />}
                {lista.length > 0 && (
                    <span className="sg-cuotas__tanda">
                        <span className={`cz-tanda__txt${visiblesElegidos.length ? ' is-elegidas' : ''}`}>
                            {visiblesElegidos.length ? `${visiblesElegidos.length} elegida${visiblesElegidos.length === 1 ? '' : 's'}` : `Las ${lista.length}`}
                        </span>
                        <Voto valor={undefined} etiqueta={`${visiblesElegidos.length ? 'las elegidas' : `las ${lista.length}`} como `}
                            onVotar={(v) => v !== null && marcar(objetivo, v)} />
                        <button type="button" className="cz-pedir cz-pedir--ancho" disabled={!visiblesElegidos.length}
                            title={visiblesElegidos.length ? 'Preguntar en Ágora qué pasó con las elegidas' : 'Tildá las filas a las que querés pedir update'}
                            onClick={() => setPidiendo(visiblesElegidos)}>
                            <Send size={14} aria-hidden="true" />Pedir update{visiblesElegidos.length ? ` · ${visiblesElegidos.length}` : ''}
                        </button>
                    </span>
                )}
            </div>

            {lista.length === 0 && <div className="sg-vacio st-vacio">
                {items.length ? 'No hay cuotas para esta selección.' : 'Nada por cobrar.'}
                {(consulta || activos > 0 || estado !== 'todo') && <button type="button" onClick={limpiar}>Limpiar filtros</button>}
            </div>}
            {lista.length > 0 && (
                <div className="cz-tabla-caja" style={{ opacity: cargando ? 0.45 : 1 }}>
                    <table className="cz-tabla">
                        <thead>
                            <tr>
                                <th className="cz-check" scope="col">
                                    <input type="checkbox" checked={todosElegidos} aria-label="Elegir todas"
                                        ref={(el) => { if (el) el.indeterminate = visiblesElegidos.length > 0 && !todosElegidos; }}
                                        onChange={elegirTodos} />
                                </th>
                                {COLUMNAS.map(col => (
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
                                    onElegir={() => alternar(item.client_id)} onOpen={onOpen} onMarcar={marcar} onPedir={setPidiendo} />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {pidiendo && (
                <PedirUpdateCobro items={pidiendo} onCerrar={() => setPidiendo(null)}
                    onEnviado={() => { setPidiendo(null); setElegidos(new Set()); setRecarga(n => n + 1); }} />
            )}
        </section>
    );
};

export default CuotasPorCobrar;
