import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, CircleDashed, History, RefreshCw } from 'lucide-react';
import { Skeleton, SkeletonBlock, SkeletonText } from '../../../../components/standard';
import { Tip } from '../../../comercial/components/Shared';
import { ErrorDeCarga, EsqueletoPanelTabla } from '../esqueletos';
import ArbolMeta, { AUTO, NINGUNA } from './ArbolMeta';
import EnlaceMeta from './EnlaceMeta';
import { enlaceAdministrador } from './enlacesMeta';
import { diaLocal, formatear } from './metricas';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import {
    asignarClaveDeMeta, asignarEmbudoDeMeta, asignarProgramaDeCampana, mensajeDeError, pedirAnunciosDeMeta, sincronizarMeta,
} from './marketingApi';

/**
 * Marketing › Meta Ads: la conexión con Meta y los anuncios publicados, desglosados como en el
 * Administrador de anuncios (campaña › conjunto › anuncio, `ArbolMeta`), con el embudo y la palabra
 * clave de ManyChat de cada uno (ver `app/services/meta_ads_service.py`).
 *
 * Dos maneras de traer de Meta:
 *   · «Actualizar» (`estadoMeta`, del hub): lo que se cambió allá —nombres, estados, campaña,
 *     conjunto— y el gasto de los últimos días. Unos segundos; corre sola al volver de Meta.
 *   · «Sincronizar» N días: el historial de gasto con los creativos, en tramos de 30 días (180 días de
 *     una vez pasaban el tiempo que el servidor le da a un pedido). Si un tramo falla, lo traído queda.
 *
 * «Automática» deja que la sincronización busque la palabra clave en el texto del anuncio («Comenta
 * QUIERO APLICAR…»); elegir una la fija; «Ninguna» dice que ese anuncio no es de ManyChat y su gasto
 * queda fuera de la tabla de Rendimiento. Lo elegido a mano no lo pisa ninguna sincronización.
 */

const TRAMO = 30;
const COBERTURA = ['Gastado', 'Activos', 'Sin clave', 'Sin anuncio'];
const TITULO_TABLA = 'Campañas, conjuntos y anuncios';

/** Mientras no llegan los anuncios de Meta: la conexión y la cobertura con sus rótulos, y la tabla. */
const EsqueletoConexion = () => (
    <div className="vista mk-vista">
        <Skeleton as="section" label="Cargando la conexión con Meta…" className="panel mk-conexion">
            <div className="mk-conexion-fila" aria-hidden="true">
                <div className="mk-conexion-id">
                    <SkeletonBlock width={110} height={26} radius={999} />
                    <SkeletonBlock width={150} height={10} step={1} />
                </div>
                <div className="mk-conexion-acc">
                    <SkeletonBlock width={118} height={34} radius={999} />
                    <SkeletonBlock width={200} height={34} radius={999} step={1} />
                    <SkeletonBlock width={120} height={34} radius={999} step={2} />
                </div>
            </div>
            <div className="pareja mk-cobertura" style={{ '--min': '170px', '--g': 'var(--s3)' }} aria-hidden="true">
                {COBERTURA.map((t, i) => (
                    <div key={t} className="tarjeta">
                        <p className="t-eyebrow">{t}</p>
                        <SkeletonText width="46%" height={18} lineHeight={24.2} step={i + 1} style={{ margin: '6px 0 2px' }} />
                        <SkeletonText lines={2} width="86%" lastWidth="40%" height={9} lineHeight={17.4} step={i + 2} />
                    </div>
                ))}
            </div>
        </Skeleton>
        <EsqueletoPanelTabla titulo={TITULO_TABLA} barra={[]} label="Cargando los anuncios de Meta…" />
    </div>
);

const diaAnterior = (iso) => {
    const [a, m, d] = iso.split('-').map(Number);
    return diaLocal(new Date(a, m - 1, d - 1));
};

const PASOS = [
    'En el Business Manager de Neurocogniciones LLC: Configuración del negocio › Usuarios del sistema › Agregar (por ejemplo «NeurOPS»).',
    'Asignale la cuenta publicitaria «Mario Bühler Aprendizaje | New C. Pub» con permiso para ver el rendimiento.',
    'Generá el token del usuario del sistema con la app de Meta propia y el permiso ads_read (no vence).',
    'En Railway, cargá META_ADS_TOKEN con ese token y META_AD_ACCOUNT_IDS con el id de la cuenta publicitaria.',
    'Volvé acá y tocá «Sincronizar» con 180 días: trae el gasto de cada anuncio por día y lo asocia solo a su palabra clave. Desde ahí, el cron lo actualiza cada mañana.',
];

