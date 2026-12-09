import { CANAL, DE_CLOSING, ESTADO_CARTERA, LLAMADA, NO, SENA_ESTADO, diaDe, rotuloDetalleFuente } from './tablasDef';

/**
 * El mapa "dato del dashboard comercial → lista que lo compone".
 *
 * Todo en un archivo y no repartido por los paneles, por la misma razón por la que las facetas
 * viven en `tablasDef.js`: un destino equivocado es peor que un dato que no se puede pinchar, y la
 * única forma de fijarlo con un test es que el mapa sea un dato.
 *
 * Cada entrada es `{ tabla, filtro, de, aviso? }` (ver `MetricaClicable`). Los valores del filtro
 * son **etiquetas** de faceta, no keys.
 *
 * `aviso` no es un adorno: es para las cifras que NO se pueden cortar con el mismo criterio con el
 * que se calcularon. El "por cobrar" del panel Cash se atribuye por quién tiene HOY la agenda del
 * cliente y la cartera de Clientes por quién VENDIÓ. En esos casos la lista es lo más cerca que se
 * puede llegar, y la regla del proyecto es decir en pantalla por qué no cierra.
 */

/** La tabla de agendas de cada rol: el setter ve las que generó, el closer las que atiende. */
export const TABLA_AGENDAS = { closers: 'agendas', setters: 'generadas' };

/** Los dos tipos de pago que abren una venta nueva (etiquetas de `TIPOS_PAGO`). */
export const VENTAS_NUEVAS = ['Pago completo', 'Split Pay'];

/** Agrega el día a un destino, para que un dato de Variabilidad abra la lista de ESE día. */
export const conDia = (destino, iso) => (destino && iso
    ? { ...destino, filtro: { ...destino.filtro, dia: diaDe(iso) },
        de: `${destino.de} · ${diaDe(iso)}` }
    : destino);

/* ============================================================
   CLOSERS
   ============================================================ */

const AVISO_TASA_NUMERADOR = 'La lista muestra el numerador de la tasa. En la tira de totales de '
    + 'arriba esa misma tasa va a dar 100%: el denominador se queda afuera del filtro, que es '
    + 'justamente lo que se pidió ver.';

const AVISO_COBROS = 'La lista son los cobros del período, que es de donde sale el monto. El fee '
    + 'no es una fila: es la diferencia entre el "cash" y el "cash neto" de la tira de totales.';

// El "por cobrar" del panel Cash y la deuda de la tabla Clientes NO son la misma cifra, y es a
// propósito: uno atribuye por quién tiene hoy la agenda del cliente —e incluye saldos de clientes
// que nadie del equipo actual vendió— y el otro por quién firmó la venta. Está documentado en la
// ayuda de la tabla Clientes. Acá se avisa en vez de mezclarlos.
const AVISO_POR_COBRAR = 'Este monto atribuye por quién tiene HOY la agenda del cliente e incluye '
    + 'saldos de clientes que nadie del equipo actual vendió. La cartera de Clientes atribuye por '
    + 'quién VENDIÓ, así que su total de deuda da distinto: las dos cifras son correctas.';

