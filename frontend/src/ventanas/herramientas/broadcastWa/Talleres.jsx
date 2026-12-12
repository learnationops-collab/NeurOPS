// Los dos próximos talleres (ADR-W539): qué tiene listo cada uno y lo único que se hace a mano (el link del grupo).
// La fecha se cambia acá; el tentativo se puede sacar («No hay taller esa semana»).
import { useState } from 'react';
import { Button, Chip, Input, toast } from '../../../components/standard';
import { mensajeDe } from './useBroadcasts';
import { diaCorto, diaLargo, horaAr } from './useCampana';

const OK = 'var(--ln-success, #1f9d6b)';
const FALTA = 'var(--ln-warning, #e0a63a)';
const GRIS = 'var(--ln-text-faint, #8a8ea0)';

function Listo({ ok, children, falta }) {
    return <Chip subtle color={ok ? OK : FALTA}>{ok ? `✓ ${children}` : falta || `Falta: ${children.toLowerCase()}`}</Chip>;
}

function Tarjeta({ t, activa, campana }) {
    const [modo, setModo] = useState(null); // 'grupo' · 'fecha' · 'saltear'
    const [url, setUrl] = useState('');
    const [fecha, setFecha] = useState(t.fecha);
    const [hora, setHora] = useState(horaAr(t.inicio_at) || '13:30');
    const [ocupado, setOcupado] = useState(false);
    const correr = (p, ok) => {
        setOcupado(true);
        return p.then(() => { toast(ok); setModo(null); })
            .catch((e) => toast(e?.message && !e.response ? e.message : mensajeDe(e, 'No se pudo'), 'error'))
            .finally(() => setOcupado(false));
    };
    const r = t.recordatorios;
    const estado = t.tentativo ? ['Tentativo', GRIS] : activa ? ['● Campaña activa', OK] : ['Próximo', 'var(--ln-info, #3b7dd8)'];
    return (
        <div className="bwc-tal">
            <span className="bwc-fila"><Chip subtle color={estado[1]}>{estado[0]}</Chip>
                {t.desde && <small className="bwc-tenue">Campaña desde el {diaCorto(t.desde).toLowerCase()}</small>}</span>
            <b className="bwc-tal-t">{diaLargo(t.fecha)} · {horaAr(t.inicio_at) || 'sin hora'} AR</b>
            <span className="bwc-chips">
                <Listo ok={t.meet}>Meet</Listo>
                <Listo ok={r.pasos > 0 && r.programados > 0} falta={r.pasos ? 'Recordatorios en borrador' : 'Sin recordatorios'}>Recordatorios</Listo>
                <Listo ok={t.mensajes_grupo > 0}>Mensajes del grupo</Listo>
                <Listo ok={Boolean(t.grupo)} falta="Falta el grupo">Grupo</Listo>
            </span>
            {modo === 'grupo' && (
                <form className="bwc-fila" onSubmit={(e) => { e.preventDefault(); correr(campana.pegarGrupo(t.id, url), 'Listo: la invitación lleva a ese grupo'); }}>
                    <Input placeholder="https://chat.whatsapp.com/…" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: 1 }} />
                    <Button variant="primary" type="submit" disabled={ocupado || !url.trim()}>Guardar</Button>
                    <Button variant="ghost" onClick={() => setModo(null)}>Cancelar</Button>
                </form>
            )}
            {modo === 'fecha' && (
                <form className="bwc-fila" onSubmit={(e) => { e.preventDefault(); correr(campana.cambiarFecha(t.id, fecha, hora), 'Fecha cambiada'); }}>
                    <Input variant="date" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
                    <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora de Argentina" />
                    <Button variant="primary" type="submit" disabled={ocupado}>Guardar</Button>
                    <Button variant="ghost" onClick={() => setModo(null)}>Cancelar</Button>
                </form>
            )}
            {modo === 'saltear' && (
                <span className="bwc-fila">
                    <small className="bwc-tenue">Se saca el {diaLargo(t.fecha).toLowerCase()} y no se vuelve a crear.</small>
                    <Button variant="dangerSolid" disabled={ocupado} onClick={() => correr(campana.saltear(t.id), 'Sacado: no hay taller esa semana')}>Sacarlo</Button>
                    <Button variant="ghost" onClick={() => setModo(null)}>Cancelar</Button>
                </span>
            )}
            {!modo && (
                <span className="bwc-fila">
                    {!t.grupo && <Button onClick={() => setModo('grupo')}>Pegar link del grupo</Button>}
                    {t.grupo && <Button variant="ghost" onClick={() => { setUrl(t.grupo); setModo('grupo'); }}>Cambiar el grupo</Button>}
                    <Button variant="ghost" onClick={() => setModo('fecha')}>Cambiar fecha</Button>
                    {t.tentativo && <Button variant="ghost" onClick={() => setModo('saltear')}>No hay taller esa semana</Button>}
                </span>
            )}
        </div>
    );
}

export default function Talleres({ campana }) {
    const { datos } = campana;
    if (!datos) return <div className="bwc-tals"><div className="bwc-tal bwc-hueso" /><div className="bwc-tal bwc-hueso" /></div>;
    if (!datos.proximos.length) return <p className="bwz-hint">No hay talleres por delante. Se crean solos a partir del último cargado en Marketing › Workshop.</p>;
    return (
        <div className="bwc-tals">
            {datos.proximos.map((t, i) => <Tarjeta key={t.id} t={t} campana={campana} activa={i === 0 && datos.config.activa} />)}
        </div>
    );
}
