// Los flujos de la clase: la invitación de la campaña, el de los confirmados y los que se armen. Cada uno con su línea de días.
import { useState } from 'react';
import { AlertTriangle, Check, Clock, Copy, Pause, Plus, Star, Trash2 } from 'lucide-react';
import { toast } from '../../../components/standard';
import { Boton, Grupo, Ico, Interruptor } from '../piezas';
import { useWk } from '../contexto';
import { useBc } from './contexto';
import { pausar, prender } from './encender';
import { Estado, Linea, TarjetaNueva } from './partes';
import { dia, estadoDe, faltaPara, miles, revisar, sinProgramar } from './revisar';

const Cifra = ({ n, de }) => <p><b className="big k-24">{typeof n === 'number' ? miles(n) : n}</b><span className="nt k-blq">{de}</span></p>;

/** La invitación que sale sola todos los días hasta cubrir la lista (la campaña del taller). */
function FilaInvitacion() {
    const { campana, clase, irA } = useBc();
    const { acciones } = useWk();
    const [yendo, setYendo] = useState(false);
    const { config: c, taller: t } = campana.datos;
    const abrir = () => irA({ bc: 'invitacion' });
    const guardar = (activa) => campana.guardar({ activa });
    const cambiar = (si) => {
        setYendo(true);
        guardar(si).then(() => acciones.hecho(si ? 'Invitación activa' : 'Invitación apagada', { deshacer: () => guardar(!si), rehacer: () => guardar(si) }))
            .catch(acciones.fallo('No se pudo cambiar')).finally(() => setYendo(false));
    };
    const dias = t.calendario.filter((d) => d.tipo === 'tanda' && (d.salio ?? d.plan));
    const pasos = dias.map((d) => ({ id: d.dia, n: 'Invitación', on: c.activa, ya: d.salio != null, modo: 'hora', dias: Math.round((Date.parse(d.dia) - Date.parse(clase.fecha)) / 864e5), hora: c.hora }));
    return (
        <article className="pn fl">
            <Interruptor etiqueta="Invitación activa" prendido={c.activa} disabled={yendo} onCambio={cambiar} />
            <button type="button" onClick={abrir}>
                <b className="el k-nof">Invitación</b>
                <span className="f k-est"><Estado de={c.activa ? ['Activa', Check, 'ok'] : ['Apagada', Pause, 'wa']} />{(t.falta || t.frenada) && <span className="et wa"><Ico de={AlertTriangle} s />Para revisar</span>}</span>
            </button>
            <Linea f={{ pasos }} clase={clase} />
            <Cifra n={dias.length} de={dias.length === 1 ? 'día' : 'días'} />
            <Cifra n={t.invitados + t.faltan} de="personas" />
            <div className="f k-acc"><Boton onClick={abrir}>Abrir</Boton></div>
        </article>
    );
}

