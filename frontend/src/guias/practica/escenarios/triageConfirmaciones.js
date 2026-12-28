// El escenario de «Confirmá tus llamadas desde el Inbox» (ADR-W660): qué contesta cada pedido de Confirmar,
// cuándo un paso está hecho y cómo se corrige la evaluación. Los leads y las formas de la API, en `triageDatos.js`.
import { olvidarLinea } from '../../../components/whatsapp/useEscribirWhatsapp';
import { guardarBorrador } from '../../../pages/inbox/conversaciones/borradores';
import { NoSePractica } from '../adaptador';
import { LINEA, conversacion, crear, datos, decir, ficha, filaDeck, horarios, plantilla, repetir } from './triageDatos';

const deAgenda = (S, id) => {
    const l = S.leads.find((x) => x.id === Number(id));
    if (!l) throw new NoSePractica('Ese lead no es de la práctica');
    return l;
};
const deContacto = (S, id) => deAgenda(S, id + 1000);
const viva = (l) => !l.res || l.res.tipo === 'repro';

let nota = 0;
function anotar(l, texto, tema, enChat = false) {
    if (!String(texto || '').trim()) throw new NoSePractica('La nota está vacía');
    nota -= 1;
    const n = { id: nota, texto: String(texto).trim(), tema: tema === 'confirmacion' ? tema : 'llamada', en: new Date().toISOString(), enChat };
    l.notas.push(n);
    return n;
}
function escribir(l, texto) {
    decir(l, 'vos', texto);
    l.enviados += 1;
    if (l.etapa === 'por_contactar') l.etapa = 'contactado';
    if (l.responde) { decir(l, 'lead', l.responde, 1000); l.responde = null; }
}
const marcarEtapa = (l, on) => { l.etapa = on ? 'confirmado' : l.enviados ? 'contactado' : 'por_contactar'; if (!on) l.confirma = null; };

const HORARIO_PEDIDO = (l) => `Mirá su mensaje: pide ${l.pideTexto}`;
function reprogramar(S, l, { inicio, motivo }) {
    // Con ayuda, el horario equivocado no se guarda: el paso quedaría sin salida. Solo, se guarda y lo dice la evaluación.
    if (S.etapa === 'ayuda' && inicio !== l.pide) throw new NoSePractica(HORARIO_PEDIDO(l));
    Object.assign(l, { inicio, paso: false, etapa: 'por_contactar', confirma: null, res: { tipo: 'repro', inicio, motivo } });
}

