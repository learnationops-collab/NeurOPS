// Mensajes: lo que hay que mandar cada día de la semana del taller. Al grupo (WhatsApp no deja mandar a grupos desde la
// API: se copia el texto, se abre el grupo y se marca enviado) y el broadcast a leads de talleres anteriores, que sale
// solo desde su herramienta con el tope diario.
import { useState } from 'react';
import { Check, Copy, Megaphone, Pencil } from 'lucide-react';
import { Button, Chip, EmptyState, toast } from '../../../components/standard';
import { abrirVentana } from '../../ventanasStore';
import EditarMensajes from './EditarMensajes';
import { diaDe, hoyArg, sumarDias, textoFinal, useMensajes } from './useMensajes';
import { diaCorto, horaEn, mensajeDe, ZONA_TALLER } from './useWorkshopDari';

const COLOR_GRUPO = { nuevos: 'var(--ln-success, #1f9d6b)', antiguos: 'var(--ln-info, #3b7dd8)', ambos: 'var(--ln-text-muted, #8a8ea0)' };
const NOMBRE_GRUPO = { nuevos: 'Nuevos', antiguos: 'Antiguos', ambos: 'Ambos' };
const ESTADO_PASO = {
    borrador: ['Sin programar', 'var(--ln-warning, #c98a14)'], programado: ['Programado', 'var(--ln-info, #3b7dd8)'],
    lanzado: ['Enviado', 'var(--ln-success, #1f9d6b)'], vencido: ['Venció', 'var(--ln-error, #c8433a)'],
};

function copiarYAbrir(m, variables) {
    const texto = textoFinal(m, variables);
    const link = m.grupo === 'antiguos' ? variables.antiguos : variables.nuevos;
    navigator.clipboard?.writeText(texto)
        .then(() => toast(link ? 'Copiado: pegalo en el grupo' : 'Copiado (el taller no tiene el link del grupo)', 'success'))
        .catch(() => toast('No se pudo copiar', 'error'));
    if (link) window.open(link, '_blank', 'noopener');
}

function Dias({ fecha, dias, elegido, onElegir }) {
    const hoy = hoyArg();
    return (
        <div className="wd-dias" role="tablist" aria-label="Día">
            {dias.map((d) => (
                <button key={d.dia} type="button" role="tab" aria-selected={d.dia === elegido}
                    className={`wd-dia${d.dia === elegido ? ' wd-dia--on' : ''}${d.dia === fecha ? ' wd-dia--taller' : ''}`}
                    onClick={() => onElegir(d.dia)}>
                    {diaCorto(d.dia).split(' ')[0].replace(',', '')}<b>{Number(d.dia.slice(8))}</b>
                    <small>{d.dia === fecha ? 'taller' : d.dia === hoy ? 'hoy' : d.n ? `${d.n} envíos` : '—'}</small>
                </button>
            ))}
        </div>
    );
}

function AlGrupo({ mensajes, variables, marcar }) {
    if (!mensajes.length) return <span className="wd-s">Nada para el grupo este día.</span>;
    return mensajes.map((m) => (
        <div key={m.id} className={`wd-item${m.enviado_at ? ' wd-item--hecho' : ''}`}>
            <span className="wd-item-h">{m.hora}<small style={{ color: COLOR_GRUPO[m.grupo] }}>{NOMBRE_GRUPO[m.grupo]}</small></span>
            <span className="wd-item-t">
                <b>{m.titulo}</b>
                <small className="wd-s">{m.enviado_at ? `Enviado ${horaEn(m.enviado_at, ZONA_TALLER)}` : (textoFinal(m, variables) || 'Sin texto todavía: editalo')}</small>
            </span>
            <span className="wd-fila">
                {!m.enviado_at && <Button icon={<Copy />} disabled={!m.texto} onClick={() => copiarYAbrir(m, variables)}>Copiar y abrir</Button>}
                <Button variant={m.enviado_at ? 'ghost' : 'secondary'} icon={m.enviado_at ? null : <Check />}
                    onClick={() => marcar(m.id, !m.enviado_at).catch((e) => toast(mensajeDe(e, 'No se pudo marcar'), 'error'))}>
                    {m.enviado_at ? 'Deshacer' : 'Enviado'}
                </Button>
            </span>
        </div>
    ));
}

function Broadcast({ broadcast, pasos, tallerId }) {
    const { usados, tope } = broadcast.hoy;
    return (
        <div className="wd-caja">
            <span className="wd-rotulo">Broadcast a talleres anteriores · hoy {usados} de {tope}</span>
            <span className="wd-s">Audiencia «{broadcast.etiqueta}»: los lleva al grupo de antiguos. Sale solo cuando el paso está programado.</span>
            {pasos.map((p) => {
                const [texto, color] = ESTADO_PASO[p.estado] || [p.estado, undefined];
                return (
                    <div key={p.id} className="wd-lnd">
                        <span className="wd-lnd-t"><b>{p.momento ? horaEn(p.momento, ZONA_TALLER) : '--:--'} · {p.nombre}</b></span>
                        <Chip subtle color={color}>{texto}</Chip>
                    </div>
                );
            })}
            {!pasos.length && <span className="wd-s">Ningún paso del broadcast sale este día.</span>}
            <div><Button icon={<Megaphone />} onClick={() => abrirVentana('broadcast-taller', { tallerId })}>Abrir el broadcast</Button></div>
        </div>
    );
}

export default function PestanaMensajes({ taller }) {
    const m = useMensajes(taller.id);
    const [editando, setEditando] = useState(false);
    const [elegido, setElegido] = useState(null);
    if (m.error && !m.datos) return <EmptyState title={m.error} />;
    if (!m.datos) return <EmptyState title="Cargando los mensajes…" />;
    const { mensajes, variables, broadcast, fecha } = m.datos;
    if (editando) return <EditarMensajes mensajes={mensajes} guardar={m.guardar} estandar={m.estandar} onListo={() => setEditando(false)} />;

    const delGrupo = mensajes.map((x) => ({ ...x, dia: sumarDias(fecha, x.dias) }));
    const delBroadcast = broadcast.pasos.map((p) => ({ ...p, dia: diaDe(p.momento) }));
    const dias = Array.from({ length: 8 }, (_, i) => sumarDias(fecha, i - 6)).map((dia) => ({
        dia, n: delGrupo.filter((x) => x.dia === dia).length + delBroadcast.filter((p) => p.dia === dia).length,
    }));
    const hoy = hoyArg();
    const dia = elegido || (dias.some((d) => d.dia === hoy) ? hoy : (dias.find((d) => d.n) || dias[6]).dia);
    return (
        <div className="wd-col">
            <div className="wd-fila wd-fila--entre">
                <Dias fecha={fecha} dias={dias} elegido={dia} onElegir={setElegido} />
                <Button variant="ghost" icon={<Pencil />} onClick={() => setEditando(true)}>Editar mensajes</Button>
            </div>
            <div className="wd-dos">
                <div className="wd-col">
                    <span className="wd-rotulo">Al grupo del taller · {diaCorto(dia)}</span>
                    <AlGrupo mensajes={delGrupo.filter((x) => x.dia === dia).sort((a, b) => a.hora.localeCompare(b.hora))}
                        variables={variables} marcar={m.marcar} />
                </div>
                <Broadcast broadcast={broadcast} tallerId={taller.id}
                    pasos={delBroadcast.filter((p) => p.dia === dia).sort((a, b) => (a.momento || '').localeCompare(b.momento || ''))} />
            </div>
        </div>
    );
}
