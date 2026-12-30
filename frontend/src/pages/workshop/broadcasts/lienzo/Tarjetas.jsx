// Las tarjetas del mapa: un mensaje, la respuesta de un botón y las uniones entre dos. Los «+» son las salidas: se tocan para
// elegir qué sigue o se arrastran hasta otro mensaje (`data-p` y `data-n` los lee `useArrastre`).
import { memo } from 'react';
import { AlertTriangle, Check, ChevronDown, Clock, ExternalLink, Pencil, Plus, Reply, Users } from 'lucide-react';
import { Ico } from '../../piezas';
import { NO, SIG } from '../arbol';
import EditarAqui from './EditarAqui';
import { ESTADO_PLANTILLA, TIPOS, contesta, esPlantilla } from '../revisar';

function Salida({ de, ya, dice, onClick, style }) {
    return <button type="button" className={`po${ya ? ' ya' : ''}`} data-p={de} style={style} aria-label={dice} data-tip={dice} onClick={onClick}><Ico de={Plus} s /></button>;
}

export function Inicio({ personas, etiqueta, hay, abrir, sumar }) {
    return (
        <div className="tj ini">
            <button type="button" className="tj-h" onClick={abrir}><span className="ti2"><Ico de={Users} s /></span><span><b>Empieza con</b><small>{personas}</small></span></button>
            <p className="el t2 sm k-aud">{etiqueta}</p>
            <Salida de="ini" ya={hay} dice="Agregar el primer mensaje" style={{ top: 33, right: -14 }} onClick={sumar} />
        </div>
    );
}

/** `m`: lo que da `dibujar`. `elegido`: '' | 'msg' | el id del botón abierto. `toma`: las salidas que ya llevan a algo.
 *  `leido` y `leidoTip`: cómo le fue. `edicion`: lo que necesita `EditarAqui` si se escribe en la tarjeta. */
export const Mensaje = memo(function Mensaje({ m, cuando, enClase, elegido, avisos, suelto, ficha, toma, leido, leidoTip, edicion, hacer }) {
    const { p } = m;
    const pl = esPlantilla(p);
    const [estado, IcoEstado] = ficha ? ESTADO_PLANTILLA[ficha.st] : ['', p.pl ? AlertTriangle : Plus];
    const clases = ['tj', elegido === 'msg' && 'on', !p.on && 'no', pl && 'tp', enClase && 'cl'].filter(Boolean).join(' ');
    const abrir = () => hacer.abrir(p.id);
    const dato = leido && <span className="tj-l" data-tip={leidoTip}>{leido}</span>;
    return (
        <article className={clases} data-n={p.id} style={{ left: m.x, top: m.y, height: m.alto }}>
            <button type="button" className="tj-h" onClick={abrir}>
                <span className="ti2"><Ico de={(TIPOS[p.k] || TIPOS.otro)[1]} s /></span><span><b className="el">{p.n}</b><small>&nbsp;</small></span>
                {avisos ? <span data-tip={avisos}><Ico de={AlertTriangle} s className="wa" titulo={avisos} /></span>
                    : suelto ? <span data-tip="Falta programarlo"><Ico de={Clock} s className="wa" titulo="Falta programarlo" /></span>
                        : p.ya ? <Ico de={Check} s className="ok" titulo="Ya salió" /> : <span />}
            </button>
            {p.ya ? <span className="hd k-ya">{cuando}</span> : <button type="button" className="hd" aria-label={`Cambiar la hora: ${cuando}`} onClick={(e) => hacer.hora(p.id, e)}>{cuando}<Ico de={Pencil} s /></button>}
            {pl && <button type="button" className={`tj-p${p.pl ? '' : ' falta'}`} disabled={p.ya} data-tip={estado || undefined} onClick={() => hacer.cambiar(p.id)}><Ico de={IcoEstado} s /><b className="el">{p.pl || 'Elegir plantilla'}</b><Ico de={ChevronDown} s /></button>}
            {p.img && <img src={`/api/whatsapp/archivos/${p.img}`} alt="" draggable={false} />}
            {edicion ? <EditarAqui p={p} alto={m.globo} {...edicion} />
                : m.globo > 0 && <button type="button" className="tj-t" style={{ height: m.globo }} onClick={() => hacer.escribir(p.id)}><span style={{ WebkitLineClamp: m.renglones }}>{m.texto || 'Escribí el mensaje…'}</span></button>}
            {p.bt.map((b) => (
                <div key={b.id} className={`tj-b${elegido === b.id ? ' on' : ''}${b.t ? '' : ' falta'}`}>
                    <button type="button" onClick={() => hacer.boton(p.id, b.id)}><Ico de={b.tipo === 'link' ? ExternalLink : Reply} s /><span className="el">{b.t || 'Botón sin texto'}</span></button>
                    {b.tipo === 'resp' && <Salida de={`${p.id}|${b.id}`} ya={!!contesta(b) || toma.has(b.id)} dice="Qué pasa cuando lo tocan" onClick={(e) => (contesta(b) ? hacer.respuesta(p.id, b.id) : hacer.sumar({ p: p.id, b: b.id }, e))} />}
                </div>
            ))}
            {m.pide && <div className="tj-s">{dato}No responde<Salida de={`${p.id}|${NO}`} ya={toma.has(NO)} dice="Agregar si no responde" onClick={(e) => hacer.sumar({ p: p.id, b: NO }, e)} /></div>}
            <div className={`tj-s${m.pide ? ' ab' : ''}`}>{!m.pide && dato}Siguiente paso<Salida de={`${p.id}|${SIG}`} ya={toma.has(SIG)} dice="Agregar siguiente paso" onClick={(e) => hacer.sumar({ p: p.id, b: SIG }, e)} /></div>
        </article>
    );
});

