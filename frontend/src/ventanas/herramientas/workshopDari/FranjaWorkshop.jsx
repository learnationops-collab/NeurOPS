// La franja de Workshop arriba de Confirmar, en el inicio de Dari (ADR-W659): cuánto falta, qué le toca y cómo viene la
// clase. Resuelve ahí lo urgente (copiar el mensaje, marcar el pitch); el resto abre la sección Workshop donde corresponde.
import { AlertTriangle, Copy } from 'lucide-react';
import { Button, LinkButton, toast } from '../../../components/standard';
import { avisosDe } from './Avisos';
import { Cuenta } from './Cabecera';
import { BotonPitch } from './EnVivo';
import HoraTaller from './HoraTaller';
import { CopiarLink, linksDe, UrlLink } from './LinksActivos';
import { alPitch } from './ListaSala';
import { faseDe, momentoDe, porCorregir, porMandar, resultados, useAhora } from './tiempo';
import { copiarYAbrir, diaDe, hoyTaller, sumarDias, useMensajes } from './useMensajes';
import { adentro, enMinuto, useSala } from './useSala';
import { diaCorto, fechaLarga, horaEn, mensajeDe, useWorkshopDari, ZONA_TALLER } from './useWorkshopDari';
import '../../../pages/comercial/comercial.css';
import './workshopDari.css';
import './tablero.css';
import './sala.css';
import './franja.css';

const HORA_MS = 3600000;
const A_QUIEN = { nuevos: 'al grupo de nuevos', antiguos: 'al grupo de antiguos', ambos: 'a los dos grupos' };

/** Cuándo sale, en la hora de Mario y en la de Dari. */
function cuandoSale(ms) {
    const iso = new Date(ms).toISOString();
    const dia = diaDe(iso);
    const rotulo = dia === hoyTaller() ? 'Hoy' : dia === sumarDias(hoyTaller(), 1) ? 'Mañana' : diaCorto(dia);
    return `${rotulo} a las ${horaEn(iso, ZONA_TALLER)} de Brasil (${horaEn(iso, 'America/Caracas')} de Venezuela)`;
}

/** La invitación de la campaña: cuándo sale o, si ya salió, cómo le fue. */
function Invitacion({ broadcast }) {
    const filas = (broadcast?.pasos || []).filter((p) => p.a_quien === 'lista');
    const salieron = filas.filter((p) => p.estado === 'lanzado');
    if (!filas.length) return null;
    if (!salieron.length) return <li>La invitación sale el {diaCorto(diaDe(filas[0].momento))} a las {horaEn(filas[0].momento, ZONA_TALLER)} de Brasil</li>;
    const suma = (f) => salieron.reduce((n, p) => n + (f(p) || 0), 0);
    return (
        <li>
            Invitación: <b>{suma((p) => resultados(p.por_estado).enviados)}</b> enviadas, <b>{suma((p) => p.se_anotaron)}</b> se anotaron, <b>{suma((p) => p.bajas)}</b> se dieron de baja
        </li>
    );
}

function Toca({ rotulo, titulo, detalle, ya, children }) {
    return (
        <>
            <div className="fw-toca">
                <p className={ya ? 'fw-ya' : undefined}>{rotulo}</p>
                <h2>{titulo}</h2>
                {detalle && <p>{detalle}</p>}
            </div>
            <div className="fw-acc">{children}</div>
        </>
    );
}

function TocaMensaje({ m, cuando, ya, mensajes, onAbrir }) {
    const sinTexto = !(m.texto || '').trim();
    const abrir = (editando) => onAbrir({ vista: 'mensajes', mensaje: m.id, editando });
    const marcar = () => mensajes.marcar(m.id, true).catch((e) => toast(mensajeDe(e, 'No se pudo marcar'), 'error'));
    return (
        <Toca ya={ya} rotulo={ya ? 'Ahora te toca' : 'Lo próximo'} titulo={m.titulo}
            detalle={`${cuandoSale(cuando)}, ${A_QUIEN[m.grupo]}${sinTexto ? '. Todavía no tiene texto.' : ''}`}>
            {sinTexto && <Button size="md" variant="primary" onClick={() => abrir(true)}>Escribir el texto</Button>}
            {!sinTexto && ya && <Button size="md" variant="primary" icon={<Copy />} onClick={() => copiarYAbrir(m, mensajes.datos.variables)}>Copiar y abrir el grupo</Button>}
            {!sinTexto && ya && <Button size="md" onClick={marcar}>Ya lo mandé</Button>}
            {!sinTexto && !ya && <Button size="md" onClick={() => abrir(false)}>Ver el mensaje</Button>}
        </Toca>
    );
}