function FilaFlujo({ f, copiar }) {
    const { F, clase, fichas, conInvitacion, irA } = useBc();
    const { acciones } = useWk();
    const [yendo, setYendo] = useState(false);
    const errores = revisar(f, clase, fichas.ficha, { conInvitacion: f.principal && conInvitacion });
    const sueltos = sinProgramar(f, clase).length;
    const van = f.pasos.filter((p) => p.on);
    const abrir = (paso) => irA({ bc: 'flujos', flujo: f.id, paso });
    const cambiar = async (si) => {
        const falta = si && faltaPara(f, errores);
        if (falta) { abrir('programar'); toast(falta, 'error'); return; }
        // El que sale al programar no se prende desde acá: se ve primero a quién le llega.
        if (si && van.some((p) => p.modo === 'ahora' && !p.ya)) { abrir('programar'); return; }
        setYendo(true);
        await (si ? prender : pausar)(F, acciones, f.id);
        setYendo(false);
    };
    const quitar = () => F.quitar(f.id).then(() => acciones.hecho('Flujo quitado', { deshacer: () => F.volver(f.id), rehacer: () => F.quitar(f.id) })).catch(acciones.fallo('No se pudo quitar'));
    return (
        <article className="pn fl">
            <Interruptor etiqueta={`${f.n} activo`} prendido={f.on} disabled={yendo || (f.hecho && !f.on)} onCambio={cambiar} />
            <button type="button" onClick={() => abrir()}>
                <b className="el k-nof">{f.n}</b>
                <span className="f k-est"><Estado de={estadoDe(f)} />
                    {sueltos > 0 && <span className="et wa"><Ico de={Clock} s />{sueltos} sin programar</span>}
                    {errores.length > 0 && !sueltos && <span className="et wa"><Ico de={AlertTriangle} s />{errores.length} para revisar</span>}
                </span>
            </button>
            <Linea f={f} clase={clase} />
            <Cifra n={van.length} de={van.length === 1 ? 'mensaje' : 'mensajes'} />
            <Cifra n={f.gente?.se_puede ?? '·'} de="personas" />
            <div className="f k-acc">
                <Boton onClick={() => abrir()}>Abrir</Boton>
                <Boton tono="g" Icono={Copy} etiqueta="Duplicar" onClick={() => copiar(`${f.n} (copia)`, f.id)} />
                {!f.principal && <Boton tono="g" Icono={Trash2} etiqueta="Quitar" onClick={quitar} />}
            </div>
        </article>
    );
}

/** Las clases que se pueden mirar: la de ahora, la que sigue y la que se abrió desde otro lado. */
function useClasesCerca() {
    const { datos, taller } = useWk();
    const { clase } = useBc();
    const cerca = [[taller.id, dia(taller.date)], ...(datos.siguiente ? [[datos.siguiente.id, dia(datos.siguiente.fecha)]] : [])];
    return cerca.some(([id]) => id === clase.id) ? cerca : [[clase.id, dia(clase.fecha)], ...cerca];
}

export function ElegirClase({ vista }) {
    const { clase, irA } = useBc();
    const { taller } = useWk();
    const clases = useClasesCerca();
    return clases.length > 1 && <Grupo nombre="Clase" ops={clases} valor={clase.id} onCambio={(id) => irA({ bc: vista, taller: id === taller.id ? null : id })} />;
}

export default function Flujos({ barra }) {
    const { F, campana, irA } = useBc();
    const { acciones } = useWk();
    const [creando, setCreando] = useState(false);
    const crear = (n, copia) => {
        if (creando) return;
        setCreando(true);
        F.nuevo(n, copia).then((f) => {
            acciones.hecho(copia ? 'Copia lista. Falta elegir a quién le llega' : '', { deshacer: () => F.quitar(f.id), rehacer: () => F.volver(f.id) });
            irA({ bc: 'flujos', flujo: f.id });
        }).catch(acciones.fallo('No se pudo crear')).finally(() => setCreando(false));
    };
    const { hoy } = F;
    return (
        <>
            <div className="bh fw">{barra}<ElegirClase vista="flujos" /><span className="k-sp" />{hoy && <span className="nt">Hoy quedan {miles(Math.max(0, hoy.tope - hoy.usados))} de {miles(hoy.tope)} envíos</span>}<Boton tono="p" Icono={Plus} disabled={creando} onClick={() => crear('Flujo nuevo')}>Nuevo flujo</Boton></div>
            <section className="li sc">
                {campana && <FilaInvitacion />}
                {F.flujos.map((f) => <FilaFlujo key={f.id} f={f} copiar={crear} />)}
                <div className="k-2c k-nuevos">
                    <TarjetaNueva className="nuh" Icono={Plus} texto="Flujo desde cero" disabled={creando} onClick={() => crear('Flujo nuevo')} />
                    <TarjetaNueva className="nuh" Icono={Star} texto="Copiar el estándar" disabled={creando} onClick={() => crear('Estándar (copia)', 'estandar')} />
                </div>
            </section>
        </>
    );
}
