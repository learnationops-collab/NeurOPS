// «Hoy te toca»: lo que Dari hace hoy con la hora, primero. Pegar los grupos que faltan, mandar los mensajes del grupo
// (copiar y abrir; se tilda a mano o lo marca la extensión), el grupo del taller siguiente y, el día del taller, el vivo. Lo que sale solo no se muestra (ADR-W595).
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, Input, toast } from '../../../components/standard';
import PestanaVivo from './PestanaVivo';
import { bajarExtension, extensionConectada } from './Lateral';
import { copiarYAbrir, hoyTaller, sumarDias, textoFinal } from './useMensajes';
import { diaCorto, horaEn, mensajeDe, NOMBRE_ZONA, ZONA_TALLER } from './useWorkshopDari';

function Pegar({ placeholder, onGuardar }) {
    const [url, setUrl] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const guardar = () => {
        setOcupado(true);
        onGuardar(url.trim())
            .then(() => { setUrl(''); toast('Guardado', 'success'); })
            .catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error'))
            .finally(() => setOcupado(false));
    };
    return (
        <span className="ws-pegar">
            <Input placeholder={placeholder} value={url} onChange={(e) => setUrl(e.target.value)} />
            <Button disabled={!url.trim() || ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar'}</Button>
        </span>
    );
}

function Tarea({ hora, rotulo, titulo, hecha, ya, onTildar, accion, children }) {
    return (
        <div className={`ws-tarea${hecha ? ' hecha' : ''}${ya ? ' ya' : ''}`}>
            {onTildar
                ? <button type="button" className="ws-chk" aria-label={hecha ? 'Desmarcar' : 'Marcar como hecha'} aria-pressed={hecha} onClick={onTildar}><Check /></button>
                : <span className="ws-chk ws-chk--quieto" aria-hidden="true">{hecha && <Check />}</span>}
            <span className="ws-hora">{hora}<small>{rotulo}</small></span>
            <span className="ws-tx"><b>{titulo}</b>{children}</span>
            {accion}
        </div>
    );
}

function Anillo({ hechas, total }) {
    const p = total ? Math.round((hechas / total) * 100) : 100;
    return <span className="ws-anillo" style={{ '--p': p }} role="img" aria-label={`${hechas} de ${total} hechas`}><b>{hechas}/{total}</b></span>;
}

export default function Hoy({ estado, mensajes }) {
    const { datos } = estado;
    const t = datos.taller;
    const hoy = hoyTaller();
    const tareas = [];
    const esElDia = t.date === hoy;
    const sig = datos.siguiente;

    if (!extensionConectada(datos.extension)) {
        tareas.push(<Tarea key="ext" hora="—" rotulo="una vez" titulo="Instalá la extensión «Work»"
            accion={<Button variant="primary" onClick={bajarExtension}>Bajar</Button>}>
            <p>Descomprimila, abrí chrome://extensions, prendé «Modo de desarrollador» y tocá «Cargar descomprimida». Después abrí Work una vez.</p>
        </Tarea>);
    }
    if (!t.whatsapp_url) {
        tareas.push(<Tarea key="nuevos" hora="—" rotulo="hoy" titulo="Pegar el link del grupo nuevo">
            <p>Es el que reciben las landings.</p>
            <Pegar placeholder="https://chat.whatsapp.com/…" onGuardar={(url) => estado.guardarTaller(t.id, { whatsapp_url: url })} />
        </Tarea>);
    }
    if (!t.whatsapp_url_antiguos) {
        tareas.push(<Tarea key="antiguos" hora="—" rotulo="hoy" titulo="Pegar el link del grupo de antiguos">
            <p>A ese grupo llegan los que vienen por la invitación.</p>
            <Pegar placeholder="https://chat.whatsapp.com/…" onGuardar={(url) => estado.guardarTaller(t.id, { whatsapp_url_antiguos: url })} />
        </Tarea>);
    }
    // Los grupos por conjunto de anuncios son opcionales y no se le piden (ADR-W595).
    if (esElDia && sig && !sig.whatsapp_url) {
        tareas.push(<Tarea key="siguiente" hora="antes" rotulo="del vivo" titulo={`Grupo nuevo del ${diaCorto(sig.fecha)}`}>
            <p>Media hora después de que arranca el vivo, las landings pasan al taller siguiente.</p>
            <Pegar placeholder="https://chat.whatsapp.com/…" onGuardar={(url) => estado.guardarTaller(sig.id, { whatsapp_url: url })} />
        </Tarea>);
    }

    const pendientes = [];
    const delGrupo = mensajes.datos
        ? mensajes.datos.mensajes.filter((m) => sumarDias(t.date, m.dias) === hoy).sort((a, b) => a.hora.localeCompare(b.hora))
        : [];
    delGrupo.forEach((m) => { if (!m.enviado_at) pendientes.push(m.id); });
    delGrupo.forEach((m) => {
        const variables = mensajes.datos.variables;
        const marcar = () => mensajes.marcar(m.id, !m.enviado_at).catch((e) => toast(mensajeDe(e, 'No se pudo marcar'), 'error'));
        tareas.push(<Tarea key={`m${m.id}`} hora={m.hora} rotulo="grupo" titulo={`Mensaje al grupo · ${m.titulo}`}
            hecha={!!m.enviado_at} ya={m.id === pendientes[0]} onTildar={marcar}
            accion={!m.enviado_at && (
                <Button variant={m.id === pendientes[0] ? 'primary' : 'secondary'} icon={<Copy />} disabled={!m.texto}
                    onClick={() => copiarYAbrir(m, variables)}>Copiar y abrir</Button>
            )}>
            <p>{m.enviado_at ? `Enviado a las ${horaEn(m.enviado_at, ZONA_TALLER)}` : (textoFinal(m, variables) || 'Sin texto todavía')}</p>
        </Tarea>);
    });

    const dari = tareas.length;
    const hechas = delGrupo.filter((m) => m.enviado_at).length;
    // Un día sin mensajes al grupo dice cuál es el próximo.
    const proximo = !delGrupo.length && mensajes.datos
        ? mensajes.datos.mensajes.map((m) => ({ ...m, dia: sumarDias(t.date, m.dias) })).filter((m) => m.dia > hoy)
            .sort((a, b) => `${a.dia}${a.hora}`.localeCompare(`${b.dia}${b.hora}`))[0]
        : null;

    return (
        <section className="ws-card">
            <div className="ws-card-cab">
                <Anillo hechas={hechas} total={dari} />
                <div><p className="ws-lbl">{new Intl.DateTimeFormat('es', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: ZONA_TALLER }).format(new Date())}</p><h2>Hoy te toca <small className="ws-zona">hora de {NOMBRE_ZONA}</small></h2></div>
            </div>
            {tareas}
            {!dari && <p className="ws-vacio">Hoy no tenés nada para hacer a mano.</p>}
            {proximo && <p className="ws-vacio">Hoy no hay mensajes al grupo. El próximo: {diaCorto(proximo.dia)} a las {proximo.hora} de {NOMBRE_ZONA}, «{proximo.titulo}».</p>}
            {esElDia && (
                <div className="ws-vivo">
                    <p className="ws-lbl">El vivo</p>
                    <PestanaVivo estado={estado} />
                </div>
            )}
        </section>
    );
}