const rutas = [
    ['get', /^\/closer\/deck$/, (S, { params }) => (params.step !== 'confirmations' ? undefined
        : S.leads.filter((l) => viva(l) && l.paso === Boolean(params.pasadas)).sort((a, b) => a.inicio.localeCompare(b.inicio)).map(filaDeck))],
    ['get', /^\/inbox\/confirmaciones\/datos$/, (S, { params }) => {
        const ids = String(params.agendas || '').split(',').map(Number);
        return datos(S.leads.filter((l) => ids.includes(l.id)));
    }],
    ['post', /^\/inbox\/confirmaciones\/(-\d+)\/recordatorio$/, (S, { id, cuerpo }) => {
        const l = deAgenda(S, id);
        l.apagados = cuerpo.on ? l.apagados.filter((t) => t !== cuerpo.tipo) : [...l.apagados, cuerpo.tipo];
        return datos([l]);
    }],
    ['post', /^\/inbox\/confirmaciones\/(-\d+)\/confirmada$/, (S, { id, cuerpo }) => {
        const l = deAgenda(S, id);
        marcarEtapa(l, cuerpo.on !== false);
        if (cuerpo.on !== false) l.confirma = cuerpo.mensaje_id;
        return datos([l]);
    }],
    ['get', /^\/inbox\/conversaciones\/(-\d+)$/, (S, { id }) => conversacion(deContacto(S, id))],
    ['post', /^\/inbox\/conversaciones\/(-\d+)\/escribir$/, (S, { id, cuerpo }) => {
        if (!String(cuerpo.texto || '').trim()) throw new NoSePractica('En la práctica se responde con texto');
        const l = deContacto(S, id);
        escribir(l, cuerpo.texto.trim());
        return { id: l.chat[l.chat.length - 1].id, texto: cuerpo.texto };
    }],
    ['post', /^\/inbox\/conversaciones\/(-\d+)\/notas$/, (S, { id, cuerpo }) => ({ ...anotar(deContacto(S, id), cuerpo.texto, cuerpo.tema, true), avisados: ['el closer'] })],
    ['post', /^\/inbox\/conversaciones\/(-\d+)\/citas$/, (S, { id, cuerpo }) => anotar(deContacto(S, id),
        `«${cuerpo.texto}»${cuerpo.comentario ? ` ${cuerpo.comentario}` : ''}`, 'llamada')],
    ['get', /^\/whatsapp\/linea$/, () => ({ linea: LINEA })],
    ['get', /^\/whatsapp\/linea\/plantillas$/, (S, { params }) => {
        const l = deAgenda(S, params.agenda);
        const vista = plantilla(l);
        return { linea: LINEA, valores: {}, sugerida: null, ventana_hasta: null,
            plantillas: [{ nombre: 'confirmacion', idioma: 'es', texto: vista, vista, botones: [], variables: [], faltan: [] }] };
    }],
    ['post', /^\/whatsapp\/linea\/escribir$/, (S, { cuerpo }) => {
        const l = deAgenda(S, cuerpo.agenda);
        escribir(l, plantilla(l));
        return { contacto_id: l.contacto };
    }],
    ['get', /^\/ficha\/lead$/, (S, { params }) => {
        const l = deAgenda(S, params.appointment_id);
        S.abierta = l.id;
        return ficha(l);
    }],
    ['get', /^\/ficha\/comentarios-academia$/, () => ({ comentarios: [] })],
    ['get', /^\/ficha\/(-\d+)\/pedidos$/, () => ({ pedidos: [], puede_pedir: false })],
    ['get', /^\/ficha\/(-\d+)\/reprogramar\/opciones$/, (S, { id, params }) => horarios(S, deAgenda(S, id), params.rol)],
    ['patch', /^\/ficha\/(-\d+)\/confirmacion$/, (S, { id, cuerpo }) => {
        const l = deAgenda(S, id);
        if ('cerrada' in cuerpo) marcarEtapa(l, cuerpo.cerrada);
        if ('etapa' in cuerpo) { l.etapa = cuerpo.etapa; l.confirma = null; }
        if ('nota' in cuerpo) l.fija = String(cuerpo.nota || '').trim();
        return { ok: true };
    }],
    ['post', /^\/ficha\/(-\d+)\/nota$/, (S, { id, cuerpo }) => anotar(deAgenda(S, id), cuerpo.texto, cuerpo.tema)],
    ['post', /^\/ficha\/(-\d+)\/reprogramar$/, (S, { id, cuerpo }) => { reprogramar(S, deAgenda(S, id), cuerpo); return { ok: true }; }],
    ['post', /^\/ficha\/(-\d+)\/cancelar$/, (S, { id, cuerpo }) => { deAgenda(S, id).res = { tipo: 'cancelo', motivo: cuerpo.motivo }; return { ok: true }; }],
    ['post', /^\/ficha\/(-\d+)\/no-show$/, (S, { id, cuerpo }) => { deAgenda(S, id).res = { tipo: 'noshow', motivo: cuerpo.motivo }; return { ok: true }; }],
];

const con = (l, tema) => l.notas.some((n) => n.tema === tema) || (tema === 'llamada' && Boolean(l.fija));
const VALENTINA = -102, CAMILO = -103, LUCIA = -104;

// Cuándo está hecho un paso con ayuda. `hacer` lo deja hecho: así se retoma en la misión donde se cortó.
const esperas = [
    { value: 'plantilla', label: 'Le manda la plantilla a Valentina', ok: (S) => deAgenda(S, VALENTINA).enviados > 0,
        hacer: (S) => { const l = deAgenda(S, VALENTINA); escribir(l, plantilla(l)); } },
    { value: 'respuesta', label: 'Le contesta a Valentina', ok: (S) => deAgenda(S, VALENTINA).enviados > 1,
        hacer: (S) => escribir(deAgenda(S, VALENTINA), 'Sí, es por Meet. Te paso el link antes de la llamada.') },
    { value: 'nota_confirmacion', label: 'Deja la nota de confirmación', ok: (S) => con(deAgenda(S, VALENTINA), 'confirmacion'),
        hacer: (S) => anotar(deAgenda(S, VALENTINA), 'Confirmó, le pasé el link', 'confirmacion') },
    { value: 'nota_llamada', label: 'Deja la nota para la llamada', ok: (S) => con(deAgenda(S, VALENTINA), 'llamada'),
        hacer: (S) => anotar(deAgenda(S, VALENTINA), 'Estudia de noche y le cuesta organizarse', 'llamada') },
    { value: 'confirmada', label: 'Confirma a Valentina', ok: (S) => deAgenda(S, VALENTINA).etapa === 'confirmado',
        hacer: (S) => marcarEtapa(deAgenda(S, VALENTINA), true) },
    { value: 'reprogramada', label: 'Reprograma a Camilo', ok: (S) => deAgenda(S, CAMILO).res?.tipo === 'repro',
        hacer: (S) => { const l = deAgenda(S, CAMILO); reprogramar(S, l, { inicio: l.pide, motivo: 'Le surgió una guardia' }); } },
    { value: 'no_show', label: 'Registra el no show de Lucía', ok: (S) => deAgenda(S, LUCIA).res?.tipo === 'noshow',
        hacer: (S) => { deAgenda(S, LUCIA).res = { tipo: 'noshow', motivo: 'No contestó ningún mensaje' }; } },
];

