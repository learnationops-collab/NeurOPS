// La campaña del taller (ADR-W539): se arma una vez y sale sola de lunes a sábado a las 9:00 hasta cubrir la lista.
// A la izquierda cómo va y cómo se reparte hasta el taller; a la derecha lo que ve la persona.
import { useState } from 'react';
import { ChevronLeft, ListPlus } from 'lucide-react';
import { Button, Chip, EmptyState, Kpi, Modal, ModalHeader, Select, Stepper, Switch, TextArea, toast } from '../../../components/standard';
import { BotonAyuda } from './Ayuda';
import { partesDe, useBroadcast } from './useBroadcast';
import { mensajeDe } from './useBroadcasts';
import { diaCorto, diaLargo, horaAr, nombreDia } from './useCampana';

const AFUERA = [
    ['alumnos', 'Alumnos', 'var(--ln-danger, #e8624f)'], ['clientes', 'Clientes', 'var(--ln-danger, #e8624f)'],
    ['agendados', 'Agendaron · 30 días', 'var(--ln-brand, #FF3FA4)'], ['charla', 'Hablando con un setter', 'var(--ln-info, #5b7cff)'],
    ['descansan', 'Descansan · 3 sin leer', 'var(--ln-text-faint, #8a8ea0)'], ['bajas', 'Bajas', 'var(--ln-warning, #e0a63a)'],
    ['no_entrega', 'WhatsApp no les entrega', 'var(--ln-warning, #e0a63a)'], ['equipo', 'Equipo', 'var(--ln-text-faint, #8a8ea0)'],
];
const ROTULO = { anterior: 'taller anterior', opening: 'Opening', libre: 'margen', taller: 'Taller' };

function Calendario({ t, hora }) {
    const max = Math.max(1, ...t.calendario.map((d) => d.salio ?? d.plan ?? 0));
    return (
        <div className="bwc-cal">
            {t.calendario.map((d) => {
                const n = d.salio ?? d.plan;
                const ultima = d.dia === t.ultima;
                return (
                    <div key={d.dia} className="bwc-cdia" data-tipo={d.tipo} data-salio={d.salio != null || undefined}>
                        <small>{diaCorto(d.dia)}</small>
                        <span className="bwc-col">{d.tipo === 'taller' ? <i style={{ height: '100%' }} /> : n ? <i style={{ height: `${(n / max) * 90}%` }} /> : null}</span>
                        <b>{d.tipo === 'taller' ? 'Taller' : d.tipo === 'tanda' ? (n ?? '—') : '—'}</b>
                        <em>{d.tipo === 'taller' ? horaAr(t.inicio_at) : d.tipo === 'tanda' ? (d.salio != null ? 'salió' : ultima ? 'completa' : hora) : ROTULO[d.tipo]}</em>
                    </div>
                );
            })}
        </div>
    );
}

function Lista({ campana, onClose }) {
    const [csv, setCsv] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const sumar = () => {
        setOcupado(true);
        campana.sumarLista(csv).then((r) => { toast(`${r.sumados} sumados · ${r.ya_estaban} ya estaban`); onClose(); })
            .catch((e) => toast(mensajeDe(e, 'No se pudo sumar'), 'error')).finally(() => setOcupado(false));
    };
    return (
        <Modal onClose={onClose} labelledBy="bwc-lista-t">
            <ModalHeader icon={<ListPlus aria-hidden="true" />} title="Agregar a la lista" titleId="bwc-lista-t"
                subtitle="Un número por renglón, o teléfono y nombre separados por coma (la exportación de un grupo o un CSV)" onClose={onClose} />
            <TextArea rows={9} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={'+54 9 11 1234-5678, Laura\n+52 55 1234 5678'} />
            <div className="bwc-fila bwc-fila--fin">
                <Button variant="ghost" onClick={onClose}>Cancelar</Button>
                <Button variant="primary" disabled={ocupado || !csv.trim()} onClick={sumar}>Sumar a la lista</Button>
            </div>
        </Modal>
    );
}

