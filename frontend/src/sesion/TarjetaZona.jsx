// Configuración › Zona horaria (ADR-W559, Academy ADR-392): la zona en la que ves las horas, con la hora de ahora, y
// cambiarla. Se guarda en Work y en la Academia (el Ágora pone las horas con ella) y queda fija: el navegador ya no la
// cambia. Si este equipo marca otra zona, se ofrece usar esa.

import { useEffect, useState } from 'react';
import api from '../services/api';
import { browserTimezone } from '../utils/datetime';
import { loadSession, saveSession } from '../utils/sessionStore';
import { Bandera, Icono } from '../pages/agendas_v2/ui/base';
import { Mensajes, Tarjeta } from '../pages/agendas_v2/secciones/conf/cuenta';
import { Button, Select } from '../components/standard';

const ciudad = (tz) => (tz || '').split('/').pop().replace(/_/g, ' ');

/** «GMT-3» de una zona, ahora (cambia con el horario de verano). */
function gmt(tz) {
    try {
        const p = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date());
        return (p.find((x) => x.type === 'timeZoneName')?.value || '').replace(/^GMT$/, 'GMT+0');
    } catch {
        return '';
    }
}

function horaEn(tz) {
    try {
        return new Date().toLocaleTimeString('es', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
    } catch {
        return '';
    }
}

/** La hora de esa zona, al minuto (se vuelve a dibujar cada 15 s). */
function useHora(tz) {
    const [, setPulso] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setPulso((n) => n + 1), 15000);
        return () => clearInterval(t);
    }, []);
    return tz ? horaEn(tz) : '';
}

export default function TarjetaZona() {
    const [st, setSt] = useState(null); // { zona, fija, zonas: [{tz, c, n}] }
    const [ocupado, setOcupado] = useState(false);
    const [msg, setMsg] = useState({});
    const equipo = browserTimezone();
    const hora = useHora(st?.zona);

    useEffect(() => {
        api.get('/auth/me/zona').then((r) => setSt(r.data)).catch(() => setMsg({ error: 'No se pudo leer tu zona horaria.' }));
    }, []);

    const elegir = async (tz) => {
        if (!tz || tz === st?.zona) return;
        setOcupado(true); setMsg({});
        try {
            const r = await api.put('/auth/me/zona', { zona: tz });
            setSt(r.data);
            // El reloj del Portal lee la zona de la sesión guardada (ADR-W681).
            const sesion = loadSession();
            if (sesion) saveSession({ ...sesion, timezone: r.data.zona, timezone_fija: true });
            const nombre = r.data.zonas.find((z) => z.tz === tz)?.n || ciudad(tz);
            setMsg(r.data.academia
                ? { aviso: `Listo: ves las horas en ${nombre}.` }
                : { error: 'Quedó en Work, pero el chat no respondió. Probá de nuevo en un rato.' });
        } catch (e) {
            setMsg({ error: e?.response?.data?.message || 'No se pudo guardar. Probá de nuevo.' });
        } finally { setOcupado(false); }
    };

    const actual = st && (st.zonas.find((z) => z.tz === st.zona) || { tz: st.zona, c: null, n: ciudad(st.zona) });
    // America/Buenos_Aires y America/Argentina/Buenos_Aires son la misma: se compara por ciudad.
    const otra = st && equipo && ciudad(equipo) !== ciudad(st.zona);
    return (
        <Tarjeta icono="globo" titulo="Zona horaria">
            {!st ? (!msg.error && <p className="t-sm mut">Cargando…</p>) : (
                <>
                    <div className="cu-zona" aria-live="polite">
                        <span className="cu-zona-hora num">{hora}</span>
                        <span className="cu-zona-txt">
                            <b>{actual.c && <Bandera c={actual.c} />}{actual.n}</b>
                            <small className="mut">{gmt(st.zona)}</small>
                        </span>
                    </div>
                    <Select label="Cambiar la zona horaria" value={st.zona} disabled={ocupado} onChange={elegir}
                        options={st.zonas.map((z) => ({ value: z.tz, label: `${z.n} · ${gmt(z.tz)}`, icon: z.c ? <Bandera c={z.c} /> : <Icono n="globo" s={15} /> }))} />
                    {otra && (
                        <div className="cu-fila">
                            <span className="t-sm mut" style={{ flex: '1 1 200px' }}>Este equipo marca {ciudad(equipo)} ({gmt(equipo)})</span>
                            <Button disabled={ocupado} onClick={() => elegir(st.zonas.find((z) => ciudad(z.tz) === ciudad(equipo))?.tz || equipo)}>Usar esta</Button>
                        </div>
                    )}
                </>
            )}
            <Mensajes error={msg.error} aviso={msg.aviso} />
        </Tarjeta>
    );
}
