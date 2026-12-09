// Taller: lo que Dari carga a mano (hora, Meet y los dos grupos) y lo que se ve solo (adónde mandan las landings y las
// agendas en tiempo real). El taller siguiente lo crea el servidor; acá solo se le cargan los grupos.
import { useState } from 'react';
import { Bars, Button, Chip, Input, toast } from '../../../components/standard';
import { diaCorto, horaEn, inicioLocal, mensajeDe, ZONAS } from './useWorkshopDari';

const VERDE = 'var(--ln-success, #1f9d6b)';
const AMBAR = 'var(--ln-warning, #c98a14)';

function Datos({ taller, guardar }) {
    const inicial = {
        inicio: inicioLocal(taller.inicio_at), meet: taller.meet_url || '',
        nuevos: taller.whatsapp_url || '', antiguos: taller.whatsapp_url_antiguos || '',
    };
    const [f, setF] = useState(inicial);
    const [guardando, setGuardando] = useState(false);
    const cambio = Object.keys(f).some((k) => f[k] !== inicial[k]);
    const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
    const enviar = () => {
        setGuardando(true);
        guardar({ inicio_at: f.inicio || null, meet_url: f.meet, whatsapp_url: f.nuevos, whatsapp_url_antiguos: f.antiguos })
            .then(() => toast('Taller guardado', 'success'))
            .catch((e) => toast(mensajeDe(e, 'No se pudo guardar el taller'), 'error'))
            .finally(() => setGuardando(false));
    };
    return (
        <div className="wd-caja">
            <span className="wd-rotulo">Datos del taller</span>
            <label className="wd-campo"><span>Fecha y hora (ARG)</span><Input type="datetime-local" {...campo('inicio')} /></label>
            {taller.inicio_at && (
                <div className="wd-campo"><span>En cada país</span>
                    <span className="wd-fila">{ZONAS.slice(1).map((z) => <Chip key={z.zona} subtle>{horaEn(taller.inicio_at, z.zona)} {z.rotulo}</Chip>)}</span>
                </div>
            )}
            <label className="wd-campo"><span>Google Meet</span><Input placeholder="https://meet.google.com/…" {...campo('meet')} /></label>
            <span className="wd-rotulo wd-rotulo--sep">Grupos de WhatsApp</span>
            <label className="wd-campo"><span>Leads nuevos</span><Input placeholder="https://chat.whatsapp.com/…" {...campo('nuevos')} /></label>
            <small className="wd-s wd-ayuda">Solo entra quien viene de las landings de Meta: con eso se mide el costo por lead real.</small>
            <label className="wd-campo"><span>Antiguos</span><Input placeholder="https://chat.whatsapp.com/…" {...campo('antiguos')} /></label>
            <small className="wd-s wd-ayuda">Los de talleres anteriores, que llegan por el broadcast. Es el link que lleva el broadcast.</small>
            <div className="wd-fila wd-fila--fin">
                {cambio && <Button variant="ghost" onClick={() => setF(inicial)}>Deshacer</Button>}
                <Button variant="primary" disabled={!cambio || guardando} onClick={enviar}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
            </div>
        </div>
    );
}

function Landings({ landings, tallerId }) {
    const { estado, taller, heredado_de: heredado, conjuntos } = landings;
    if (estado === 'sin_taller') return <div className="wd-caja"><span className="wd-rotulo">Landings de Meta</span><span className="wd-s">No hay talleres próximos con hora.</span></div>;
    const otro = taller.id !== tallerId;
    return (
        <div className="wd-caja">
            <span className="wd-rotulo">Landings de Meta → grupo nuevo</span>
            {estado === 'ok' && <p className="wd-aviso wd-aviso--ok">Mandan al grupo nuevo del {diaCorto(taller.fecha)}.</p>}
            {estado === 'heredado' && (
                <p className="wd-aviso wd-aviso--mal">El taller del {diaCorto(taller.fecha)} no tiene grupo nuevo: las landings mandan al del {diaCorto(heredado)}. Cargá el link {otro ? 'en ese taller' : 'acá al lado'}.</p>
            )}
            {estado === 'sin_grupo' && <p className="wd-aviso wd-aviso--mal">Ningún taller tiene grupo cargado: las landings no tienen adónde mandar.</p>}
            {landings.mismo_link && <p className="wd-aviso wd-aviso--mal">El grupo de antiguos tiene el mismo link que el nuevo: los antiguos cambian el costo por lead real.</p>}
            {otro && estado === 'ok' && <span className="wd-s">Hoy las landings ya apuntan al taller del {diaCorto(taller.fecha)}.</span>}
            {conjuntos.map((c) => (
                <div key={c.id} className="wd-lnd">
                    <span className="wd-lnd-t"><b>{c.landing ? c.landing.replace(/^https?:\/\//, '') : 'Sin landing'}</b><small className="wd-s">{c.nombre}</small></span>
                    <Chip subtle color={c.grupo ? AMBAR : VERDE}>{c.grupo ? `Grupo «${c.grupo}»` : 'Grupo nuevo'}</Chip>
                </div>
            ))}
            {!conjuntos.length && <span className="wd-s">No hay conjuntos de Workshop activos en Meta.</span>}
            <small className="wd-s">Las landings leen el grupo desde Work: al cargar el link, todas pasan solas al grupo nuevo.</small>
        </div>
    );
}

function Agendas({ agendas }) {
    const items = [
        { key: 'aplicaron', label: 'Aplicaron al formulario', value: agendas.aplicaron, color: 'var(--ln-info, #3b7dd8)' },
        { key: 'agendaron', label: 'Agendaron', value: agendas.agendaron, color: VERDE },
        { key: 'camino', label: 'Quedaron en el camino', value: agendas.camino, color: AMBAR },
    ];
    return (
        <div className="wd-caja">
            <span className="wd-rotulo">Agendas en tiempo real</span>
            <span className="wd-grande">{agendas.agendaron}</span>
            <span className="wd-s">agendas de este taller (en vivo y grabación) · se cargan solas</span>
            <Bars variant="rows" items={items} />
        </div>
    );
}

export default function PestanaTaller({ estado }) {
    const { datos } = estado;
    return (
        <div className="wd-dos">
            <Datos key={`${datos.taller.id}:${datos.taller.inicio_at}`} taller={datos.taller} guardar={estado.guardar} />
            <div className="wd-col">
                <Landings landings={datos.landings} tallerId={datos.taller.id} />
                <Agendas agendas={datos.agendas} />
            </div>
        </div>
    );
}
