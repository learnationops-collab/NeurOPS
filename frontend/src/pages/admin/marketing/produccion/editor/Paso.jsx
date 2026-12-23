import { useState } from 'react';
import { ArrowRight, Check, CheckCheck, MonitorPlay, PenLine, RotateCcw, Send, Upload, Video } from 'lucide-react';
import { Button, Input, toast } from '../../../../../components/standard';
import { estadoDe } from '../datos/modelo';
import { avanceDe } from '../grabacion/tomas';
import { materialSubido, pasarA, yaGrabado } from '../grabacion/pasos';
import { aprobarYSubir, estadoVideos, mandarARevisar, pedirCorreccion } from '../edicion/acciones';

function Sigue({ color, Icono, titulo, detalle, disabled, onClick }) {
    return (
        <button type="button" className="prd-sigue" style={{ '--c': color }} disabled={disabled} onClick={onClick}>
            <span className="prd-sigue__icono"><Icono size={17} aria-hidden="true" /></span>
            <span className="prd-sigue__txt"><b>{titulo}</b><small>{detalle}</small></span>
            <ArrowRight size={17} aria-hidden="true" />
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

/** El botón grande de la hoja: lo que sigue según la etapa del creativo, con lo alternativo debajo. */
export default function Paso({ c, piezas, onTeleprompter, onCerrar }) {
    if (ESCRITURA[c.estado]) {
        const [sig, detalle, Icono] = ESCRITURA[c.estado];
        const e = estadoDe(sig);
        return (
            <>
                <Sigue color={e.color} Icono={Icono} titulo={`Pasar a ${e.label}`} detalle={detalle} onClick={() => pasarA(c.id, sig)} />
                {sig !== 'grabacion' && <Button icon={<Video size={15} aria-hidden="true" />} onClick={() => pasarA(c.id, 'grabacion')}>Directo a Grabación</Button>}
            </>
        );
    }
    if (c.estado === 'grabacion') {
        const a = avanceDe(c, piezas);
        const subir = () => { materialSubido(c.id); onCerrar(); };
        if (c.grPaso === 'subir') {
            return (
                <>
                    <Sigue color="#2BB3C4" Icono={Upload} titulo="Material subido" detalle="Pasa a Edición" onClick={subir} />
                    <Button icon={<MonitorPlay size={15} aria-hidden="true" />} onClick={onTeleprompter}>Teleprompter</Button>
                </>
            );
        }
        const listo = a.total > 0 && a.hechas === a.total;
        return listo ? (
            <>
                <Sigue color="#C2CC57" Icono={Check} titulo="Ya está grabado" detalle="Falta subir el material" onClick={() => yaGrabado(c.id)} />
                <Button icon={<MonitorPlay size={15} aria-hidden="true" />} onClick={onTeleprompter}>Teleprompter</Button>
            </>
        ) : (
            <>
                <Sigue color="#C2CC57" Icono={MonitorPlay} titulo={a.hechas ? 'Seguir grabando' : 'Empezar a grabar'} detalle={`Teleprompter · ${a.hechas} de ${a.total} partes`} onClick={onTeleprompter} />
                <Button icon={<Check size={15} aria-hidden="true" />} onClick={() => yaGrabado(c.id)}>Ya está grabado</Button>
            </>
        );
    }
    if (c.estado === 'edicion') {
        const v = estadoVideos(c, piezas);
        if ((c.edPaso || 'editar') === 'editar') {
            return <Sigue color="#E0A93F" Icono={Send} titulo="Presentar" detalle={v.conVideo ? `${v.conVideo} de ${v.total} videos para revisar` : 'Falta cargar los videos'} disabled={!v.conVideo} onClick={() => mandarARevisar(c.id)} />;
        }
        const subir = () => { const n = aprobarYSubir(c.id); if (n || v.ok) { toast(`Listo: ${n} anuncios nuevos en Montaje`); onCerrar(); } };
        return (
            <>
                <Sigue color="#2FBF8F" Icono={CheckCheck} titulo="Aprobar y subir" detalle={v.ok ? `Arma los anuncios de ${v.ok} ${v.ok === 1 ? 'video aprobado' : 'videos aprobados'}` : 'Aprobá al menos un video'} disabled={!v.ok} onClick={subir} />
                <VolverAEditar cid={c.id} />
            </>
        );
    }
    return null;
}
