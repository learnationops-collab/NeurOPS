// Lo que contesta cada botón de una plantilla en todos los envíos, salvo en los mensajes de un flujo que lo cambian.
import { useEffect, useState } from 'react';
import { RefreshCw, Reply } from 'lucide-react';
import api from '../../../../services/api';
import { mensajeDe } from '../../datos/useWorkshopDari';
import { Boton, Hueso, Interruptor, Vacio } from '../../piezas';
import { useWk } from '../../contexto';
import { useBc } from '../contexto';
import Contestar, { RESPUESTA } from '../Contestar';
import Escribir from '../Escribir';
import { Plegable } from '../partes';

const partes = (texto) => texto.split(',').map((x) => x.trim()).filter(Boolean);
const deRegla = (r) => {
    if (!r) return RESPUESTA;
    const lk = r.botones.find((b) => b.url != null);
    return {
        ...RESPUESTA, tx: r.texto, esp: r.demora_segundos, pon: r.etiquetas.join(', '), sac: r.quitar.join(', '), asi: r.asignar_a,
        lk: lk ? { t: lk.titulo, url: lk.url, des: lk.despues || null } : null, bt: r.botones.filter((b) => b.url == null).map((b) => ({ t: b.titulo, va: b.va_a })),
    };
};
const aRegla = (re) => ({
    texto: re.tx, demora_segundos: re.esp, etiquetas: partes(re.pon), quitar: partes(re.sac), asignar_a: re.asi,
    botones: [...(re.lk ? [{ titulo: re.lk.t, url: re.lk.url, despues: re.lk.des }] : []), ...re.bt.map((b) => ({ titulo: b.t, va_a: b.va }))],
});
const iguales = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function DeUnBoton({ boton, regla, destinos, asignables, guardar }) {
    const [re, setRe] = useState(() => deRegla(regla));
    const [yendo, setYendo] = useState(false);
    const antes = deRegla(regla);
    const mandar = (nueva, texto) => { setYendo(true); guardar(boton, aRegla(nueva), aRegla(antes), texto).then((ok) => { if (ok) setRe(nueva); }).finally(() => setYendo(false)); };
    return (
        <Plegable Icono={Reply} titulo={boton} resumen={regla?.texto || (regla ? 'Etiqueta o asigna, sin contestar' : 'Queda para el setter')}>
            <Contestar re={re} onCambio={setRe} destinos={destinos} asignables={asignables} />
            <div className="f">
                {regla && <Boton tono="g" disabled={yendo} onClick={() => mandar(RESPUESTA, 'Respuesta quitada')}>Quitar respuesta</Boton>}
                <span className="k-sp" />
                <Boton tono="p" disabled={yendo || iguales(re, antes)} onClick={() => mandar(re, 'Respuesta guardada')}>Guardar</Boton>
            </div>
        </Plegable>
    );
}

export default function Respuestas({ ficha }) {
    const { F } = useBc();
    const { acciones } = useWk();
    const [datos, setDatos] = useState(null);   // {respuestas, config, asignables}
    const [error, setError] = useState('');
    const base = `/whatsapp/plantillas/${ficha.n}`;
    const pedir = () => api.get(`${base}/respuestas`).then((r) => { setDatos(r.data); setError(''); }).catch((e) => setError(mensajeDe(e, 'No se pudieron cargar las respuestas')));
    useEffect(() => { pedir(); }, [base]);   // eslint-disable-line react-hooks/exhaustive-deps

    const poner = (boton, regla) => api.put(`${base}/respuestas/${encodeURIComponent(boton)}`, regla).then(() => { pedir(); F.recargar(); });
    const guardar = (boton, regla, antes, texto) => poner(boton, regla)
        .then(() => acciones.hecho(texto, { deshacer: () => poner(boton, antes), rehacer: () => poner(boton, regla) })).catch(acciones.fallo('No se guardó la respuesta'));
    const config = (c) => api.put(`${base}/config`, c).then((r) => setDatos((d) => ({ ...d, config: r.data })));
    const guardarConfig = (c, texto) => { const antes = datos.config; return config(c).then(() => acciones.hecho(texto, { deshacer: () => config(antes), rehacer: () => config(c) })).catch(acciones.fallo('No se guardó')); };

    if (!datos) return error ? <Vacio Icono={RefreshCw} titulo={error}><Boton onClick={pedir}>Probar de nuevo</Boton></Vacio> : <Hueso n={3} alto="50px" />;
    const botones = ficha.bt.filter((b) => b.tipo === 'resp').map((b) => b.t);
    return (
        <>
            <p className="nt">Vale en todos los flujos, salvo donde lo cambies</p>
            {botones.map((t) => {
                const regla = datos.respuestas.find((r) => r.boton === t);
                return <DeUnBoton key={`${t}|${JSON.stringify(regla)}`} boton={t} regla={regla} destinos={botones.filter((x) => x !== t)} asignables={datos.asignables} guardar={guardar} />;
            })}
            <OpcionUnica key={datos.config.texto_repetida} config={datos.config} guardar={guardarConfig} />
        </>
    );
}

function OpcionUnica({ config, guardar }) {
    const [texto, setTexto] = useState(config.texto_repetida);
    return (
        <div className="col">
            <div className="f k-fila"><span><b>Vale solo el primer botón</b><small>Si toca otro después, se lo recuerda</small></span>
                <Interruptor etiqueta="Vale solo el primer botón" prendido={config.opcion_unica} onCambio={(si) => guardar({ ...config, opcion_unica: si }, si ? 'Vale solo el primero' : 'Contesta todos los que toque')} /></div>
            {config.opcion_unica && (
                <>
                    <Escribir etiqueta="Lo que contesta al segundo botón" pide="Ya elegiste {opcion}…" valor={texto} onCambio={setTexto} datos={['opcion']} />
                    {texto !== config.texto_repetida && <div><Boton onClick={() => guardar({ ...config, texto_repetida: texto }, 'Guardado')}>Guardar</Boton></div>}
                </>
            )}
        </div>
    );
}
