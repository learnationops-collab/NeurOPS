import { useState } from 'react';
import { ArrowRight, Check, CheckCheck, MonitorPlay, PenLine, RotateCcw, Send, Upload, Video } from 'lucide-react';
import { Button, Input, toast } from '../../../../../components/standard';
import { estadoDe } from '../datos/modelo';
import { avanceDe } from '../grabacion/tomas';
import { materialSubido, pasarA, yaGrabado } from '../grabacion/pasos';
import { Avance } from '../tabla/seguimiento';
import { aprobarYSubir, estadoVideos, mandarARevisar, pedirCorreccion } from '../edicion/acciones';

function Sigue({ color, Icono, titulo, detalle, disabled, avance, onClick }) {
    return (
        <button type="button" className="prd-sigue" style={{ '--c': color }} disabled={disabled} onClick={onClick}>
            <span className="prd-sigue__icono"><Icono size={17} aria-hidden="true" /></span>
            <span className="prd-sigue__txt"><b>{titulo}</b><small>{detalle}</small></span>
            {avance == null ? <ArrowRight size={17} aria-hidden="true" /> : <Avance n={avance} color="#fff" />}
        </button>
    );
}

function VolverAEditar({ cid }) {
    const [texto, setTexto] = useState(null);
    if (texto == null) return <Button icon={<RotateCcw size={15} aria-hidden="true" />} onClick={() => setTexto('')}>Volver a editar</Button>;
    return (
        <span className="prd-corregir">
            <Input autoFocus placeholder="Qué corregir (lo marcado en cada video ya va)" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <Button variant="primary" onClick={() => { pedirCorreccion(cid, { texto }); setTexto(null); }}>Mandar</Button>
            <Button variant="ghost" onClick={() => setTexto(null)}>Cancelar</Button>
        </span>
    );
}

const ESCRITURA = { idea: ['redaccion', 'La idea está clara', PenLine], redaccion: ['optimizacion', 'Está escrito, falta pulirlo', PenLine], optimizacion: ['grabacion', 'El guion está listo', Video] };

/** El botón grande de la hoja, con lo que va a su lado (`children`), y lo alternativo debajo. */
export default function Paso({ children, ...rest }) {
    const [principal, alternativo] = pasoDe(rest);
    return <><div className="prd-sigue-fila">{principal}{children}</div>{alternativo}</>;
}

/** `[lo que sigue, lo alternativo]` según la etapa del creativo. */
function pasoDe({ c, piezas, onTeleprompter, onCerrar }) {
    if (ESCRITURA[c.estado]) {
        const [sig, detalle, Icono] = ESCRITURA[c.estado];
        const e = estadoDe(sig);
        return [<Sigue key="s" color={e.color} Icono={Icono} titulo={`Pasar a ${e.label}`} detalle={detalle} onClick={() => pasarA(c.id, sig)} />,
            sig !== 'grabacion' && <Button key="d" icon={<Video size={15} aria-hidden="true" />} onClick={() => pasarA(c.id, 'grabacion')}>Directo a Grabación</Button>];
    }
    if (c.estado === 'grabacion') {
        const a = avanceDe(c, piezas);
        const tele = <Button icon={<MonitorPlay size={15} aria-hidden="true" />} onClick={onTeleprompter}>Teleprompter</Button>;
        if (c.grPaso === 'subir') return [<Sigue key="s" color="#2BB3C4" Icono={Upload} titulo="Material subido" detalle="Pasa a Edición" onClick={() => { materialSubido(c.id); onCerrar(); }} />, tele];
        if (a.total > 0 && a.hechas === a.total) return [<Sigue key="s" color="#C2CC57" Icono={Check} titulo="Ya está grabado" detalle="Falta subir el material" onClick={() => yaGrabado(c.id)} />, tele];
        return [<Sigue key="s" color="var(--prd-acento)" Icono={MonitorPlay} titulo="Grabar" detalle={`${a.hechas} de ${a.total} partes`} avance={a.pct} onClick={onTeleprompter} />,
            <Button key="y" icon={<Check size={15} aria-hidden="true" />} onClick={() => yaGrabado(c.id)}>Ya está grabado</Button>];
    }
    if (c.estado === 'edicion') {
        const v = estadoVideos(c, piezas);
        if ((c.edPaso || 'editar') === 'editar') {
            return [<Sigue key="s" color="#E0A93F" Icono={Send} titulo="Presentar" detalle={v.conVideo ? `${v.conVideo} de ${v.total} videos para revisar` : 'Falta cargar los videos'} disabled={!v.conVideo} onClick={() => mandarARevisar(c.id)} />];
        }
        const subir = () => { const n = aprobarYSubir(c.id); if (n || v.ok) { toast(`Listo: ${n} anuncios nuevos en Montaje`); onCerrar(); } };
        return [<Sigue key="s" color="#2FBF8F" Icono={CheckCheck} titulo="Aprobar y subir" detalle={v.ok ? `Arma los anuncios de ${v.ok} ${v.ok === 1 ? 'video aprobado' : 'videos aprobados'}` : 'Aprobá al menos un video'} disabled={!v.ok} onClick={subir} />,
            <VolverAEditar key="v" cid={c.id} />];
    }
    return [];
}