export const DESTINOS_CLOSER = {
    // --- Tiles ---
    show_up: { tabla: 'agendas', filtro: { asistio: 'Sí', llamada: DE_CLOSING }, de: 'Show up', chip: 'todas_las' },
    close_rate: { tabla: 'agendas', filtro: { post_call: 'Venta' }, de: 'Close rate',
        aviso: AVISO_TASA_NUMERADOR },
    // El close rate real cuenta cobros: la lista son las ventas nuevas del período. No trae la seña
    // completada con una cuota (un cierre que no es una venta nueva) ni distingue de qué llamada
    // salió cada una: eso está en el modal «Ver cobros» del panel Cierre.
    close_rate_real: { tabla: 'ventas', filtro: { tipo_pago: VENTAS_NUEVAS }, de: 'Close rate real',
        aviso: 'La lista son los cobros de venta nueva del período. El origen de cada uno (de qué '
            + 'llamada salió) está en «Ver cobros», dentro del panel Cierre.' },
    cash: { tabla: 'ventas', filtro: {}, de: 'Cash collected' },
    revenue: { tabla: 'ventas', filtro: { tipo_pago: [...VENTAS_NUEVAS, 'Depósitos'] }, de: 'Revenue',
        aviso: 'La lista son los cobros que abrieron cada venta o seña del período. El revenue suma el precio acordado, no lo cobrado.' },
    // El ticket ahora se calcula sobre estas mismas ventas nuevas: la lista cierra con él.
    ticket: { tabla: 'ventas', filtro: { tipo_pago: VENTAS_NUEVAS }, de: 'Ticket promedio' },

    // --- Panel Cierre: las tres tasas comparten numerador (las agendas que cerraron) ---
    presentacion_rate: { tabla: 'agendas', filtro: { presento: 'Sí', llamada: DE_CLOSING }, de: 'Presentación', unidad: 'leads', chip: 'todas_las' },
    close_llamada: { tabla: 'agendas', filtro: { post_call: 'Venta', llamada: DE_CLOSING }, de: 'Ventas', unidad: 'leads', chip: 'todas_las' },
    close_presentacion: { tabla: 'agendas', filtro: { post_call: 'Venta' },
        de: 'Cierre por presentación',
        aviso: 'El numerador son TODAS las ventas del período, no solo las que además tienen la '
            + 'oferta marcada como presentada: es la lista que corresponde al número. '
            + AVISO_TASA_NUMERADOR },
    // La fila "Señas" de la matriz de cierres: SOLO las agendas que terminaron en una seña sin
    // completar ("Seña" es un post call propio, ver `post_call_de`). Hasta el 09/10/2026 era "con
    // señas" y sumaba también las ventas; el usuario pidió que ahí solo se vean las señas.
    senas_llamada: { tabla: 'agendas', filtro: { post_call: 'Seña', llamada: DE_CLOSING }, de: 'Señas', unidad: 'leads', chip: 'todas_las' },
    senas_presentacion: { tabla: 'agendas', filtro: { post_call: 'Seña' },
        de: 'Señas por presentación',
        aviso: 'El numerador son TODAS las señas del período, no solo las que además tienen la '
            + 'oferta marcada como presentada. ' + AVISO_TASA_NUMERADOR },
    // «No cerradas» del panel Cierre: asistieron y no terminaron en venta ni en seña. La faceta
    // `cerro` lee la marca `no_cerrada` de cada fila, la misma con la que se cuenta el número: la
    // lista cierra exacto con él.
    no_cerradas: { tabla: 'agendas', filtro: { cerro: NO, llamada: DE_CLOSING }, de: 'No cerradas', unidad: 'leads', chip: 'todas_las' },

    // --- Panel Cash ---
    cash_collected: { tabla: 'ventas', filtro: {}, de: 'Cash collected' },
    fees: { tabla: 'ventas', filtro: {}, de: 'Fees de pasarela', aviso: AVISO_COBROS },
    cash_neto: { tabla: 'ventas', filtro: {}, de: 'Cash neto' },
    ticket_promedio: { tabla: 'ventas', filtro: { tipo_pago: VENTAS_NUEVAS }, de: 'Ticket promedio' },

    por_cobrar: { tabla: 'clientes', filtro: {}, de: 'Por cobrar · a hoy', aviso: AVISO_POR_COBRAR },
    por_cobrar_vencido: { tabla: 'clientes', filtro: { estado: ESTADO_CARTERA.vencida },
        de: 'Vencido',
        aviso: `${AVISO_POR_COBRAR} Además, el monto cuenta la cuota vencida y la lista muestra el `
            + 'saldo completo de cada cliente que tiene una.' },
    por_cobrar_por_vencer: { tabla: 'clientes', filtro: { estado: ESTADO_CARTERA.por_vencer },
        de: 'Por vencer', aviso: AVISO_POR_COBRAR },
    por_cobrar_sin_plan: { tabla: 'clientes', filtro: { estado: ESTADO_CARTERA.sin_plan },
        de: 'Sin cronograma', aviso: AVISO_POR_COBRAR },
    por_cobrar_senas: { tabla: 'clientes', filtro: { estado: ESTADO_CARTERA.sena },
        de: 'Solo seña', aviso: 'Clientes que solo pagaron la seña: lo que falta lo cobra quien la tomó, al cerrar la venta.' },

    // --- Panel Señas ---
    // El estado de una seña no es una columna: sale de buscar una venta POSTERIOR del mismo
    // contacto (ver `senas_de` en comercial_analitica.py). El backend lo baja a la fila de la
    // tabla como `sena_estado` y estas etiquetas tienen que ser las mismas que las del panel.
    senas_total: { tabla: 'ventas', filtro: { tipo_pago: 'Depósitos' }, de: 'Señas del período' },
    senas_completo: { tabla: 'ventas',
        filtro: { tipo_pago: 'Depósitos', sena_estado: SENA_ESTADO.pago_completo },
        de: 'Señas que pasaron a pago completo' },
    senas_parcial: { tabla: 'ventas',
        filtro: { tipo_pago: 'Depósitos', sena_estado: SENA_ESTADO.pago_parcial },
        de: 'Señas que pasaron a pago parcial' },
    senas_espera: { tabla: 'ventas',
        filtro: { tipo_pago: 'Depósitos', sena_estado: SENA_ESTADO.en_espera },
        de: 'Señas en espera' },
    senas_caida: { tabla: 'ventas',
        filtro: { tipo_pago: 'Depósitos', sena_estado: SENA_ESTADO.caida },
        de: 'Señas caídas' },
    senas_convirtio: { tabla: 'ventas', filtro: { tipo_pago: 'Depósitos' }, de: 'Conversión de señas',
        aviso: 'La lista son todas las señas del período: el estado de cada una está en su propia '
            + 'columna, porque la conversión no se cobra en la seña sino en la venta posterior.' },
    senas_cobrado: { tabla: 'ventas', filtro: { tipo_pago: 'Depósitos' }, de: 'Cobrado en señas' },
    senas_ticket: { tabla: 'ventas', filtro: { tipo_pago: 'Depósitos' }, de: 'Seña promedio' },
    senas_desbloqueado: { tabla: 'ventas', filtro: { tipo_pago: VENTAS_NUEVAS },
        de: 'Cash desbloqueado por señas',
        aviso: 'La lista son las ventas nuevas del período. El monto cuenta solo las que arrancaron '
            + 'con una seña, y ese cruce (por mail o instagram) no existe como columna de la tabla.' },
};