function Telefono({ c, t, plantillas, onPlantilla }) {
    const nombre = t?.plantilla || c.plantilla;
    const p = (plantillas || []).find((x) => x.name === nombre);
    const valores = c.parametros.map((k) => (k === 'nombre' ? 'Laura' : t?.variables?.[k] || `{${k}}`));
    const { cuerpo, botones } = p ? partesDe(p) : { cuerpo: '', botones: [] };
    const partes = cuerpo.split(/(\{\{\d+\}\})/);
    return (
        <aside className="bwc-tel" aria-label="Lo que ve la persona">
            <span className="bwz-lbl">Lo que ve la persona</span>
            {c.variantes.length > 1
                ? <small className="bwc-tenue">Esta semana: <b>{nombre}</b> · rota entre {c.variantes.length} variantes, una por taller</small>
                : <Select size="sm" label="Plantilla" value={c.plantilla} onChange={onPlantilla}
                    options={(plantillas || []).map((x) => ({ value: x.name, label: x.name }))} />}
            <div className="bwc-pant">
                {p ? <div className="bwc-burb">{partes.map((x, i) => {
                    const m = x.match(/^\{\{(\d+)\}\}$/);
                    return m ? <b key={i} className="bwc-var">{valores[Number(m[1]) - 1] ?? x}</b> : x;
                })}<small>{c.hora}</small></div> : <p className="bwz-hint">{plantillas ? 'Esa plantilla no está aprobada' : 'Trayendo la plantilla…'}</p>}
                {botones.length > 0 && <div className="bwc-wab">{botones.map((b) => <span key={b}>{b}</span>)}</div>}
            </div>
        </aside>
    );
}

