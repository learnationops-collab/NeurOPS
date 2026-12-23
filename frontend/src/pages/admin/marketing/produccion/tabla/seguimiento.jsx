import { useState } from 'react';
import { RefreshCw, Scissors, Video } from 'lucide-react';
import { EmptyState, Modal, ModalHeader } from '../../../../../components/standard';
import { Celda } from '../comun/Celda';
import { Icono } from '../comun/iconos';
import { ponerCampos } from '../datos/acciones';
import { lista } from '../datos/modelo';
import { avanceDe } from '../grabacion/tomas';
import { yaGrabado } from '../grabacion/pasos';
import { aprobarYSubir, estadoVideos, mandarARevisar } from '../edicion/acciones';

const PASOS = {
    grabacion: [['grabar', 'Grabar', 'camara', '#C2CC57'], ['subir', 'Subir', 'exportar', '#F2994A']],
    edicion: [['editar', 'Editar', 'recortar', '#2BB3C4'], ['revisar', 'Revisar', 'impresiones', '#E0A93F'], ['subir', 'Subir', 'exportar', '#2FBF8F']],
};
const ANTES = ['idea', 'redaccion', 'optimizacion', 'grabacion'];
const pct = (h, t) => (t ? Math.round((h / t) * 100) : 0);
const demora = (ms) => { const h = ms / 36e5; return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 24 ? `${Math.round(h)} h` : `${(h / 24).toLocaleString('es-AR', { maximumFractionDigits: 1 })} d`; };
const esperaDe = (c) => { const r = (c.edRondas || []).at(-1); return pasoDe(c) === 'editar' && r?.ini && !r.fin ? demora(Date.now() - new Date(r.ini)) : ''; };
const pasoDe = (c) => c.edPaso || 'editar';
/** Las veces que algo volvió al editor, con lo que se le pidió. */
export const correccionesDe = (c) => (c.edRondas || []).filter((r, i) => r && (r.corr || i > 0));

/** La barra con su porcentaje. `partes`: [{ color, ancho }] si se reparte por pasos. */
export function Avance({ n, tip, partes, color, largo }) {
    return (
        <span className={`prd-avance${n >= 100 ? ' is-listo' : ''}${largo ? ' prd-avance--largo' : ''}`} style={{ '--c': color }} data-tip={tip}>
            <i>{partes ? partes.map((p) => <s key={p.color} style={{ width: `${p.ancho}%`, background: p.color }} />) : <s style={{ width: `${n}%` }} />}</i><b>{n}%</b>
        </span>
    );
}

export function Correcciones({ creativos, onClose }) {
    const con = creativos.map((c) => [c, correccionesDe(c)]).filter(([, l]) => l.length);
    return (
        <Modal onClose={onClose} labelledBy="prd-correcciones" className="prd-modal">
            <ModalHeader titleId="prd-correcciones" title="Correcciones" subtitle="Lo que volvió de Revisar a Editar" icon={<RefreshCw size={18} aria-hidden="true" />} onClose={onClose} />
            <div className="prd-papelera">
                {!con.length && <EmptyState title="Nada volvió a edición" />}
                {con.flatMap(([c, l]) => l.map((r, i) => (
                    <div key={`${c.id}-${r.ini}-${i}`} className="prd-papelera__fila">
                        <b>{c.nombre || 'Sin nombre'}</b>
                        <small>{[r.ed || c.editor, r.ini && new Date(r.ini).toLocaleDateString('es-AR'), r.ini && r.fin && `volvió en ${demora(new Date(r.fin) - new Date(r.ini))}`].filter(Boolean).join(' · ')}</small>
                        <small>{r.fb?.texto || 'Sin nota'}{r.fb?.loom && <> · <a href={r.fb.loom} target="_blank" rel="noreferrer">Loom</a></>}</small>
                    </div>
                )))}
            </div>
        </Modal>
    );
}