/**
 * Una fila de «Ingresos por fuente» (o un renglón de su detalle): los cobros de esa fuente en
 * Ventas. `fuente` y `detalle` son los rótulos que manda el backend en la tarjeta, que son los
 * mismos que trae cada fila de la tabla (las dos salen de `procedencia_por_venta`).
 *
 * Sin `aviso`: cierra con el número. La tarjeta suma cobros en neto y la tabla lista cobros —no
 * ventas— con su monto neto, del mismo período y la misma persona; la tira de totales dice ese
 * cash y esos cobros.
 */
export const destinoProcedencia = (fuente, detalle = null) => {
    if (!detalle) return { tabla: 'ventas', filtro: { fuente }, de: `Ingresos por fuente: ${fuente}` };
    const rotulo = rotuloDetalleFuente(fuente, detalle);
    return { tabla: 'ventas', filtro: { fuente_detalle: rotulo }, de: `Ingresos por fuente: ${rotulo}` };
};

/** El total de «Ingresos por fuente» es el Cash collected: la lista entera del período. */
export const DESTINO_PROCEDENCIAS_TOTAL = { tabla: 'ventas', filtro: {}, de: 'Ingresos por fuente' };

/**
 * La matriz de cierres (`MatrizCierres`), con la misma forma que el bloque `cierres` del backend:
 * fila (ventas / señas) → columna (por llamada / por presentación) → destino, más la tira de
 * presentación de arriba (`presentacion`) y la de «No cerradas» de abajo (`no_cerradas`). La usan
 * el panel Cierre de acá y la tarjeta del dashboard del closer, que lleva a esta misma lista.
 */
