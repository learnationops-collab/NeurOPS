import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Download, Inbox, Plus, Rows, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
// El ícono "i" es el `Tip` compartido: la burbuja va en un portal porque acá cae al final de la
// barra, pegada al borde derecho, y antes se cortaba (ver `Tip.jsx`).
import { FalloCarga, Tip, fmt } from './Shared';
import { DIMENSION_PROPIA, TABLAS_POR_ROL, defDe, valoresVigentes } from './tablasDef';
import { defDeTabla } from './tablasSetter';
import FiltroCompleto from './FiltroCompleto';
import TotalesTira from './TotalesTira';
import { totalesDe } from './totalesRevisar';
import { admiteLeads, defDeLeads, leadsDe, quienEs } from './leadsDeAgendas';
import PanelExportar from './PanelExportar';
import { useEnPantalla } from '../../../components/ui/useEnPantalla';
import RevisarLista, { EsqueletoRevisar, claveDe } from './RevisarLista';
import { columnasOrdenables, ordenarFilas, siguienteOrden } from './ordenFilas';
import MenuOrdenar from './MenuOrdenar';
import AcademiaBarra, { SelectorColumnas } from './AcademiaBarra';
import { useGruposElegidos } from '../../../components/listas/useGruposElegidos';
import { MODOS_CUMPLE, aplicarFiltros, hayCondiciones, modoCumple, rotuloDe, rotuloModo } from './filtroFacetas';

// La definición de las tablas vive en `tablasDef.js` (ver su docstring). Se re-exporta lo que ya
// importaban otros archivos por este camino, para no mover los imports de media pantalla.
export { TABLAS_POR_ROL, duplicadasDe, estadoDeAgenda, fueConfirmada, asistio, presento, respondio,
    cualificado } from './tablasDef';
// `ChipTono` se fue con la celda a `RevisarLista.jsx`; se re-exporta porque `LeadModal` la pide
// por este camino.
export { ChipTono } from './RevisarLista';

/**
 * Revisar: el libro de registros con UNA barra (Filtros, Agrupar, Ordenar, Vista) y la tira de totales de
 * lo filtrado arriba de la tabla. Todo lo que recorta la lista vive en la ventana «Filtros» (ADR-W424).
 *
 * Todo el filtrado (búsqueda, facetas y filtro rápido) se hace en el cliente sobre las filas del
 * período, que ya vienen del backend. Eso es lo que permite que los contadores del filtro rápido,
 * el "mostrando X de Y" y los totales se recalculen juntos con el mismo conjunto de filas: si cada
 * uno consultara por su cuenta, podrían discrepar.
 *
 * Los totales cuentan EXACTAMENTE las filas que muestra la lista: período, búsqueda, facetas y
 * filtro rápido. Hasta el 30/09/2026 ignoraban el filtro rápido (se lo tomaba como un atajo de
 * lectura); el usuario pidió que la tira muestre los datos según lo que se está filtrando, así que
 * con «Con deuda» elegido, la deuda de la tira es la de esa lista y su cuenta es la de "mostrando".
 *
 * `datos` puede llegar en `null` mientras el backend todavía no devolvió las filas de la tabla
 * pedida (ver el fix de DashboardComercial): las filas que llegan acá SON siempre de la tabla
 * que se pidió, así que los accesores no llevan guardas.
 *
 * Al lado del filtro completo va «Exportar» (10/10/2026, ver `PanelExportar`): el CSV de lo que se
 * está viendo o del período entero, con las columnas y el formato elegidos. Solo con
 * `puedeExportar`, que decide `DashboardComercial` con el rol de QUIEN MIRA: el `rol` de acá es el
 * de la tabla (closers/setters), que la dirección cambia con el switch del dock.
 */



/**
 * `tablas` son las que ofrece la fila de pestañas (por defecto, las del rol). Con una sola no hay
 * fila: el Revisar del setter elige la tabla con las pestañas de su espacio (ver
 * `SetterEspacioPage`), y una segunda fila debajo repetiría la misma elección.
 *
 * `operacion` son las acciones de Operaciones sobre esta tabla (`operacionDe` en
 * `operar/operacion.js`), o null para quien no opera: la dirección y los closers ven Revisar igual
 * que siempre. `onRecargar` vuelve a pedir la tabla después de una acción.
 */
