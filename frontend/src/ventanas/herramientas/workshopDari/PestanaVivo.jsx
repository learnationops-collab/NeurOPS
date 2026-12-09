// En vivo: los conteos que solo se ven durante la clase. Cada uno se guarda con la hora en que se anotó; los leads de
// Meta llegan solos. Más adelante, una extensión del navegador los lee del Meet y del grupo (Estrategia 07/12).
import { useEffect, useRef, useState } from 'react';
import { Input, Stepper, toast } from '../../../components/standard';
import { horaEn, mensajeDe, ZONA_TALLER } from './useWorkshopDari';

const CONTEOS = [
    { campo: 'whatsapp_leads', rotulo: 'En el grupo nuevo', paso: 'Grupo', ayuda: 'Los miembros del grupo de leads nuevos' },
    { campo: 'show_up', rotulo: 'En vivo (show up)', paso: 'Show up', ayuda: 'Los que están en el Meet' },
    { campo: 'pitch_leads', rotulo: 'Al empezar el pitch', paso: 'Empieza el pitch', ayuda: 'Cuando Mario empieza la venta' },
    { campo: 'pitch_final_leads', rotulo: 'Al terminar el pitch', paso: 'Termina el pitch', ayuda: 'Cuando termina la venta' },
];
const ESPERA = 700;

function Contador({ c, valor, hora, anotar, ahora }) {
    const [local, setLocal] = useState(valor || 0);
    const pendiente = useRef(null);
    useEffect(() => { if (!pendiente.current) setLocal(valor || 0); }, [valor]);
    useEffect(() => () => clearTimeout(pendiente.current), []);
    // Los clics seguidos en + y − se juntan: se guarda el número final, no cada paso.
    const cambiar = (v) => {
        const n = Math.max(0, Number.isFinite(v) ? Math.round(v) : 0);
        setLocal(n);
        clearTimeout(pendiente.current);
        pendiente.current = setTimeout(() => {
            pendiente.current = null;
            anotar(c.campo, n).catch((e) => toast(mensajeDe(e, 'No se pudo anotar'), 'error'));
        }, ESPERA);
    };
    return (
        <div className={`wd-cont${ahora ? ' wd-cont--ahora' : ''}`}>
            <span className="wd-rotulo">{c.rotulo}</span>
            <span className="wd-num">{local}</span>
            <span className="wd-fila wd-fila--centro">
                <Stepper value={local} min={0} max={100000} label={c.rotulo} onChange={cambiar} display="" />
                <Input variant="number" aria-label={`${c.rotulo}, número`} value={local} onChange={(e) => cambiar(Number(e.target.value))} />
            </span>
            <small className="wd-s">{hora ? `Anotado ${horaEn(hora, ZONA_TALLER)}` : c.ayuda}</small>
        </div>
    );
}

export default function PestanaVivo({ estado }) {
    const t = estado.datos.taller;
    const horas = t.vivo_horas || {};
    // El paso que toca: el primero sin anotar.
    const siguiente = CONTEOS.findIndex((c) => !horas[c.campo]);
    return (
        <div className="wd-col">
            <div className="wd-linea">
                {CONTEOS.map((c, i) => (
                    <div key={c.campo} className={horas[c.campo] ? 'ya' : i === siguiente ? 'ahora' : ''}>
                        <b>{horas[c.campo] ? horaEn(horas[c.campo], ZONA_TALLER) : '--:--'} · {c.paso}</b>
                        {horas[c.campo] ? `Anotado: ${t[c.campo]}` : i === siguiente ? 'Anotalo ahora' : '—'}
                    </div>
                ))}
            </div>
            <div className="wd-contadores">
                {CONTEOS.map((c, i) => (
                    <Contador key={c.campo} c={c} valor={t[c.campo]} hora={horas[c.campo]} anotar={estado.anotar} ahora={i === siguiente} />
                ))}
                <div className="wd-cont wd-cont--auto">
                    <span className="wd-rotulo">Leads de Meta</span>
                    <span className="wd-num">{t.leads || 0}</span>
                    <small className="wd-s">{t.leads_de_meta ? 'Automático · clics en «unirme»' : 'Meta todavía no los trajo'}</small>
                </div>
            </div>
            <p className="wd-nota">Mientras el vivo corre, el taller de la semana siguiente ya está creado: cargale sus grupos en la pestaña Taller (elegilo arriba).</p>
        </div>
    );
}