export const DESTINOS_CIERRES = {
    presentacion: DESTINOS_CLOSER.presentacion_rate,
    sin_senas: {
        por_llamada: DESTINOS_CLOSER.close_llamada,
        por_presentacion: DESTINOS_CLOSER.close_presentacion,
    },
    solo_senas: {
        por_llamada: DESTINOS_CLOSER.senas_llamada,
        por_presentacion: DESTINOS_CLOSER.senas_presentacion,
    },
    no_cerradas: DESTINOS_CLOSER.no_cerradas,
};

/* ============================================================
   SETTERS
   ============================================================ */

/**
 * Lo que el sistema registra de un setter (10/10/2026): sus agendas generadas y en qué terminaron.
 * Son los únicos números del tablero de setters con lista; los del reporte (entrantes, cualificación,
 * apertura, agendas reportadas…) no la tienen: son lo que el setter cargó, no filas. Todos cierran
 * con el número: son las agendas generadas (una por persona, por fecha de creación) y sus cortes,
 * que es como se cuentan. Las claves `generadas`, `asistieron` y `ventas` son además las de las
 * etapas del sistema en el embudo de punta a punta (el tablero y Comparativas).
 */
export const DESTINOS_SETTER = {
    generadas: { tabla: 'generadas', filtro: {}, de: 'Agendas generadas' },
    canceladas: { tabla: 'generadas', filtro: { post_call: 'Canceló' }, de: 'Agendas canceladas' },
    reagendadas: { tabla: 'generadas', filtro: { post_call: 'Reagendó' }, de: 'Agendas reagendadas' },
    no_show: { tabla: 'generadas', filtro: { post_call: 'No show' }, de: 'No show' },
    asistieron: { tabla: 'generadas', filtro: { asistio: 'Sí' }, de: 'Show up de las agendas generadas' },
    ventas: { tabla: 'generadas', filtro: { post_call: 'Venta' }, de: 'Ventas originadas' },
};

/* ============================================================
   EMBUDO
   ============================================================ */

export const PASOS_CLOSER = {
    // Por persona (ADR-W421): cada lead una vez aunque tenga 1ª, 2ª y seguimiento.
    Personas: {
        ayuda: 'Personas con una llamada agendada en el período: cada lead una vez aunque tenga 1ª, 2ª y seguimiento.',
        // «Todas»: el embudo cuenta también las descartadas, y la lista por defecto («Vigentes») las deja afuera.
        destino: { tabla: 'agendas', filtro: { llamada: DE_CLOSING }, chip: 'todas_las', unidad: 'leads', de: 'Embudo · Personas' },
        destinoDescartadas: { tabla: 'agendas', filtro: {}, chip: 'descartadas', de: 'Embudo · Agendas descartadas' },
    },
    // Sin «Confirmadas»: el usuario la sacó del embudo (09/10/2026). La confirmación se sigue
    // viendo en el pre call de cada agenda y se filtra con la faceta «Confirmada» de Revisar.
    'Se presentaron': {
        ayuda: 'Personas que se presentaron a alguna de sus llamadas. El % es el show up de la 1ª llamada, el de la '
            + 'tarjeta de arriba.',
        destino: { tabla: 'agendas', filtro: { asistio: 'Sí', llamada: DE_CLOSING }, chip: 'todas_las', unidad: 'leads', de: 'Embudo · Se presentaron' },
    },
    Presentación: {
        ayuda: 'Personas a las que se les presentó la oferta en alguna llamada.',
        destino: { tabla: 'agendas', filtro: { presento: 'Sí', llamada: DE_CLOSING }, chip: 'todas_las', unidad: 'leads', de: 'Embudo · Presentación' },
    },
    Ventas: {
        ayuda: 'Personas que compraron: pago completo o split pay. Una seña no es un cierre. El % es sobre '
            + 'las personas con presentación; el close rate real de la tarjeta de arriba es por cobro.',
        destino: { tabla: 'agendas', filtro: { post_call: 'Venta', llamada: DE_CLOSING }, chip: 'todas_las', unidad: 'leads', de: 'Embudo · Ventas' },
    },
};

