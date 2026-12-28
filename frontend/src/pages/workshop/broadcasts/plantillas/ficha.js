// Una plantilla mientras se arma (ADR-W688): lo que Meta pide de ella. El servidor lo vuelve a mirar antes de mandarla
// (`app/whatsapp/plantillas_ficha.py`): si cambia un tope, cambia en los dos lados.
import { CalendarPlus, ExternalLink, Megaphone, Phone, Reply } from 'lucide-react';
import { datosDe } from '../revisar';

export const NUEVA = { id: null, de: null, n: '', cat: 'Marketing', idi: 'es', enc: 'no', et: '', arch: null, tx: '', ej: [], pie: '', bt: [], st: 'bor', mot: '' };
export const CATEGORIAS = [['Marketing', Megaphone, 'Invitar, vender, reactivar'], ['Utilidad', CalendarPlus, 'Avisar algo que ya pidió']];
export const IDIOMAS = [['es', 'Español'], ['es_MX', 'México'], ['es_AR', 'Argentina'], ['en_US', 'Inglés']];
export const BOTONES = { resp: ['Respuesta', Reply], link: ['Link', ExternalLink], tel: ['Llamar', Phone] };
export const ACEPTA = { imagen: 'image/png,image/jpeg', video: 'video/mp4', doc: 'application/pdf' };
export const [MAX_BOTONES, LARGO_TEXTO, LARGO_CORTO, LARGO_BOTON] = [10, 1024, 60, 25];
const TOPES = { resp: MAX_BOTONES, link: 2, tel: 1 };

export const nombreLimpio = (v) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_]+/g, '_').slice(0, 120);
export const entraOtro = (bt, tipo) => bt.length < MAX_BOTONES && bt.filter((b) => b.tipo === tipo).length < TOPES[tipo];
/** Meta pone primero los de respuesta. */
export const sumarBoton = (bt, tipo) => {
    const nuevo = { t: '', tipo, v: '' };
    return tipo === 'resp' ? [...bt.filter((b) => b.tipo === 'resp'), nuevo, ...bt.filter((b) => b.tipo !== 'resp')] : [...bt, nuevo];
};
const botonBien = (b) => b.t.trim() && b.t.length <= LARGO_BOTON
    && (b.tipo === 'resp' || (b.tipo === 'link' ? /^https?:\/\/[^\s{}]+$/.test(b.v.trim()) : b.v.replace(/\D/g, '').length >= 8));

/** [[paso, si está, texto]]. `otras`: las demás plantillas, para que no se repita el nombre. */
export function revisarFicha(X, otras) {
    const tx = X.tx.trim();
    const n = datosDe(X.tx);
    const iguales = new Set(X.bt.map((b) => b.t.trim())).size < X.bt.length;
    return [
        ['datos', /^[a-z0-9_]+$/.test(X.n) && !otras.some((f) => f.n === X.n), 'Nombre único, en minúsculas'],
        ['mensaje', !!tx && X.tx.length <= LARGO_TEXTO, `Texto de hasta ${LARGO_TEXTO} caracteres`],
        ['mensaje', !/^\{\{\d+\}\}|\{\{\d+\}\}$/.test(tx), 'No empieza ni termina con un dato'],
        ['mensaje', Array.from({ length: n }, (_, i) => X.tx.includes(`{{${i + 1}}}`) && (X.ej[i] || '').trim()).every(Boolean), n ? 'Ejemplo para cada dato' : 'Sin datos que completar'],
        ['mensaje', X.enc === 'no' || (X.enc === 'texto' ? !!X.et.trim() : !!X.arch), X.enc === 'no' ? 'Sin encabezado' : 'Encabezado completo'],
        ['botones', X.bt.every(botonBien) && !iguales, X.bt.length ? 'Botones completos' : 'Sin botones'],
    ];
}
