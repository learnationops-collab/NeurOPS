// «Hoy te toca»: lo que Dari hace hoy con la hora, primero. Pegar los grupos que faltan, mandar los mensajes del grupo
// (copiar y abrir; queda tildado en Work) y, el día del taller, los conteos del vivo. Lo que sale solo va al pie.
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, Input, toast } from '../../../components/standard';
import PestanaVivo from './PestanaVivo';
import { copiarYAbrir, diaDe, hoyArg, sumarDias, textoFinal } from './useMensajes';
import { horaEn, mensajeDe, ZONA_TALLER } from './useWorkshopDari';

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
    const hoy = hoyArg();
    const tareas = [];

    if (!t.whatsapp_url) {
        tareas.push(<Tarea key="nuevos" hora="—" rotulo="hoy" titulo="Pegar el link del grupo nuevo">
            <p>Es el que reciben las landings.</p>
            <Pegar placeholder="https://chat.whatsapp.com/…" onGuardar={(url) => estado.guardarTaller(t.id, { whatsapp_url: url })} />
        </Tarea>);
    }
    if (!t.whatsapp_url_antiguos) {
        tareas.push(<Tarea key="antiguos" hora="—" rotulo="hoy" titulo="Pegar el link del grupo de antiguos">
            <p>Lo lleva la invitación de la campaña: sin él no sale.</p>
            <Pegar placeholder="https://chat.whatsapp.com/…" onGuardar={(url) => estado.guardarTaller(t.id, { whatsapp_url_antiguos: url })} />
        </Tarea>);
    }
    if (datos.grupos_faltan.length) {
        const n = datos.grupos_faltan.length;
        tareas.push(<Tarea key="conjuntos" hora="—" rotulo="hoy" titulo={n === 1 ? 'Crear el grupo de un conjunto de anuncios' : `Crear ${n} grupos de conjuntos de anuncios`}>
            <p>Mientras no tengan grupo, sus landings mandan al grupo nuevo.</p>
            {datos.grupos_faltan.map((c) => (
                <Pegar key={c.id} placeholder={`${c.nombre} · chat.whatsapp.com/…`} onGuardar={(url) => estado.sumarGrupo(c.id, url)} />
            ))}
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
                    onClick={() => { copiarYAbrir(m, variables); marcar(); }}>Copiar y abrir</Button>
            )}>
            <p>{m.enviado_at ? `Enviado a las ${horaEn(m.enviado_at, ZONA_TALLER)}` : (textoFinal(m, variables) || 'Sin texto todavía')}</p>
        </Tarea>);
    });

    const dari = tareas.length;
    const hechas = delGrupo.filter((m) => m.enviado_at).length;
    const tanda = datos.campana.de_este ? datos.campana.hoy : null;
    const privados = (mensajes.datos?.broadcast.pasos || []).filter((p) => diaDe(p.momento) === hoy).length;
    const esElDia = t.date === hoy;

    return (
        <section className="ws-card">
            <div className="ws-card-cab">
                <Anillo hechas={hechas} total={dari} />
                <div><p className="ws-lbl">{new Intl.DateTimeFormat('es', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: ZONA_TALLER }).format(new Date())}</p><h2>Hoy te toca</h2></div>
            </div>
            {tareas}
            {!dari && <p className="ws-vacio">Hoy no tenés nada a mano: lo de hoy sale solo.</p>}
            {tanda && tanda.tipo === 'tanda' && (
                <Tarea hora="9:00" rotulo="solo" titulo={tanda.salio != null ? `Campaña · ${tanda.salio} invitaciones` : `Campaña · ${tanda.plan || 0} invitaciones`}
                    hecha={tanda.salio != null}>
                    <p>{tanda.salio != null ? `Ya salió · ${datos.campana.sumaron} pidieron acceso en la semana` : 'Sale sola a las 9:00'}</p>
                </Tarea>
            )}
            {privados > 0 && <p className="ws-solo">También salen solos <b>{privados} recordatorios privados</b> hoy.</p>}
            {esElDia && (
                <div className="ws-vivo">
                    <p className="ws-lbl">El vivo</p>
                    <PestanaVivo estado={estado} />
                </div>
            )}
        </section>
    );
}