/**
 * El mismo destino de un paso del embudo, cortado por canal (02/11/2026): `canal` es 'directa' o 'triage'
 * y la faceta «Origen» de Agendas lo reconoce por su etiqueta. Cada parte de una barra abre con esto la lista
 * de las agendas que la suman.
 */
export const destinoDeCanal = (destino, canal) => (destino
    ? { ...destino, filtro: { ...destino.filtro, canal: CANAL[canal] }, de: `${destino.de} · ${CANAL[canal]}` }
    : undefined);

/** El mismo destino cortado por la fuente del lead (Setting · Workshop · Otras, ADR-W430). */
export const destinoDeFuente = (destino, fuente) => (destino
    ? { ...destino, filtro: { ...destino.filtro, fuente_tipo: fuente }, de: `${destino.de} · ${fuente}` }
    : undefined);

/** Un grupo de «Destino de las agendas»: sus estados, en la 1ª, la 2ª o todas las llamadas. */
export const destinoDeEstados = (estados, rotulo, llamada = null) => ({
    tabla: 'agendas', chip: 'todas_las',
    filtro: { estado: estados, ...(LLAMADA[llamada] ? { llamada: LLAMADA[llamada] } : {}) },
    de: `${rotulo}${LLAMADA[llamada] ? ` · ${LLAMADA[llamada]}` : ''}`,
});

/** Las llamadas con show up de una llamada (1ª, 2ª o Momentum): la fila «Llamada» del panel Cierre. */
export const destinoAsistieronLlamada = (llamada, rotulo) => ({
    tabla: 'agendas', chip: 'todas_las', filtro: { asistio: 'Sí', llamada: LLAMADA[llamada] }, de: `Se presentaron · ${rotulo}`,
});

/** Una celda de Segmentos: el segmento, la cifra (agendas · asistieron · ventas) y, si hay, su grupo del corte. */
const FACETA_DE_CORTE = { closer: 'closer', triage: 'closer', setter: 'setter', fuente: 'fuente_tipo', origen: 'origen_tipo' };
const FILTRO_DE_CIFRA = { agendas: {}, asistieron: { asistio: 'Sí' }, ventas: { post_call: 'Venta' } };
export const destinoDeSegmento = (cifra, segmento, corte = null, grupo = null) => ({
    tabla: 'agendas', chip: 'todas_las',
    filtro: { ...FILTRO_DE_CIFRA[cifra], segmento: segmento === 'sin' ? 'Sin segmento' : segmento,
        ...(corte && grupo && FACETA_DE_CORTE[corte] ? { [FACETA_DE_CORTE[corte]]: grupo } : {}) },
    de: `Segmento ${segmento === 'sin' ? 'sin asignar' : segmento}${grupo ? ` · ${grupo}` : ''}`,
});

/** Las personas que se presentaron de un canal: la fila «Origen» del panel Cierre (por persona, sin Momentum). */
export const destinoPresentaronCanal = (canal) => ({
    tabla: 'agendas', chip: 'todas_las', unidad: 'leads',
    filtro: { asistio: 'Sí', llamada: DE_CLOSING, canal: CANAL[canal] }, de: `Se presentaron · ${CANAL[canal]}`,
});

/** Las llamadas con show up de un canal (`null` = todas): lo que el close rate real tiene por base. */
export const destinoAsistieronCanal = (canal) => ({
    tabla: 'agendas', filtro: { asistio: 'Sí', ...(canal ? { canal: CANAL[canal] } : {}) },
    de: `Close rate · ${canal ? CANAL[canal] : 'Total'}`,
});