export const Respuesta = memo(function Respuesta({ r, elegida, sigue, hacer }) {
    const { p, b, re } = r;
    const abrir = () => hacer.respuesta(p.id, b.id);
    return (
        <article className={`tj rr${elegida ? ' on' : ''}${p.on ? '' : ' no'}`} data-n={r.id} style={{ left: r.x, top: r.y, height: r.alto }}>
            <button type="button" className="tj-h" onClick={abrir}><span className="ti2"><Ico de={Reply} s /></span>
                <span><b className="el">{b.t || 'Botón sin texto'}</b><small className="el">Contesta {re.esp ? `a los ${re.esp} s` : 'al toque'}{re.her ? ', de la plantilla' : ''}</small></span><span /></button>
            <button type="button" className="tj-t" style={{ height: r.renglones * 18 + 20 }} onClick={abrir}><span style={{ WebkitLineClamp: r.renglones }}>{re.tx || 'Escribí la respuesta…'}</span></button>
            {re.lk && <div className={`tj-b${re.lk.t ? '' : ' falta'}`}><button type="button" onClick={abrir}><Ico de={ExternalLink} s /><span className="el">{re.lk.t || 'Link sin texto'}</span></button></div>}
            {(re.bt || []).map((x, i) => <div key={i} className={`tj-b${x.t ? '' : ' falta'}`}><button type="button" onClick={abrir}><Ico de={Reply} s /><span className="el">{x.t || 'Botón sin texto'}</span></button></div>)}
            {(re.pon || re.sac) && <p className="tj-e">{re.pon && <span className="chi el">+ {re.pon}</span>}{re.sac && <span className="chi m el">− {re.sac}</span>}</p>}
            <div className="tj-s">Siguiente paso<Salida de={`${p.id}|${b.id}`} ya={sigue} dice="Agregar siguiente paso" onClick={(e) => hacer.sumar({ p: p.id, b: b.id }, e)} /></div>
        </article>
    );
});

/** El medio de una línea: sumar un mensaje ahí o cambiar cuánto pasa entre los dos. */
export const Union = memo(function Union({ u, tiempo, fijo, hacer }) {
    return (
        <div className="pm" style={{ left: u.x, top: u.y }}>
            <button type="button" aria-label="Agregar un mensaje en el medio" data-tip="Agregar en el medio" onClick={(e) => hacer.sumar(u.sal, e)}><Ico de={Plus} s /></button>
            {tiempo && <button type="button" className="th" disabled={fijo} aria-label={`Cambiar el tiempo: ${tiempo}`} onClick={(e) => hacer.hora(u.id, e)}>{tiempo}</button>}
        </div>
    );
});