const hace = (iso) => {
    if (!iso) return 'nunca';
    const f = new Date(`${iso}Z`);
    const min = Math.round((Date.now() - f.getTime()) / 60000);
    if (min < 1) return 'recién';
    if (min < 60) return `hace ${min} min`;
    if (min < 60 * 24) return `hace ${Math.round(min / 60)} h`;
    return f.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

// Lo que se muestra (ADR-W462): 'estado' (conexión, actualizar y sincronizar), 'cobertura' (las cuatro cifras) y
// 'tabla'. Las herramientas de Marketing usan una parte cada una; la pantalla vieja, todas.
const PARTES = ['estado', 'cobertura', 'tabla'];

/** `filtro`: null, 'sinClave' (los de Setting con gasto y sin palabra clave) o { clave } (los anuncios de esa palabra). */
const filtrar = (anuncios, filtro) => {
    if (filtro === 'sinClave') return anuncios.filter((a) => !a.clave && (!a.embudo || a.embudo === 'setting') && a.gasto > 0);
    if (filtro?.clave) return anuncios.filter((a) => a.clave === filtro.clave);
    return anuncios;
};

const ConexionMeta = ({ desde, hasta, filasTablero, moneda, cuentas, estadoMeta, version = 0, onCambio, partes = PARTES, filtro = null }) => {
    const [dias, setDias] = useState(30);
    const [sincronizando, setSincronizando] = useState(false);
    const [guardando, setGuardando] = useState(null);
    const [intento, setIntento] = useState(0);

    // Recordado por período (cacheDeVistas); `intento` lo vuelve a pedir (reintentar o tras sincronizar).
    const { datos, error: fallo, setDatos } = useDatosCacheados(`mk:meta:${desde}:${hasta}`,
        (signal) => pedirAnunciosDeMeta(desde, hasta, { signal }), { version: version + intento });
    const error = fallo ? mensajeDeError(fallo, 'No se pudieron traer los anuncios de Meta.') : null;

    const sincronizar = async () => {
        const tramos = Math.ceil(dias / TRAMO);
        let hastaTramo = null;
        let gasto = 0;
        let primero = null;
        let ultimo = null;
        try {
            for (let i = 0; i < tramos; i += 1) {
                setSincronizando({ hecho: i, total: tramos });
                const r = await sincronizarMeta(Math.min(TRAMO, dias - i * TRAMO), hastaTramo);
                gasto += r.gasto;
                ultimo = ultimo || r.hasta;
                primero = r.desde;
                hastaTramo = diaAnterior(r.desde);
            }
            toast.success(`Listo: ${formatear(gasto, 'money')} de gasto de Meta (${primero} a ${ultimo}).`);
        } catch (e) {
            toast.error(mensajeDeError(e, 'No se pudo sincronizar con Meta.')
                + (primero ? ` Quedó guardado del ${primero} al ${ultimo}.` : ''));
        } finally {
            setSincronizando(false);
            if (primero) {
                setIntento((n) => n + 1);
                onCambio?.();
            }
        }
    };

    const reemplazar = (r) => setDatos((d) => ({
        ...d, anuncios: d.anuncios.map((a) => (a.meta_ad_id === r.meta_ad_id ? { ...a, ...r } : a)),
    }));

    const elegirClave = async (anuncio, valor) => {
        setGuardando(anuncio.meta_ad_id);
        const cuerpo = valor === AUTO ? { automatico: true } : { clave: valor === NINGUNA ? null : valor };
        try {
            reemplazar(await asignarClaveDeMeta(anuncio.meta_ad_id, cuerpo));
            onCambio?.();
        } catch (e) {
            toast.error(mensajeDeError(e, 'No se pudo guardar la palabra clave.'));
        } finally {
            setGuardando(null);
        }
    };

    const elegirEmbudo = async (anuncio, valor) => {
        setGuardando(anuncio.meta_ad_id);
        try {
            reemplazar(await asignarEmbudoDeMeta(anuncio.meta_ad_id, valor === AUTO ? { automatico: true } : { embudo: valor }));
            onCambio?.();
        } catch (e) {
            toast.error(mensajeDeError(e, 'No se pudo guardar el embudo.'));
        } finally {
            setGuardando(null);
        }
    };

    // El programa va por campaña: se pone a todos sus anuncios (ADR-W177).
    const elegirPrograma = async (campana, programa) => {
        setGuardando(`campana:${campana.campana_id}`);
        try {
            await asignarProgramaDeCampana(campana.campana_id, programa);
            setDatos((d) => ({
                ...d, anuncios: d.anuncios.map((a) => (a.campana_id === campana.campana_id ? { ...a, programa } : a)),
            }));
            onCambio?.();
        } catch (e) {
            toast.error(mensajeDeError(e, 'No se pudo guardar el programa.'));
        } finally {
            setGuardando(null);
        }
    };

    const leadsPorClave = useMemo(() => Object.fromEntries((filasTablero || [])
        .filter((f) => f.clave).map((f) => [f.clave, f.entrantes || 0])), [filasTablero]);

    const cobertura = useMemo(() => {
        const todos = datos?.anuncios || [];
        const activos = todos.filter((a) => a.estado === 'ACTIVE');
        // Solo los de Setting (o sin clasificar): los de Workshop y Contratación no llevan palabra clave.
        const sinClave = filtrar(todos, 'sinClave');
        return {
            gasto: todos.reduce((s, a) => s + (a.gasto || 0), 0),
            anuncios: todos.length,
            activos: activos.length,
            activosConClave: activos.filter((a) => a.clave).length,
            sinClave,
            gastoSinClave: sinClave.reduce((s, a) => s + a.gasto, 0),
            organicas: (filasTablero || []).filter((f) => f.clave && !f.meta?.anuncios && f.entrantes > 0 && !f.archivado),
        };
    }, [datos, filasTablero]);

    if (error && !datos) return <ErrorDeCarga titulo={error} onReintentar={() => setIntento((n) => n + 1)} />;
    if (!datos) return <EsqueletoConexion />;

    const listaCuentas = cuentas?.length ? cuentas : (datos.cuentas || []);
    const activo = estadoMeta?.activo;
    const actualizando = estadoMeta?.actualizando;
    const tono = datos.muestra ? 'info' : datos.conectado ? 'success' : 'warning';

    const anuncios = filtrar(datos.anuncios, filtro);
    const ver = (parte) => partes.includes(parte);

    return (
        <div className="vista mk-vista">
            {(ver('estado') || ver('cobertura')) && <section className="panel mk-conexion">
                {ver('estado') && <div className="mk-conexion-fila">
                    <div className="mk-conexion-id">
                        <span className="chip" style={{ '--c': `var(--${tono})` }}>
                            {datos.conectado ? <CheckCircle2 aria-hidden="true" /> : <CircleDashed aria-hidden="true" />}
                            {datos.muestra ? 'Datos de muestra' : datos.conectado ? 'Conectado' : 'Sin conectar'}
                        </span>
                        <span className="t-cap mut">
                            {datos.conectado ? <>Traído de Meta <b>{hace(datos.ultima_sincronizacion)}</b></> : 'Falta el token de Meta'}
                        </span>
                        <Tip titulo="Cómo se mantiene al día"
                            texto="Actualizar: cambios recientes de Meta. Sincronizar: historial de gasto." />
                    </div>
                    <div className="mk-conexion-acc">
                        <button type="button" className="btn btn--cta btn--sm" disabled={!activo || actualizando}
                            onClick={() => estadoMeta.actualizar({ forzar: true })}
                            title={activo ? 'Traer de Meta los nombres, estados y el gasto de hoy' : 'Hace falta Meta conectado con el token'}>
                            <RefreshCw className={actualizando ? 'mk-gira' : ''} aria-hidden="true" />
                            {actualizando ? 'Actualizando…' : 'Actualizar'}
                        </button>
                        <EnlaceMeta href={enlaceAdministrador(listaCuentas[0])}>Administrador de anuncios</EnlaceMeta>
                        <span className="mk-sinc">
                            <label className="mk-select-caja">
                                <span className="sr-only">Días para atrás</span>
                                <select value={dias} onChange={(e) => setDias(Number(e.target.value))} className="mk-select">
                                    <option value={7}>Últimos 7 días</option>
                                    <option value={30}>Últimos 30 días</option>
                                    <option value={90}>Últimos 90 días</option>
                                    <option value={180}>Últimos 180 días</option>
                                </select>
                            </label>
                            <button type="button" className="btn btn--linea btn--sm" onClick={sincronizar}
                                disabled={!!sincronizando || !datos.conectado || datos.muestra}
                                title={datos.muestra ? 'Son datos de muestra del servidor de prueba' : datos.conectado ? 'Traer el historial de gasto de Meta' : 'Primero hay que cargar el token en Railway'}>
                                <History className={sincronizando ? 'mk-gira' : ''} aria-hidden="true" />
                                {!sincronizando ? 'Sincronizar'
                                    : sincronizando.total > 1 ? `Sincronizando ${sincronizando.hecho + 1} de ${sincronizando.total}…`
                                        : 'Sincronizando…'}
                            </button>
                        </span>
                    </div>
                </div>}
                {ver('estado') && !datos.conectado && (
                    <ol className="mk-pasos t-cap mut">
                        {PASOS.map((p) => <li key={p}>{p}</li>)}
                    </ol>
                )}
                {ver('cobertura') && <div className="pareja mk-cobertura" style={{ '--min': '170px', '--g': 'var(--s3)' }}>
                    <div className="tarjeta">
                        <p className="t-eyebrow">{COBERTURA[0]}</p>
                        <p className="mk-cob-n num">{formatear(cobertura.gasto, 'money', moneda)}</p>
                        <p className="t-cap mut40">{cobertura.anuncios} anuncios en el período</p>
                    </div>
                    <div className="tarjeta">
                        <p className="t-eyebrow">{COBERTURA[1]}</p>
                        <p className="mk-cob-n num">{cobertura.activos}</p>
                        <p className="t-cap mut40">{cobertura.activosConClave} con palabra clave</p>
                    </div>
                    <div className="tarjeta">
                        <p className="t-eyebrow mk-eyebrow-tip">
                            Sin clave
                            <Tip titulo="Sin palabra clave" texto="Gasto de Setting sin palabra clave: no suma en Rendimiento." />
                        </p>
                        <p className="mk-cob-n num">{formatear(cobertura.gastoSinClave, 'money', moneda)}</p>
                        <p className="t-cap mut40">{cobertura.sinClave.length} anuncios sin palabra clave</p>
                    </div>
                    <div className="tarjeta">
                        <p className="t-eyebrow mk-eyebrow-tip">
                            Sin anuncio
                            {cobertura.organicas.length > 0 && (
                                <Tip titulo="Palabras clave con leads y sin anuncio"
                                    texto={cobertura.organicas.map((f) => f.nombre).join(' · ')} />
                            )}
                        </p>
                        <p className="mk-cob-n num">{cobertura.organicas.length}</p>
                        <p className="t-cap mut40">palabras clave con leads, sin anuncio en Meta</p>
                    </div>
                </div>}
            </section>}

            {ver('tabla') && <section className="panel mk-panel-tabla">
                <div className="panel-cab mk-tabla-barra">
                    <div className="mk-cab-txt">
                        <h2 className="t-h3">{TITULO_TABLA}</h2>
                    </div>
                </div>
                {!anuncios.length ? (
                    <p className="t-cap mut mk-vacio">
                        {filtro ? 'Ningún anuncio con ese filtro en el período.' : datos.conectado
                            ? 'Ningún anuncio gastó en el período (o todavía no se sincronizó: tocá «Sincronizar»).'
                            : 'Cuando Meta Ads esté conectado, acá vas a ver cada campaña, conjunto y anuncio con su gasto.'}
                    </p>
                ) : (
                    <ArbolMeta anuncios={anuncios} claves={datos.claves} leadsPorClave={leadsPorClave}
                        cuentas={listaCuentas} moneda={moneda} guardando={guardando}
                        onElegirClave={elegirClave} onElegirEmbudo={elegirEmbudo} onElegirPrograma={elegirPrograma} />
                )}
            </section>}
        </div>
    );
};

export default ConexionMeta;