/* ============================================================
   VARIABILIDAD — una barra, una celda o un punto es UN DÍA
   ============================================================ */

/**
 * De qué lista sale cada serie por día, y con qué corte cada sub-serie.
 *
 * Las sub-series las arma el backend a partir de los datos (`_por_categoria`), así que su rótulo
 * ES la etiqueta de la faceta: una sub-serie de tipo de pago se llama "Split Pay" porque eso es
 * lo que devuelve `tipo_pago.label`. Por eso `porSub` alcanza con una clave de faceta y el
 * rótulo se usa tal cual; `todas` es el caso del primer botón, que no corta nada.
 */
const SERIES = {
    closers: {
        cash: { tabla: 'ventas', de: 'Cash cobrado', porSub: 'tipo_pago',
            todas: { Todo: {}, 'Ventas nuevas': { tipo_pago: VENTAS_NUEVAS } } },
        agendas: { tabla: 'agendas', de: 'Agendas' },
        ventas: { tabla: 'ventas', de: 'Ventas', porSub: 'tipo_pago',
            todas: { Todas: { tipo_pago: VENTAS_NUEVAS } } },
        showup: { tabla: 'agendas', de: 'Show up', filtro: { asistio: 'Sí' },
            aviso: AVISO_TASA_NUMERADOR },
        senas: { tabla: 'ventas', de: 'Señas', filtro: { tipo_pago: 'Depósitos' } },
        programas: { tabla: 'ventas', de: 'Programas', porSub: 'programa', todas: { Todos: {} } },
    },
    // Solo las agendas generadas: las series del reporte (entrantes, cualificación, apertura, agendas
    // reportadas, bienvenidas) son lo que el setter cargó cada día, no filas que abrir.
    setters: {
        generadas: { tabla: 'generadas', de: 'Agendas generadas' },
    },
};

/**
 * El destino de una serie por día. `sub` es el rótulo de la sub-serie activa, si hay tira.
 *
 * Una sub-serie cuyo rótulo no es una etiqueta de faceta conocida —el "Otros" que el backend
 * agrega cuando quedan cobros sin clasificar— cae en la serie entera y lo dice en el aviso, en
 * vez de mandar a una lista que no es la de esa barra.
 */
export const destinoDeSerie = (rol, key, sub = null) => {
    const def = SERIES[rol]?.[key];
    if (!def) return null;
    const base = { tabla: def.tabla, de: def.de, filtro: def.filtro || {}, aviso: def.aviso };

    if (!sub || !def.porSub) return base;
    if (def.todas?.[sub]) return { ...base, filtro: def.todas[sub], de: `${def.de} · ${sub}` };

    return {
        ...base,
        filtro: { ...base.filtro, [def.porSub]: sub },
        de: `${def.de} · ${sub}`,
    };
};

/** ¿El rótulo de esta sub-serie se puede cortar con una faceta? Si no, no se hace cliqueable. */
export const serieCortable = (rol, key, sub = null) => {
    const def = SERIES[rol]?.[key];
    if (!def) return false;
    if (!sub || !def.porSub) return true;
    // "Otros" / "Sin clasificar" son el resto que el backend junta: no hay etiqueta que los aísle.
    return Boolean(def.todas?.[sub]) || !['Otros', 'Sin clasificar'].includes(sub);
};

/* ============================================================
   COMPARATIVAS — una celda del mapa del equipo
   ============================================================ */

/**
 * Qué lista abre cada métrica rankeable, para una persona concreta.
 *
 * La persona NO se acota con la faceta Closer sino con el selector de miembro (`m` en la query
 * string, que el backend usa para rearmar el alcance): así la tira de totales y los contadores de
 * faceta también quedan acotados, y el número de la celda cierra con lo que se ve abajo.
 */