// La evaluación mira cómo quedó cada lead, no qué botones se tocaron ni en qué orden. `tema`: lo que ve la dirección.
const CRITERIOS = [
    { id: -201, tema: 'Escribir, anotar y confirmar', bien: 'Le escribiste, dejaste las dos notas y quedó confirmado.',
        pista: 'Nadie le escribió todavía. Escribile, dejá las dos notas y confirmalo.',
        falta: (l) => (l.res ? 'Confirmó, pero quedó con otro resultado.'
            : !l.enviados ? 'No le escribiste desde Work.'
                : !con(l, 'confirmacion') ? 'Falta la nota de confirmación.'
                    : !con(l, 'llamada') ? 'Falta la nota para la llamada: contó que ya hizo dos cursos.'
                        : l.etapa !== 'confirmado' ? 'No quedó en Confirmado.' : null) },
    { id: -202, tema: 'Reprogramar a quien pide otro horario', bien: 'Reprogramada para el horario que pidió, con motivo.',
        pista: 'Leé su último mensaje: pide un horario puntual.',
        falta: (l) => (!l.res ? 'Pidió otro horario y sigue en el de hoy.' : l.res.tipo !== 'repro' ? 'Pidió otro horario: va Reprogramar.'
            : l.res.inicio !== l.pide ? `Pidió ${l.pideTexto} y quedó en otro horario.` : null) },
    { id: -203, tema: 'Cancelar a quien avisa', bien: 'Cancelada, con motivo.',
        pista: 'No quiere otro horario: avisó que no la va a hacer.',
        falta: (l) => (!l.res ? 'Avisó que no la hace y la llamada sigue en pie.' : l.res.tipo !== 'cancelo' ? 'Avisó antes de la hora: va Canceló.' : null) },
    { id: -204, tema: 'Registrar un no show', bien: 'Registrado como no show, con motivo.',
        pista: 'Está en «Ya pasaron» y nunca contestó.',
        falta: (l) => (!l.res ? 'Su llamada ya pasó y sigue sin reportar.' : l.res.tipo !== 'noshow' ? 'Nunca contestó ni apareció: va No show.' : null) },
];
const evaluar = (S) => CRITERIOS.map((c) => {
    const l = deAgenda(S, c.id);
    const falta = c.falta(l);
    return { id: c.id, nombre: l.nombre, tema: c.tema, ok: !falta, texto: falta || c.bien };
});
/** Una pista del lead que tiene abierto, si le falta algo; si no, del primero que falta. */
function pista(S) {
    const faltan = CRITERIOS.filter((c) => c.falta(deAgenda(S, c.id)));
    const c = faltan.find((x) => x.id === S.abierta) || faltan[0];
    return c ? `${deAgenda(S, c.id).nombre}: ${c.pista}` : null;
}

const CONTACTOS = [-101, -102, -103, -104, -201, -202, -203, -204].map((id) => id - 1000);

export default {
    label: 'Confirmar',
    consigna: 'Dejá los 4 leads como corresponde',
    detalle: 'Leé cada chat y resolvelo. Uno está en «Ya pasaron».',
    // El Inbox abre la última sección usada, y Reprogramar esconde horarios según la espera elegida.
    almacen: { 'inbox-seccion': 'confirmaciones', reprogramar_anticipacion_min: '60' },
    rutas, esperas, crear, evaluar, pista, repetir,
    limpiar: () => { olvidarLinea(); CONTACTOS.forEach((id) => guardarBorrador(id, '')); },
};