const Revisar = ({ tabla, setTabla, datos, cargando, rol, basis, setBasis, alcance, onAbrirFila,
    filtroInicial, onOlvidarFiltro, puedeElegirEquipo = true, onSincronizarAcademia = null,
    tablas = null, puedeExportar = false, operacion = null, onRecargar = null, fallo = false,
    conTodas = false, compartido = null, controles = null, sinBusqueda = false }) => {
    const [query, setQuery] = useState('');
    // `compartido` (ADR-W190): el Filtro completo de Agendas que Revisar comparte con Analizar,
    // `{facetas, modo, onCambiar}`. Lo que se elige acá se ve allá y al revés.
    const [facetas, setFacetas] = useState(() => compartido?.facetas || {});
    const [modoPropio, setModoPropio] = useState(() => modoCumple(compartido?.modo));
    const modo = modoPropio;
    const [chip, setChip] = useState(null);
    const [menu, setMenu] = useState(null);
    // Los menús de la barra quedan enteros en la pantalla (ver `useEnPantalla`).
    const agruparEnPantalla = useEnPantalla();
    const [agrupacion, setAgrupacion] = useState(null);
    // `{ key, dir }` de la columna por la que se ordena, o null para el orden de la tabla.
    const [orden, setOrden] = useState(null);
    // Qué juego de columnas se ve: el de siempre o el de la Academia (solo Clientes y Ventas, las
    // tablas con `colsAcademia`). Son las mismas filas y el mismo filtro: cambia qué se muestra.
    const [columnas, setColumnas] = useState('base');
    // Agendas se lee por lead (ADR-W424); quien llega desde un número la ve por llamada, que es lo que ese número contó.
    const [unidad, setUnidad] = useState('leads');
    // Operar (10/10/2026): las filas tildadas, por su clave, y la acción abierta con su panel.
    const [seleccion, setSeleccion] = useState(() => new Set());
    const [abierta, setAbierta] = useState(null);
    const seleccionable = !!operacion?.lote?.length;
    const conMenuDeFila = !!operacion?.fila;
    const barra = useRef(null);
    const mas = useRef(null);
    const botonExportar = useRef(null);
    // Cerrar con su X o después de bajar el archivo devuelve el foco al botón, como Escape.
    const cerrarExportar = () => {
        setMenu(null);
        botonExportar.current?.focus();
    };

    // Lista o tarjetas, con la elección recordada. La clave es por tabla: mirar las agendas como
    // lista y las ventas como tarjetas es una preferencia razonable, no una inconsistencia.
    // Siempre lista (Mario, 08/12/2026): «Vista» se fue de la barra; por lead o por llamada se elige en Agrupar.
    const modoVista = 'lista';
    // El espacio del closer ofrece su barra de arriba (`#ws-barra`): ahí va esta, en vez de sobre la lista.
    const [arriba, setArriba] = useState(null);
    useEffect(() => { setArriba(document.getElementById('ws-barra')); }, []);

    // Quien opera ve Ventas con su estado, su agenda y las no completadas (ver `defDe`). Quien mira
    // solo sus filas con rol setters (el setter mismo) ve las tablas a su medida: sin la columna de sí
    // mismo y con la palabra clave (ver `tablasSetter.js`). El resto, la tabla de siempre.
    const defBase = operacion ? defDe(tabla, true) : defDeTabla(tabla, rol, !puedeElegirEquipo);
    // `conTodas`: un filtro rápido «Todas» antes de «Vigentes», para quien tiene que ver a TODAS las
    // personas de un número (el modal de agendas de un taller), también las que canceló o descartó.
    // En Agendas, «Todas» va siempre, segunda: «Vigentes» (150) sigue siendo la de por defecto y la diferencia
    // con las que cuenta el embudo (223) se ve y se abre (ver `ConciliacionAgendas`).
    const def = useMemo(() => {
        if (!conTodas && tabla !== 'agendas') return defBase;
        const todas = { key: 'todas_las', label: 'Todas', filtro: () => true };
        const [primero, ...resto] = defBase.chips;
        return { ...defBase, chips: conTodas ? [todas, primero, ...resto] : [primero, todas, ...resto] };
    }, [defBase, conTodas, tabla]);
    const deLaFila = tablas || TABLAS_POR_ROL[rol];
    const panel = useRef(null);

    /**
     * Los filtros se ajustan DURANTE el render y no en un efecto, que es el patrón de React para
     * "recalcular estado cuando cambia una prop". Dos intentos previos fallaron:
     *
     *  1. Dos efectos —uno aplicaba el filtro del drill-down, el otro limpiaba al cambiar de
     *     tabla— y en un drill-down las dos cosas cambian en el MISMO render. Corren en orden de
     *     declaración, así que el segundo borraba lo que acababa de poner el primero: clic en
     *     "Split Pay · 5 cobros" aterrizaba en Ventas con las 24 filas del período.
     *  2. Un solo efecto con un ref que marcaba el token como consumido. StrictMode invoca los
     *     efectos DOS veces al montar: la segunda ve el token ya consumido y limpia igual. El
     *     síntoma era idéntico, y en producción no aparecía — justo lo que StrictMode existe
     *     para destapar.
     *
     * Acá no hay nada que "consumir": el token viaja en el estado, así que repetir el render
     * da el mismo resultado. El token distingue además "llegó un drill-down" de "el usuario
     * cambió de pestaña a mano", que tiene que limpiar.
     *
     * `de` es el nombre del número que trajo el filtro, y es lo que dice el "i" de la fila de
     * etiquetas. Solo se guarda si ese número trajo condiciones: uno que se mide sobre el período
     * entero (Cash, por ejemplo) lleva a la lista completa, sin etiquetas que explicar.
     */
    const token = filtroInicial?.__t ?? null;
    const [origen, setOrigen] = useState({ tabla, token: null, de: null, soltado: false, drill: {} });
    if (origen.tabla !== tabla || origen.token !== token) {
        if (origen.soltado && origen.tabla === tabla && token === null) {
            // La URL soltó el filtro porque esta lista se quedó sin etiquetas y lo pidió (ver
            // `olvidarOrigen`). Se anota y no se toca nada más: la búsqueda, la agrupación, el
            // orden y el panel abierto son del usuario, y antes quitar el filtro se los llevaba
            // puestos.
            setOrigen({ tabla, token: null, de: null, soltado: false, drill: {} });
        } else {
            const nuevas = {};
            if (token !== null && token !== origen.token) {
                Object.entries(filtroInicial).forEach(([k, valor]) => {
                    // Las claves `__` son metadatos del drill-down (token, procedencia,
                    // advertencia), no condiciones. Un array de etiquetas en la misma faceta es
                    // un OR. Un estado que ya no existe (un link de antes) llega con su nombre de
                    // hoy, en vez de dejar la lista vacía.
                    if (k.startsWith('__') || valor === null || valor === undefined) return;
                    nuevas[k] = valoresVigentes(k, Array.isArray(valor) ? valor : [valor]);
                });
            }
            const de = Object.keys(nuevas).length ? filtroInicial.__de || null : null;
            setOrigen({ tabla, token, de, soltado: false, drill: nuevas });
            // Con el filtro compartido, lo que trajo el número se suma a lo elegido (no lo reemplaza).
            setFacetas(compartido ? { ...compartido.facetas, ...nuevas } : nuevas);
            if (compartido) setModoPropio(modoCumple(compartido.modo));
            // Un número del embudo puede pedir otro filtro rápido que el de por defecto (`__chip`).
            setChip(token !== null && token !== origen.token ? filtroInicial.__chip || null : null);
            setQuery('');
            setMenu(null);
            // La agrupación también se reinicia: las dimensiones son por tabla y la de Ventas no
            // existe en Leads. El orden, por lo mismo: "por monto" no existe en Clientes.
            setAgrupacion(null);
            setOrden(null);
            setColumnas('base');
            // Una cifra contada por persona (el embudo, el cierre) pide la lista por lead (`__unidad`, ADR-W430).
            setUnidad(token !== null && token !== origen.token ? (filtroInicial.__unidad || 'llamadas') : 'leads');
            // Lo tildado es de una tabla: en otra, o con otro filtro de origen, son otras filas.
            setSeleccion(new Set());
        }
    }

    /**
     * Al aterrizar de un drill-down, el panel parpadea una vez y se trae a la vista.
     *
     * Reusa la clase `.destacado` que ya existe para el mismo gesto en Analizar (bajar de un tile
     * a su panel) en vez de duplicar la animación: es el mismo mensaje —"lo que buscabas está
     * acá"— y tiene que verse igual. El reflow forzado entre quitar y poner la clase es lo que
     * hace que dos drill-downs seguidos vuelvan a parpadear: sin él, reagregarla en el mismo
     * cuadro no reinicia la animación.
     *
     * `prefers-reduced-motion` lo apaga por CSS, junto al resto de la animación del tablero.
     */
    useEffect(() => {
        const el = panel.current;
        if (!el || origen.token === null) return;
        el.classList.remove('destacado');
        void el.offsetWidth;
        el.classList.add('destacado');
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [origen.token]);

    // Un solo menú abierto por vez, y se cierra al clickear afuera de la barra. El "+" de la fila
    // de etiquetas cuenta como barra: abre el mismo panel, y sin esto el `mousedown` lo cerraba
    // y el `click` lo volvía a abrir, así que no había forma de cerrarlo desde ahí.
    //
    // Escape también cierra (10/10/2026, con el panel Exportar), y el foco vuelve al botón que abrió
    // el menú —el que tiene `aria-expanded`—: si no, quedaba en el body y había que volver a
    // recorrer la barra con el tabulador.
    useEffect(() => {
        if (!menu) return undefined;
        const fuera = (e) => {
            if (menu === 'config' || mas.current?.contains(e.target)) return;
            if (barra.current && !barra.current.contains(e.target)) setMenu(null);
        };
        const escape = (e) => {
            if (e.key !== 'Escape') return;
            const boton = barra.current?.querySelector('[aria-expanded="true"]');
            setMenu(null);
            boton?.focus();
        };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('mousedown', fuera);
            document.removeEventListener('keydown', escape);
        };
    }, [menu]);

    const filas = datos?.filas || [];
    const filtradas = useMemo(
        () => aplicarFiltros(filas, def, query, facetas, modo),
        [filas, def, query, facetas, modo]);

    // Un filtro rápido `soloSiHay` («No completadas» de quien opera) se ofrece solo si el período
    // tiene filas así; si las corrigieron todas, el elegido vuelve al de por defecto.
    const chips = useMemo(
        () => def.chips.filter(c => !c.soloSiHay || filas.some(f => c.filtro(f, {}))),
        [def, filas]);
    const chipActivo = chips.some(c => c.key === chip) ? chip : def.chips[0].key;
    const rapido = chips.find(c => c.key === chipActivo) || def.chips[0];
    // El filtro rápido recibe también las facetas: el de por defecto de Clientes deja afuera a los
    // dados de baja salvo que se los pida por estado (ver `entraPorDefecto` en `tablasDef.js`).
    // Con una flecha y no pasando `rapido.filtro` directo: `Array.filter` le daría el índice.
    const pasaRapido = (c) => (f) => c.filtro(f, facetas);
    // Lo que muestra la lista, sin ordenar: es lo que cuenta la tira de totales.
    const mostradas = useMemo(
        () => filtradas.filter(f => rapido.filtro(f, facetas)),
        [filtradas, rapido, facetas]);
    // El orden va DESPUÉS de todo el filtrado (ver `ordenFilas.js`): no cambia qué filas entran,
    // así que los contadores y la tira de totales no se enteran.
    const porLeads = !operacion && unidad === 'leads' && admiteLeads(tabla, def);
    const leads = useMemo(() => (porLeads ? leadsDe(filas, mostradas) : null), [porLeads, filas, mostradas]);
    // La definición con la que se dibuja, ordena y agrupa: por lead cambian las columnas, no los filtros.
    const defLista = useMemo(() => (porLeads ? defDeLeads(def) : def), [porLeads, def]);
    const ordenables = useMemo(() => columnasOrdenables(defLista), [defLista]);
    const colOrden = ordenables.find(c => c.key === orden?.key) || null;
    const visibles = useMemo(
        () => ordenarFilas(leads || mostradas, colOrden?.orden, orden?.dir),
        [leads, mostradas, colOrden, orden]);
    // Cuántas filas deja cada opción de «Qué mostrar»: leads o llamadas, según cómo se mira.
    const cuentaDe = (c) => {
        const pasan = filtradas.filter(pasaRapido(c));
        return porLeads ? new Set(pasan.map(quienEs)).size : pasan.length;
    };
    // El período entero para Exportar, con el mismo orden de columna que la lista. Solo se ordena
    // con el panel abierto: el resto del tiempo nadie lo lee.
    const todasOrdenadas = useMemo(
        () => (menu === 'exportar' ? ordenarFilas(filas, colOrden?.orden, orden?.dir) : filas),
        [menu, filas, colOrden, orden]);
    // Lo tildado que la lista sigue mostrando: si un filtro saca una fila tildada, la acción de lote
    // no la toca (se opera sobre lo que se ve, nunca sobre algo escondido).
    const seleccionadas = useMemo(
        () => (seleccionable ? visibles.filter(f => seleccion.has(claveDe(f))) : []),
        [seleccionable, visibles, seleccion]);
    const alternar = (fila) => setSeleccion((previa) => {
        const nueva = new Set(previa);
        const clave = claveDe(fila);
        if (nueva.has(clave)) nueva.delete(clave); else nueva.add(clave);
        return nueva;
    });
    const estadoTodas = seleccionadas.length === 0 ? 'ninguna'
        : seleccionadas.length === visibles.length ? 'todas' : 'algunas';
    const alternarTodas = () => setSeleccion(
        estadoTodas === 'todas' ? new Set() : new Set(visibles.map(claveDe)));
    const abrirAccion = (accion, filasDe, fila = null) => {
        setMenu(null);
        setAbierta({ accion, filas: filasDe, fila });
    };
    const operar = operacion ? {
        seleccionable, seleccion, onAlternar: alternar, estadoTodas, onAlternarTodas: alternarTodas,
        deFila: operacion.fila, onAccion: (accion, fila) => abrirAccion(accion, [fila], fila),
    } : null;
    const ordenar = (key) => setOrden(o => siguienteOrden(o, key));
    // Desde el menú: elegir la columna que ya ordena invierte la dirección; null vuelve al orden
    // de la tabla.
    const elegirOrden = (col) => {
        setMenu(null);
        setOrden(o => (col ? { key: col.key, dir: o?.key === col.key && o.dir === 'desc' ? 'asc' : 'desc' }
            : null));
        // Ordenar por horas de estudio sin ver las horas no se puede comprobar: se muestran sus
        // columnas.
        if (col?.academia) setColumnas('academia');
    };

    const activas = def.facetas.reduce((a, f) => a + (facetas[f.key]?.length || 0), 0);
    const conAcademia = columnas === 'academia' && !!defLista.colsAcademia;
    // La definición que se DIBUJA: la de la tabla con el juego de columnas elegido. Filtros, chips,
    // facetas y totales siguen leyendo `def`, que es la misma para los dos juegos.
    const defVista = useMemo(() => (conAcademia ? { ...defLista, cols: defLista.colsAcademia } : defLista),
        [defLista, conAcademia]);
    // `min` (px) es el ancho del que una columna no baja (ver `COLS_ACADEMIA`): la que no lo trae
    // puede angostarse hasta 0 y corta su texto con «…».
    // Quien opera suma dos columnas fijas: la casilla adelante y el «⋯» al final (ver `RevisarLista`).
    const plantilla = [
        ...(seleccionable ? ['34px'] : []),
        ...defVista.cols.map(c => `minmax(${c.min || 0}px,${c.width})`),
        ...(conMenuDeFila ? ['40px'] : []),
    ].join(' ');
    // Quien ve solo sus propias filas no puede agruparse por sí mismo: sería un grupo único con
    // todo adentro. La dirección conserva todas las dimensiones (ver `DIMENSION_PROPIA`).
    const agrupables = useMemo(
        () => (defLista.agrupables || []).filter(d => puedeElegirEquipo || d.key !== DIMENSION_PROPIA[rol]),
        [defLista, puedeElegirEquipo, rol]);
    const dimension = agrupables.find(d => d.key === agrupacion) || null;

    // Qué grupos abrió el usuario se guarda ACÁ y no en la lista, porque Revisar la desmonta
    // mientras recarga (el esqueleto la reemplaza), cuando un filtro la deja vacía y al alternar
    // lista/tarjetas. Con la memoria en la lista, el closer abría su grupo, registraba algo en la
    // ficha —que recarga la tabla— y el grupo volvía cerrado; lo mismo al cambiar el período o la
    // base de fecha. La clave lleva la tabla además de la dimensión, así que cambiar cualquiera de
    // las dos vuelve todo a cerrado: "por closer" en Agendas y en Ventas no son los mismos grupos.
    const [gruposElegidos, elegirGrupo] = useGruposElegidos(
        dimension ? `${tabla}.${dimension.key}` : null);

    /**
     * La lista deja de venir de un número: se borra de dónde venía (si no, el "i" seguiría
     * diciendo "Filtro de Show up" sobre etiquetas que ya no son las de Show up) y se saca de la
     * URL, que es donde vive el filtro del drill-down: sin esto, salir de Revisar y volver lo
     * resucitaba. `soltado` avisa que la URL vacía que va a llegar la pidió esta lista.
     */
    const olvidarOrigen = () => {
        setOrigen(o => ({ ...o, de: null, soltado: o.token !== null }));
        onOlvidarFiltro?.();
    };

    /**
     * Todo cambio de etiquetas pasa por acá —la X de cada una, el panel Filtro completo y su
     * Limpiar— porque quedarse sin ninguna es lo mismo que limpiar: la lista ya es la del
     * período, y lo que trajo el número se olvida.
     */
    /**
     * Lo que se elige acá vuelve al filtro compartido, sin lo que trajo el número clickeado en Analizar
     * (`origen.drill`): eso explica la lista, no es parte del filtro con el que se mira el tablero.
     */
    const publicar = (nuevas, nuevoModo) => {
        if (!compartido) return;
        const drill = origen.drill || {};
        const propias = Object.fromEntries(Object.entries(nuevas).filter(([k, v]) => (v || []).length
            && !(k in drill && JSON.stringify(drill[k]) === JSON.stringify(v))));
        compartido.onCambiar({ facetas: propias, modo: nuevoModo });
    };
    const setModo = (m) => {
        setModoPropio(m);
        publicar(facetas, m);
    };

    const cambiarFacetas = (nuevas, nuevoModo = modo) => {
        setFacetas(nuevas);
        publicar(nuevas, nuevoModo);
        if (!hayCondiciones(def, nuevas) && (origen.de || token !== null)) olvidarOrigen();
    };

    const limpiar = () => {
        setFacetas({});
        publicar({}, modo);
        setChip(null);
        setQuery('');
        olvidarOrigen();
    };

    const quitarCriterio = (clave, valor) => cambiarFacetas({
        ...facetas, [clave]: (facetas[clave] || []).filter(x => x !== valor),
    });

    /** Las condiciones activas, con el nombre de su faceta, para la fila de etiquetas. */
    const criterios = def.facetas.flatMap(fa => (facetas[fa.key] || []).map(
        valor => ({ clave: fa.key, faceta: fa.label, valor })));

    const totales = useMemo(() => totalesDe(tabla, mostradas, def, leads),
        [tabla, mostradas, def, leads]);

    // ¿La lista está recortada por algo que eligió el usuario? Es lo que enciende la tira (ver
    // `TotalesTira`). El período no cuenta: es el de toda la pantalla y ya lo dice el alcance.
    const filtrando = chipActivo !== def.chips[0].key || activas > 0 || query.trim() !== '';

    const elegirChip = (c) => {
        setChip(c.key);
        // "Activos en la Academia" sin sus columnas mostraría una lista que no dice por qué entró cada fila.
        if (c.academia) setColumnas('academia');
    };
    const porDefecto = chipActivo === def.chips[0].key;
    const buscando = query.trim() !== '';
    // Lo que cuenta el botón «Filtros»: las condiciones, y «Qué mostrar» y la búsqueda si no son las de siempre.
    const puestos = activas + (porDefecto ? 0 : 1) + (buscando && sinBusqueda ? 1 : 0);
    const unidadTexto = porLeads ? (visibles.length === 1 ? 'lead' : 'leads')
        : (visibles.length === 1 ? 'registro' : 'registros');
    const alternarMenu = (k) => () => setMenu(m => (m === k ? null : k));
    const conUnidad = !operacion && admiteLeads(tabla, def);
    const porLlamada = conUnidad && unidad === 'llamadas';
    const enBarra = (nodo) => (arriba
        ? createPortal(<div className="dc-shell dc-shell--embebido rev-arriba">{nodo}</div>, arriba) : nodo);

    return (
        <section className={`panel panel--plano${arriba ? ' rev--arriba' : ''}${cargando && datos ? ' revisar--recargando' : ''}`} ref={panel} aria-busy={cargando || undefined}>
            {/* Una sola barra (Mario, 08/12/2026): tablas, filtros, agrupar, ordenar y el período. Todo lo que
                recorta la lista vive en «Filtros». En el espacio del closer sube a la barra de arriba. */}
            {enBarra(
            <div className="rev-barra" ref={barra}>
                {deLaFila.length > 1 && (
                    <div className="tabs" role="tablist" aria-label="Tabla">
                        {deLaFila.map(k => (
                            <button key={k} type="button" role="tab" aria-selected={tabla === k}
                                className="tab tab--sm" onClick={() => setTabla(k)}>
                                {defDeTabla(k, rol, !puedeElegirEquipo).label}
                            </button>
                        ))}
                    </div>
                )}
                <button type="button" className={`pastilla${puestos ? ' pastilla--on' : ''}`}
                    aria-expanded={menu === 'config'} aria-haspopup="dialog" aria-label="Filtro completo"
                    onClick={alternarMenu('config')}>
                    <SlidersHorizontal size={15} aria-hidden="true" />
                    Filtros
                    {puestos > 0 && <span className="cuenta-burbuja">{puestos}</span>}
                </button>

                {/* Agrupar por: la dimensión sale de `agrupables`, así que cada tabla ofrece las suyas. */}
                {agrupables.length > 0 && (
                    <div style={{ position: 'relative' }}>
                        <button type="button"
                            className={`pastilla${dimension || porLlamada ? ' pastilla--on' : ''}`}
                            aria-expanded={menu === 'agrupar'} aria-haspopup="menu"
                            onClick={alternarMenu('agrupar')}>
                            <Rows size={15} aria-hidden="true" />
                            {dimension ? `Por ${dimension.label.toLowerCase()}` : porLlamada ? 'Por llamada' : 'Agrupar'}
                            <ChevronDown size={14} aria-hidden="true" />
                        </button>
                        {menu === 'agrupar' && (
                            <div ref={agruparEnPantalla} className="menu" role="menu" aria-label="Agrupar por">
                                {conUnidad && (
                                    <>
                                        <p className="menu-rot">Una fila por</p>
                                        {[['leads', 'Lead', 'con su estado final'], ['llamadas', 'Llamada', 'cada agenda']].map(([k, label, nota]) => (
                                            <button key={k} type="button" className="menu-item" role="menuitemradio"
                                                aria-checked={unidad === k}
                                                onClick={() => { setUnidad(k); setAgrupacion(null); setOrden(null); setMenu(null); }}>
                                                <span className="trunc">{label}</span>
                                                <span className="cuenta">{nota}</span>
                                            </button>
                                        ))}
                                        <p className="menu-rot">Agrupar por</p>
                                    </>
                                )}
                                <button type="button" className="menu-item" role="menuitemradio"
                                    aria-checked={!agrupacion}
                                    onClick={() => { setAgrupacion(null); setMenu(null); }}>
                                    <span className="trunc">Sin agrupar</span>
                                </button>
                                {[['dato', null], ['fecha', 'Por fecha']].map(([g, rotulo]) => {
                                    const de = agrupables.filter(d => (d.grupo || 'dato') === g);
                                    if (!de.length) return null;
                                    return (
                                        <React.Fragment key={g}>
                                            {rotulo && <p className="menu-rot">{rotulo}</p>}
                                            {de.map(d => (
                                                <button key={d.key} type="button" className="menu-item"
                                                    role="menuitemradio" aria-checked={agrupacion === d.key}
                                                    onClick={() => { setAgrupacion(d.key); setMenu(null); }}>
                                                    <span className="trunc">{d.label}</span>
                                                    <span className="cuenta">
                                                        {new Set(visibles.map(f => d.de(f) || 'Sin dato')).size}
                                                    </span>
                                                </button>
                                            ))}
                                        </React.Fragment>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                <MenuOrdenar ordenables={ordenables} orden={orden} abierto={menu === 'ordenar'}
                    onAlternar={alternarMenu('ordenar')} onElegir={elegirOrden} />

                {def.colsAcademia && (
                    <SelectorColumnas base={def.vistaBase} academia={conAcademia} onCambiar={setColumnas} />
                )}

                <div className="rev-fin">
                    {/* Las herramientas de Operaciones (Duplicados, …) abren su panel con las filas de la lista. */}
                    {operacion?.herramientas.map(h => (
                        <button key={h.id} type="button" className="pastilla"
                            onClick={() => abrirAccion(h, visibles)}>
                            {h.Icono && <h.Icono size={15} />}
                            {h.label}
                        </button>
                    ))}
                    {puedeExportar && (
                        <div className="config-envoltura">
                            <button ref={botonExportar} type="button" className="pastilla"
                                aria-expanded={menu === 'exportar'} aria-haspopup="dialog"
                                onClick={alternarMenu('exportar')}>
                                <Download size={15} aria-hidden="true" />
                                Exportar
                            </button>
                            {/* Exporta las filas de la tabla (por lead se bajan sus llamadas, que es lo que el CSV sabe escribir). */}
                            {menu === 'exportar' && (
                                <PanelExportar def={def} tabla={tabla} colsVistas={porLeads ? def.cols : defVista.cols}
                                    filasVista={porLeads ? mostradas : visibles} filasTodas={todasOrdenadas}
                                    fechas={datos?.dates} onCerrar={cerrarExportar} />
                            )}
                        </div>
                    )}
                    {/* Donde la página ya tiene un buscador (el espacio del closer), este no se repite: se busca desde «Filtros». */}
                    {!sinBusqueda && (
                        <label className="busca busca--sm">
                            <Search size={14} aria-hidden="true" />
                            <input type="search" name="buscar" autoComplete="off" value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Buscar…" aria-label="Buscar" />
                        </label>
                    )}
                    <Tip titulo="Qué estás mirando" texto={porLeads
                        ? 'Los leads con llamadas en el período, cada uno con su recorrido y en qué terminó. Tocá una fila para abrir el lead.'
                        : def.ayuda} />
                    {controles}
                </div>
            </div>)}

            {menu === 'config' && (
                <FiltroCompleto def={def} filas={filas} facetas={facetas} setFacetas={cambiarFacetas}
                    modo={modo} setModo={setModo} modos={MODOS_CUMPLE} tabla={tabla} basis={basis} setBasis={setBasis}
                    chips={chips} chipActivo={chipActivo} setChip={elegirChip} cuentaDe={cuentaDe}
                    query={query} setQuery={setQuery} resultado={fmt.num(visibles.length)} unidad={unidadTexto}
                    onLimpiar={limpiar} onCerrar={() => setMenu(null)}
                    onAplicarGuardado={(g) => { setModoPropio(modoCumple(g.modo)); cambiarFacetas(g.facetas, modoCumple(g.modo)); }} />
            )}

            {/* Lo que está puesto, cada cosa con su X, y el "+" que abre «Filtros» para sumar otra. De qué
                número viene la lista lo dice el "i" del rótulo. */}
            {puestos > 0 && (
                <div className="fila filtro-fila">
                    {!porDefecto && (
                        <button type="button" className="chip filtro-tag"
                            style={{ '--c': 'var(--brand-secondary)', textTransform: 'none', letterSpacing: 0, fontWeight: 700 }}
                            aria-label={`Quitar ${rapido.label}`} onClick={() => setChip(null)}>
                            {rapido.label}
                            <X size={12} aria-hidden="true" />
                        </button>
                    )}
                    {buscando && sinBusqueda && (
                        <button type="button" className="chip filtro-tag"
                            style={{ '--c': 'var(--brand-secondary)', textTransform: 'none', letterSpacing: 0, fontWeight: 700 }}
                            aria-label="Quitar la búsqueda" onClick={() => setQuery('')}>
                            «{query.trim()}»
                            <X size={12} aria-hidden="true" />
                        </button>
                    )}
                    {activas > 0 && (
                        <span className="filtro-rotulo">
                            <span className="t-rotulo">
                                {rotuloModo(modo)}
                            </span>
                            {origen.de && (
                                <Tip titulo={`Filtro de ${origen.de}`} texto="Viene del número que tocaste." />
                            )}
                        </span>
                    )}
                    {criterios.map(c => (
                        <button key={`${c.clave}-${c.valor}`} type="button" className="chip filtro-tag"
                            style={{ '--c': 'var(--brand-secondary)', textTransform: 'none',
                                letterSpacing: 0, fontWeight: 700 }}
                            aria-label={`Quitar ${c.faceta}: ${c.valor}`}
                            onClick={() => quitarCriterio(c.clave, c.valor)}>
                            {rotuloDe(c)}
                            <X size={12} aria-hidden="true" />
                        </button>
                    ))}
                    <button ref={mas} type="button" className="chip filtro-mas"
                        aria-label="Agregar filtro" title="Agregar filtro"
                        aria-expanded={menu === 'config'} aria-haspopup="dialog"
                        onClick={alternarMenu('config')}>
                        <Plus size={14} aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn--linea btn--sm" onClick={limpiar}>
                        <RotateCcw size={13} aria-hidden="true" />
                        Limpiar
                    </button>
                </div>
            )}

            {/* Lo tildado y qué se le puede hacer. Aparece al tildar la primera fila y se va al
                destildar la última o al terminar una acción. */}
            {seleccionadas.length > 0 && (
                <div className="fila op-barra" role="region" aria-label="Filas seleccionadas">
                    <span className="t-sm num op-barra-cuenta">
                        {fmt.plural(seleccionadas.length, 'seleccionada', 'seleccionadas')}
                    </span>
                    {operacion.lote.map(a => (
                        <button key={a.id} type="button" className="btn btn--sm"
                            onClick={() => abrirAccion(a, seleccionadas)}>
                            {a.Icono && <a.Icono size={14} />}
                            {a.label}
                        </button>
                    ))}
                    <button type="button" className="btn btn--linea btn--sm" onClick={() => setSeleccion(new Set())}>
                        <X size={13} />
                        Quitar selección
                    </button>
                </div>
            )}

            {!datos ? (fallo ? <FalloCarga texto="No se pudo cargar la tabla" onReintentar={onRecargar} enPanel={false} />
                : <EsqueletoRevisar def={defVista} plantilla={plantilla} modo={modoVista} totales={arriba ? 0 : totales.length} operar={operar} />) : (
                <>
                    {conAcademia && <AcademiaBarra filas={filas} onSincronizar={onSincronizarAcademia} />}
                    {/* En Mi cartera no van los números (Mario, 08/12/2026): ya están en Mis datos. */}
                    {!arriba && <TotalesTira items={totales} alcance={alcance} filtrada={filtrando} />}

                    {/* Sin ninguna fila en el período no hay filtro que sacar: la tabla que lo sabe
                        decir (las del setter, ver `tablasSetter.js`) lo dice con sus palabras. */}
                    {filas.length === 0 && def.vacio ? (
                        <div className="tabla">
                            <div className="vacio-grande vacio-grande--periodo">
                                <span className="vacio-icono"><Inbox size={22} /></span>
                                <p className="t-h3">{def.vacio.titulo}</p>
                                <p className="t-sm mut">{def.vacio.texto}</p>
                            </div>
                        </div>
                    ) : visibles.length === 0 ? (
                        <div className="tabla">
                            <div className="vacio">
                                <p className="t-h3">Ningún registro entra por este filtro</p>
                                <p className="t-sm mut">
                                    Con este período, esta búsqueda y estas facetas no queda ninguna
                                    fila. Sacá una condición para volver a ver el listado.
                                </p>
                                <button type="button" className="btn btn--linea btn--sm" onClick={limpiar}>
                                    <RotateCcw size={14} />
                                    Limpiar todo
                                </button>
                            </div>
                        </div>
                    ) : (
                        <RevisarLista def={defVista} visibles={visibles} plantilla={plantilla}
                            onAbrirFila={onAbrirFila} dimension={dimension} modo={modoVista}
                            gruposElegidos={gruposElegidos} onElegirGrupo={elegirGrupo}
                            orden={orden} onOrdenar={ordenar} operar={modoVista === 'lista' ? operar : null}
                            variante={`${columnas}-${orden ? `${orden.key}-${orden.dir}` : ''}`} />
                    )}
                </>
            )}

            {abierta && (
                <abierta.accion.Panel tabla={tabla} filas={abierta.filas} fila={abierta.fila}
                    fechas={datos?.dates} onCerrar={() => setAbierta(null)}
                    onHecho={() => { setSeleccion(new Set()); onRecargar?.(); }} />
            )}
        </section>
    );
};

export default Revisar;