export default function Campana({ campana, onVolver, onAyuda }) {
    const { datos, error } = campana;
    const wa = useBroadcast();
    const [porDia, setPorDia] = useState(null);
    const [lista, setLista] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    if (!datos) return error ? <EmptyState title={error} /> : <div className="bwc-pagina"><div className="bwc-panel bwc-hueso" /></div>;
    const c = datos.config;
    const t = datos.taller;
    const guardar = (cambios, ok) => {
        setOcupado(true);
        return campana.guardar(cambios).then(() => { if (ok) toast(ok); setPorDia(null); })
            .catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error')).finally(() => setOcupado(false));
    };
    const pd = porDia ?? c.por_dia;
    const sale = t?.proxima;
    const libres = Math.max(0, datos.hoy.tope - datos.hoy.usados);
    return (
        <div className="bwc-pagina">
            <div className="bwc-camp">
                <section className="bwc-panel">
                    <div className="bwc-cab">
                        <div>
                            <span className="bwz-lbl">Campaña del taller <BotonAyuda tema="campana" onAyuda={onAyuda} /></span>
                            <h2>{t ? `${diaLargo(t.fecha)} · ${horaAr(t.inicio_at) || 'sin hora'} AR` : 'No hay un taller por delante'}</h2>
                        </div>
                        <label className="bwc-sw"><Switch checked={c.activa} label="Campaña activa" disabled={ocupado}
                            onChange={(v) => guardar({ activa: v }, v ? 'Campaña activa' : 'Campaña apagada')} /><b>{c.activa ? 'Activa' : 'Apagada'}</b></label>
                    </div>
                    {t?.falta && <p className="bwc-aviso">{t.falta}: la invitación de la campaña no sale hasta cargarlo.</p>}
                    {t?.frenada && (
                        <p className="bwc-aviso">La invitación se frenó después de la prueba: {t.frenada}.{' '}
                            <Button size="sm" disabled={ocupado} onClick={() => {
                                setOcupado(true);
                                campana.seguir().then(() => toast('Sale el resto'))
                                    .catch((e) => toast(mensajeDe(e, 'No se pudo'), 'error')).finally(() => setOcupado(false));
                            }}>Mandar el resto</Button></p>
                    )}
                    {c.unica && (
                        <p className="bwc-aviso">Sale toda junta el <b>{diaLargo(c.unica)}</b> y ningún otro día.{' '}
                            <Button size="sm" disabled={ocupado} onClick={() => guardar({ unica: null }, 'Vuelve a repartirse por día')}>Repartir por día</Button></p>
                    )}
                    {t && (
                        <>
                            <div className="bwc-kpis">
                                <Kpi label="En la lista" value={t.en_lista}><small>{c.etiqueta}</small></Kpi>
                                <Kpi label="Ya invitados" value={t.invitados}><small>para este taller</small></Kpi>
                                <Kpi label="Faltan" value={t.faltan}><small>{t.ultima ? `salen hasta el ${nombreDia(t.ultima).toLowerCase()}` : 'no quedan días'}</small></Kpi>
                                <Kpi label="Se sumaron" value={t.sumaron}><small>tocaron «Darme acceso»</small></Kpi>
                                <Kpi label="Salieron" value={(t.afuera.bajas || 0) + (t.afuera.no_entrega || 0)}><small>{t.afuera.bajas} bajas · {t.afuera.no_entrega} no reciben</small></Kpi>
                            </div>
                            <div className="bwc-bloque">
                                <span className="bwz-lbl">Cómo se reparte hasta el taller</span>
                                <Calendario t={t} hora={c.hora} />
                                <span className="bwc-fila">
                                    <span className="bwz-lbl">Por día, hasta</span>
                                    <Stepper value={pd} min={1} max={2000} label="Por día" onChange={setPorDia} />
                                    <BotonAyuda tema="cupo" onAyuda={onAyuda} />
                                    {porDia != null && porDia !== c.por_dia && <Button variant="primary" disabled={ocupado} onClick={() => guardar({ por_dia: porDia }, 'Guardado')}>Guardar</Button>}
                                    <small className="bwc-tenue">Hoy quedan {libres} de {datos.hoy.tope} en el número</small>
                                </span>
                            </div>
                            <div className="bwc-bloque">
                                <span className="bwz-lbl">Afuera de la campaña <BotonAyuda tema="afuera" onAyuda={onAyuda} /></span>
                                <span className="bwc-chips">
                                    {AFUERA.filter(([k]) => t.afuera[k]).map(([k, txt, color]) => <Chip key={k} subtle color={color}>{txt} <b>−{t.afuera[k]}</b></Chip>)}
                                    {t.afuera.ya > 0 && <Chip subtle color="var(--ln-success, #1f9d6b)">Ya están en el taller <b>−{t.afuera.ya}</b></Chip>}
                                </span>
                            </div>
                            <p className="bwc-frase">{!c.activa ? <>La campaña está <b>apagada</b>: prendela para que salga sola.</>
                                : sale ? <><b>{diaCorto(sale.dia)} · {c.hora}</b> salen <b>{sale.n}</b>{t.ultima && t.ultima !== sale.dia ? <> · lista completa el <b>{nombreDia(t.ultima).toLowerCase()}</b></> : null}</>
                                    : <>Para este taller no sale nada más: {t.faltan ? 'no quedan días de campaña' : 'ya se invitó a toda la lista'}.</>}</p>
                        </>
                    )}
                    <footer className="bwc-fila bwc-fila--fin">
                        {onVolver && <Button variant="ghost" icon={<ChevronLeft />} onClick={onVolver}>Volver</Button>}
                        <span className="bwz-pie-sp" />
                        <Button icon={<ListPlus />} onClick={() => setLista(true)}>Agregar a la lista</Button>
                    </footer>
                </section>
                <Telefono c={c} t={t} plantillas={wa.plantillas} onPlantilla={(v) => guardar({ plantilla: v }, 'Plantilla cambiada')} />
            </div>
            {lista && <Lista campana={campana} onClose={() => setLista(false)} />}
        </div>
    );
}