export const DESTINOS_METRICA = {
    closers: {
        cash: { tabla: 'ventas', filtro: {}, de: 'Cash collected' },
        show_up: { tabla: 'agendas', filtro: { asistio: 'Sí' }, de: 'Show up',
            aviso: AVISO_TASA_NUMERADOR },
        close_rate: { tabla: 'agendas', filtro: { post_call: 'Venta' }, de: 'Close rate',
            aviso: AVISO_TASA_NUMERADOR },
        close_presentacion: { tabla: 'agendas', filtro: { post_call: 'Venta' }, de: 'Close rate por presentación',
            aviso: AVISO_TASA_NUMERADOR },
        close_rate_real: { tabla: 'ventas', filtro: { tipo_pago: VENTAS_NUEVAS }, de: 'Close rate real',
            aviso: 'La lista son los cobros de venta nueva del período. El origen de cada uno está en '
                + '«Ver cobros», dentro del panel Cierre.' },
        ticket: { tabla: 'ventas', filtro: { tipo_pago: VENTAS_NUEVAS }, de: 'Ticket promedio' },
        comision: { tabla: 'ventas', filtro: {}, de: 'Comisión',
            aviso: 'La comisión es el 10% del cash neto: no es una columna de la tabla. La lista '
                + 'son los cobros sobre los que se calcula.' },
        senas_conversion: { tabla: 'ventas', filtro: { tipo_pago: 'Depósitos' },
            de: 'Conversión de señas' },
        agendas: { tabla: 'agendas', filtro: {}, de: 'Agendas' },
        // Las que sumó el catálogo de la tabla (ADR-W447).
        revenue: DESTINOS_CLOSER.revenue,
        cash_cuotas: { tabla: 'ventas', filtro: { tipo_pago: 'Cuotas' }, de: 'Cuotas cobradas' },
        asistieron: { tabla: 'agendas', filtro: { asistio: 'Sí', llamada: DE_CLOSING }, de: 'Se presentaron', chip: 'todas_las' },
        presentaciones: { tabla: 'agendas', filtro: { presento: 'Sí', llamada: DE_CLOSING }, de: 'Presentaciones', chip: 'todas_las' },
        cierres_ventas: { tabla: 'agendas', filtro: { post_call: 'Venta', llamada: DE_CLOSING }, de: 'Cierres', chip: 'todas_las' },
        senas_cierre: { tabla: 'agendas', filtro: { post_call: 'Seña', llamada: DE_CLOSING }, de: 'Señas', chip: 'todas_las' },
        show_up_1: { tabla: 'agendas', filtro: { asistio: 'Sí', llamada: LLAMADA.primera }, de: 'Show up · 1ª llamada',
            aviso: AVISO_TASA_NUMERADOR },
        show_up_2: { tabla: 'agendas', filtro: { asistio: 'Sí', llamada: LLAMADA.segunda }, de: 'Show up · 2ª llamada',
            aviso: AVISO_TASA_NUMERADOR },
        presentacion_rate: { tabla: 'agendas', filtro: { presento: 'Sí', llamada: DE_CLOSING }, de: 'Tasa de presentación',
            aviso: AVISO_TASA_NUMERADOR },
        close_rate_senas: { tabla: 'agendas', filtro: { post_call: ['Venta', 'Seña'] }, de: 'Close rate con señas',
            aviso: AVISO_TASA_NUMERADOR },
    },
    // Las métricas del reporte (entrantes, cualificación, apertura, agendas, conv. final,
    // bienvenidas) no abren nada: son lo que cada setter cargó. En el mapa, su celda rankea.
    setters: {
        show_up: { tabla: 'generadas', filtro: { asistio: 'Sí' }, de: 'Show up de sus agendas',
            aviso: AVISO_TASA_NUMERADOR },
        ventas_originadas: { tabla: 'generadas', filtro: { post_call: 'Venta' },
            de: 'Ventas originadas' },
        generadas: { tabla: 'generadas', filtro: {}, de: 'Agendas generadas' },
    },
};