function Franja({ estado, sala, onAbrir }) {
    const ahora = useAhora(15000);
    const { datos } = estado;
    const t = datos.taller;
    const mensajes = useMensajes(t.id);
    const lista = mensajes.datos?.mensajes || [];
    const fase = t.inicio_at ? faseDe(t.inicio_at, ahora) : 'antes';
    // La sala que contesta el servidor puede ser la de la clase anterior: solo sirve la de esta.
    const s = sala?.datos?.taller?.id === t.id ? sala.datos : null;
    const abierta = s?.minuto != null;
    const dentro = abierta ? s.gente.filter(adentro).length : 0;
    const antes = abierta && s.minuto >= 0 ? enMinuto(s.anterior?.curva, s.minuto) : null;
    const sinAgenda = s?.pitch.inicio ? s.gente.filter((p) => alPitch(p, s) && !p.agenda).length : 0;

    const m = porMandar(lista, t.date)[0];
    const cuando = m && momentoDe(m, t.date);
    const ya = !!m && cuando <= ahora;
    const pitch = fase === 'vivo' && abierta && !s.pitch.fin;
    const [grupo] = linksDe(datos);
    const avisos = avisosDe({
        datos, ahora, problemas: porCorregir(lista, t.date, t.inicio_at),
        onVer: (id) => onAbrir({ vista: 'mensajes', mensaje: id, editando: true }), onModal: (modal) => onAbrir({ modal }),
    });
    return (
        <section className="dc-shell dc-shell--embebido ws tb fw" aria-label="Workshop de la semana">
            <div className="fw-cuando">
                <p className="tb-fecha">Clase del {t.inicio_at ? fechaLarga(t.inicio_at) : diaCorto(t.date)}</p>
                {fase === 'vivo' && abierta
                    ? <p className="tb-cuenta"><b>{dentro}</b><span>en la sala ahora</span></p>
                    : <Cuenta inicio={t.inicio_at} />}
                <HoraTaller inicio={t.inicio_at} />
            </div>
            {ya && <TocaMensaje m={m} cuando={cuando} ya mensajes={mensajes} onAbrir={onAbrir} />}
            {!ya && pitch && (
                <Toca ya rotulo="Ahora te toca" titulo={s.pitch.inicio ? 'Marcar cuándo termina el pitch' : 'Marcar cuándo empieza el pitch'}
                    detalle={!s.pitch.inicio && s.anterior?.pitch?.minuto ? `La clase anterior empezó al minuto ${Math.round(s.anterior.pitch.minuto)}` : ''}>
                    <BotonPitch datos={s} sala={sala} />
                </Toca>
            )}
            {!ya && !pitch && sinAgenda > 0 && (
                <Toca ya rotulo="Ahora te toca" titulo={`Escribirles a ${sinAgenda} que vieron el pitch y no agendaron`}>
                    <Button size="md" variant="primary" onClick={() => onAbrir({ vista: 'vivo' })}>Ver la lista</Button>
                </Toca>
            )}
            {!ya && !pitch && !sinAgenda && m && <TocaMensaje m={m} cuando={cuando} mensajes={mensajes} onAbrir={onAbrir} />}
            <ul className="fw-pie">
                {grupo.url && !grupo.mal && <li className="fw-link">Link activo del grupo: <UrlLink url={grupo.url} /><CopiarLink nombre={grupo.nombre} url={grupo.url} /></li>}
                {fase === 'antes' && abierta && <li>Ya entraron a la sala: <b>{dentro}</b></li>}
                {antes != null && <li>La clase anterior, a esta altura: <b>{antes}</b></li>}
                {s && s.agendas.length > 0 && <li>Agendaron: <b>{s.agendas.length}</b></li>}
                {fase === 'antes' && <Invitacion broadcast={mensajes.datos?.broadcast} />}
                {fase === 'antes' && t.whatsapp_leads > 0 && <li>En el grupo nuevo: <b>{t.whatsapp_leads}</b></li>}
                {mensajes.datos && avisos.map(([k, texto, accion, hacer]) => (
                    <li key={k} className="fw-mal"><AlertTriangle aria-hidden="true" /><span>{texto}</span><LinkButton onClick={hacer}>{accion}</LinkButton></li>
                ))}
            </ul>
        </section>
    );
}

/** Con la sala: solo cerca de la clase, porque se le pregunta a Meet. */
function ConSala(props) {
    const sala = useSala(props.estado.datos.taller.id);
    return <Franja {...props} sala={sala} />;
}

export default function FranjaWorkshop({ onAbrir }) {
    const estado = useWorkshopDari();
    const ahora = useAhora(60000);
    const t = estado.datos?.taller;
    if (!t) return null;   // sin clase o sin respuesta no ocupa lugar en su inicio
    const cerca = t.inicio_at && ahora >= Date.parse(t.inicio_at) - HORA_MS && ahora <= Date.parse(t.inicio_at) + 3 * HORA_MS;
    return cerca ? <ConSala key={t.id} estado={estado} onAbrir={onAbrir} /> : <Franja key={t.id} estado={estado} onAbrir={onAbrir} />;
}
