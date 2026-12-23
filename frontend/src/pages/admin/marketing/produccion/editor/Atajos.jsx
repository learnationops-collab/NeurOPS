import { Clipboard, Copy, Download } from 'lucide-react';
import { toast } from '../../../../../components/standard';
import { duplicarCreativo } from '../datos/acciones';
import { bloquesDe, piezasDe, sinEtiquetas } from '../datos/modelo';

/** El guion en secciones `[título, [textos]]`: todos los hooks, el body por bloques y todas las CTA. */
const secciones = (c, piezas) => [
    ['Hook', piezasDe(piezas, c.id, 'hook').map((p) => p.texto)], ['Body', bloquesDe(c)], ['CTA', piezasDe(piezas, c.id, 'cta').map((p) => p.texto)],
].map(([t, l]) => [t, l.map((x) => sinEtiquetas(x).trim()).filter(Boolean)]).filter(([, l]) => l.length);

async function copiar(c, piezas) {
    const texto = [c.nombre || 'Sin nombre', ...secciones(c, piezas).map(([t, l]) => `${t.toUpperCase()}\n${l.map((x, i) => (l.length > 1 && t !== 'Body' ? `${i + 1}. ${x}` : x)).join('\n\n')}`)].join('\n\n');
    try { await navigator.clipboard.writeText(texto); toast('Guion copiado'); } catch { toast('No se pudo copiar', 'error'); }
}

/** Abre el guion en una ventana para imprimirlo o guardarlo como PDF. Los textos van como nodos, nunca como HTML. */
function pdf(c, piezas) {
    const w = window.open('', '_blank', 'width=820,height=900');
    if (!w) { toast('El navegador bloqueó la ventana del PDF', 'error'); return; }
    const d = w.document;
    const poner = (tag, texto) => { const e = d.createElement(tag); e.textContent = texto; d.body.append(e); };
    d.title = c.nombre || 'Guion';
    const estilo = d.createElement('style');
    estilo.textContent = 'body{font:15px/1.6 Montserrat,Arial,sans-serif;max-width:680px;margin:40px auto;color:#111}h1{font-size:26px}h2{margin:28px 0 8px;font-size:15px}p{margin:0 0 12px;white-space:pre-wrap;break-inside:avoid}';
    d.head.append(estilo);
    poner('h1', c.nombre || 'Sin nombre');
    secciones(c, piezas).forEach(([t, l]) => { poner('h2', t); l.forEach((x, i) => poner('p', l.length > 1 && t !== 'Body' ? `${i + 1}. ${x}` : x)); });
    w.focus();
    w.print();
}

export default function Atajos({ c, piezas }) {
    const tiles = [
        ['Duplicar', Copy, '#2BB3C4', () => { if (duplicarCreativo(c.id)) toast('Se creó la copia, en Redacción'); }],
        ['Copiar', Clipboard, '#5B7CFF', () => copiar(c, piezas)],
        ['PDF', Download, '#FF3FA4', () => pdf(c, piezas)],
    ];
    return (
        <div className="prd-tiles">
            {tiles.map(([label, I, color, hacer]) => <button key={label} type="button" style={{ '--c': color }} onClick={hacer}><i><I size={15} aria-hidden="true" /></i>{label}</button>)}
        </div>
    );
}