/** Lo que va al lado del nombre en Grabación y Edición: el paso, las correcciones y el avance. */
export function Seguimiento({ c, etapa, piezas, onAbrir }) {
    const [ve, setVe] = useState(false);
    const pasos = PASOS[etapa];
    const actual = (etapa === 'edicion' ? c.edPaso : c.grPaso) || pasos[0][0];
    const p = pasos.find((x) => x[0] === actual) || pasos[0];
    const espera = etapa === 'edicion' ? esperaDe(c) : '';
    const ir = (v) => {
        if (etapa === 'grabacion') { if (v === 'subir') yaGrabado(c.id); else ponerCampos(c.id, { grPaso: 'grabar' }); return; }
        if (v === 'revisar') mandarARevisar(c.id);
        else if (v === 'subir') aprobarYSubir(c.id);
        else onAbrir(c.id); // volver a editar pide qué corregir: se escribe en la hoja
    };
    const g = etapa === 'grabacion' ? avanceDe(c, piezas) : null;
    const v = etapa === 'edicion' ? estadoVideos(c, piezas) : null;
    const corr = correccionesDe(c).length;
    return (
        <span className="prd-seg">
            <span className="prd-paso" data-tip={`${p[1]}${espera ? `|Hace ${espera} que lo tiene el editor` : ''}`}>
                <Celda label={`Paso de ${c.nombre || 'sin nombre'}`} color={p[3]} value={p[0]} onChange={ir} options={pasos.map(([value, label, n, color]) => ({ value, label, icon: <Icono n={n} />, iconColor: color }))} />
                {espera && <em style={{ '--c': p[3] }}>{espera}</em>}
            </span>
            {etapa === 'edicion' && corr > 0 && <button type="button" className="prd-corr" aria-label={`${corr} correcciones`} onClick={() => setVe(true)}><RefreshCw size={12} aria-hidden="true" />{corr}</button>}
            {g && <Avance n={g.pct} color="#C2CC57" tip={`Grabado|${g.hechas} de ${g.total} partes`} />}
            {v && <Avance n={actual !== 'editar' ? 100 : pct(v.conVideo, v.total)} color="#2BB3C4" tip={`Editado|${v.conVideo} de ${v.total} videos subidos · ${v.ok} aprobados`} />}
            {ve && <Correcciones creativos={[c]} onClose={() => setVe(false)} />}
        </span>
    );
}

/** La pastilla de la cabecera: cuánto de todo lo que entró a la etapa ya está hecho. */
export function AvanceTotal({ etapa, filas, datos, piezas }) {
    const [ve, setVe] = useState(false);
    const todos = lista(datos.creativos);
    if (etapa === 'grabacion') {
        // Cuenta también lo que ya se grabó y pasó a Edición o más allá.
        const suma = (l, ya) => l.reduce((n, c) => { const a = avanceDe(c, piezas); return { h: n.h + (ya ? a.total : a.hechas), t: n.t + a.total }; }, { h: 0, t: 0 });
        const a = suma(filas, false); const b = suma(todos.filter((c) => !ANTES.includes(c.estado) && c.app !== 'organico'), true);
        const h = a.h + b.h; const t = a.t + b.t;
        return t ? <span className="prd-total" style={{ '--c': '#C2CC57' }}><Video size={15} aria-hidden="true" />Grabado<Avance largo n={pct(h, t)} color="#C2CC57" tip={`Grabado|${h} de ${t} partes`} /></span> : null;
    }
    // Lo subido y en Montaje cuenta como hecho; lo que está en Revisar ya volvió editado.
    const subidos = todos.filter((c) => c.estado === 'montaje' && c.app !== 'organico').length;
    const revisar = filas.filter((c) => pasoDe(c) !== 'editar').length;
    const editar = filas.length - revisar;
    const t = subidos + revisar + editar;
    if (!t) return null;
    const corr = todos.reduce((n, c) => n + correccionesDe(c).length, 0);
    const partes = [[subidos, '#2FBF8F'], [revisar, '#E0A93F'], [editar, '#2BB3C4']].filter(([n]) => n).map(([n, color]) => ({ color, ancho: (n / t) * 100 }));
    return (
        <>
            <button type="button" className="prd-total" style={{ '--c': '#2BB3C4' }} aria-label="Editado: ver las correcciones" onClick={() => setVe(true)}>
                <span className="prd-total__ico"><Scissors size={15} aria-hidden="true" />{corr > 0 && <em>{corr}</em>}</span>
                Editado<Avance largo n={pct(subidos + revisar, t)} color="#2BB3C4" partes={partes} tip={`Editado|${subidos} subidos · ${revisar} en revisión · ${editar} editándose`} />
            </button>
            {ve && <Correcciones creativos={todos} onClose={() => setVe(false)} />}
        </>
    );
}
