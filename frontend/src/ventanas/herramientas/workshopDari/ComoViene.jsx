// «Cómo viene el taller»: un estado por fila (falta, en curso, listo, después) y una frase que dice qué pasa. Primero lo
// que falta. Abajo, los cuatro números de la semana.
import { Check } from 'lucide-react';
import { diaCorto } from './useWorkshopDari';

const ORDEN = { falta: 0, curso: 1, ok: 2, luego: 3 };
const usd = (n) => `US$ ${Math.round(n || 0).toLocaleString('es')}`;

function filas(datos, mensajes) {
    const t = datos.taller;
    const salida = [];
    const sumar = (estado, titulo, texto, progreso) => salida.push({ estado, titulo, texto, progreso });

    const l = datos.landings;
    if (l.estado === 'sin_taller' || l.estado === 'sin_grupo') sumar('falta', 'La landing no tiene grupo', 'Ningún taller tiene el grupo nuevo cargado: las visitas no tienen adónde ir.');
    else if (l.taller.id !== t.id) sumar('ok', 'Landing al día', `Ya apunta al taller del ${diaCorto(l.taller.fecha)}.`);
    else if (l.estado === 'heredado') sumar('falta', 'La landing manda a un grupo viejo', `Sigue mandando al grupo del ${diaCorto(l.heredado_de)}. Se arregla pegando el grupo nuevo.`);
    else sumar('ok', 'Landing al día', 'Muestra este taller en la hora de cada país y manda a cada visita al grupo de su conjunto de anuncios.');

    const m = datos.meta;
    if (m.conjuntos) sumar('ok', `Anuncios de Meta · ${m.conjuntos} ${m.conjuntos === 1 ? 'conjunto activo' : 'conjuntos activos'}`, `Work los reconoce como de workshop porque llevan a la landing de la clase. ${usd(m.inversion)} gastados para este taller.`);
    else sumar('luego', 'Sin anuncios de workshop activos', 'Cuando Meta traiga un anuncio que lleve a la landing de la clase, aparece acá.');

    const c = datos.campana;
    if (!c.activa) sumar('falta', 'La campaña a antiguos está apagada', 'Se prende en Broadcast de WhatsApp › Campaña.');
    else if (!c.de_este) sumar('luego', 'Invitaciones a antiguos', 'Arrancan el lunes de la semana del taller.');
    else if (c.falta) sumar('falta', 'Invitaciones a antiguos frenadas', c.falta);
    else {
        const total = c.invitados + c.faltan;
        const hoy = c.hoy?.salio != null ? `Hoy salieron ${c.hoy.salio}.` : c.proxima ? `Próxima tanda: ${diaCorto(c.proxima.dia)}, ${c.proxima.n}.` : '';
        sumar('ok', 'Invitaciones a antiguos · funcionando', `${hoy} ${c.sumaron} pidieron acceso. Salen solas cada mañana.`.trim(),
            { hechos: c.invitados, total, rotulo: `${c.invitados} de ${total}` });
    }

    if (mensajes.datos) {
        const lista = mensajes.datos.mensajes;
        const enviados = lista.filter((x) => x.enviado_at).length;
        if (lista.length && enviados === lista.length) sumar('ok', `Mensajes al grupo · ${enviados} enviados`, 'Ya salieron todos.');
        else if (lista.length) sumar('curso', `Mensajes al grupo · ${enviados} de ${lista.length}`, 'Los mandás vos; en «Hoy te toca» están los de hoy.', { hechos: enviados, total: lista.length });
    }

    if (t.whatsapp_url && t.whatsapp_url_antiguos) sumar('ok', 'Grupos de WhatsApp pegados', 'El de nuevos (landings) y el de antiguos (invitación).');
    else sumar('falta', 'Falta pegar un grupo', `Falta el de ${t.whatsapp_url ? 'antiguos' : 'nuevos'}: está en «Hoy te toca».`);
    const n = datos.grupos_faltan.length;
    if (n) sumar('falta', `${n === 1 ? 'Falta 1 grupo' : `Faltan ${n} grupos`} de conjuntos de anuncios`, 'Las landings de esos anuncios mandan al grupo nuevo. Está en «Hoy te toca».');

    if (t.meet_url) sumar('ok', 'Meet listo', t.meet_url.replace(/^https?:\/\//, ''));
    else sumar('falta', 'Falta el link del Meet', 'Se carga con el lápiz de arriba.');

    const r = datos.recordatorios;
    const listos = r.programados + r.salieron;
    if (r.total && listos < r.total) sumar('falta', `${r.total - listos} recordatorios sin programar`, 'Se revisan en Broadcast de WhatsApp › Recordatorios de un taller.');
    else if (r.total) sumar('ok', `${r.total} recordatorios programados`, r.salieron ? `Mensajes privados a cada anotado. Ya salieron ${r.salieron}.` : 'Mensajes privados a cada anotado. Salen solos.');

    const vivo = t.vivo_horas || {};
    if (vivo.pitch_final_leads) sumar('ok', 'Vivo anotado', `${t.show_up || 0} en vivo · ${t.pitch_final_leads} al terminar el pitch.`);
    else sumar('luego', `El ${diaCorto(t.date)}, durante el vivo`, 'Cargás cuántos había en el grupo, en vivo y en el pitch.');

    return salida.sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);
}

function Icono({ fila }) {
    if (fila.estado === 'ok') return <span className="ws-es-ic"><Check /></span>;
    if (fila.estado === 'falta') return <span className="ws-es-ic">!</span>;
    return <span className="ws-es-ic" style={fila.progreso ? { '--p': Math.round((fila.progreso.hechos / (fila.progreso.total || 1)) * 100) } : undefined} />;
}

export default function ComoViene({ datos, mensajes }) {
    const t = datos.taller;
    const lista = filas(datos, mensajes);
    return (
        <section className="ws-card">
            <div className="ws-card-cab"><div><p className="ws-lbl">{diaCorto(t.date)}</p><h2>Cómo viene el taller</h2></div></div>
            <div className="ws-estados">
                {lista.map((f) => (
                    <div key={f.titulo} className={`ws-es ws-es--${f.estado}`}>
                        <Icono fila={f} />
                        <span className="ws-tx">
                            <b>{f.titulo}</b><small>{f.texto}</small>
                            {f.progreso && (
                                <>
                                    <span className="ws-barra" aria-hidden="true"><i style={{ width: `${Math.round((f.progreso.hechos / (f.progreso.total || 1)) * 100)}%` }} /></span>
                                    {f.progreso.rotulo && <small className="ws-num">{f.progreso.rotulo}</small>}
                                </>
                            )}
                        </span>
                    </div>
                ))}
            </div>
            <div className="ws-nums">
                <div><small>En el grupo</small><b>{t.whatsapp_leads || 0}</b></div>
                <div><small>Pidieron acceso</small><b>{datos.campana.sumaron ?? 0}</b></div>
                <div><small>Agendaron</small><b>{t.agendas_exitosas || 0}</b></div>
                <div><small>Gasto Meta</small><b>{usd(t.inversion)}</b></div>
            </div>
        </section>
    );
}
