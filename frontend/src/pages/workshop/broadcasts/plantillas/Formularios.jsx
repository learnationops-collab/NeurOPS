// Los pasos para armar una plantilla: datos, mensaje, botones y mandarla. `X` es la plantilla y `poner` cambia lo que se le pasa.
import { useRef, useState } from 'react';
import { AlertTriangle, Check, Plus, Send, Trash2, Upload } from 'lucide-react';
import { toast } from '../../../../components/standard';
import { mensajeDe } from '../../datos/useWorkshopDari';
import { Boton, Campo, Grupo, Ico, plural } from '../../piezas';
import { useWk } from '../../contexto';
import { useBc } from '../contexto';
import { meterEn } from '../Herramientas';
import { ENCABEZADOS, datosDe } from '../revisar';
import { subirArchivo } from '../useFichas';
import { ACEPTA, BOTONES, CATEGORIAS, IDIOMAS, LARGO_BOTON, LARGO_CORTO, LARGO_TEXTO, MAX_BOTONES, entraOtro, nombreLimpio, sumarBoton } from './ficha';

/** Las etiquetas que se le ponen a quien la recibe. Se guardan al tocarlas. */
function Etiquetas({ nombre }) {
    const { fichas: P } = useBc();
    const { acciones } = useWk();
    const [nueva, setNueva] = useState('');
    const puestas = P.etiquetas[nombre] || [];
    const guardar = (lista) => P.etiquetar(nombre, lista)
        .then(() => acciones.hecho('Etiquetas guardadas', { deshacer: () => P.etiquetar(nombre, puestas), rehacer: () => P.etiquetar(nombre, lista) }))
        .catch(acciones.fallo('No se guardaron las etiquetas'));
    const sumar = (e) => { e.preventDefault(); const t = nueva.trim(); if (t && !puestas.includes(t)) guardar([...puestas, t]); setNueva(''); };
    return (
        <Campo rotulo="Etiqueta para quien la recibe">
            <div className="f fw">
                {[...new Set([...puestas, ...P.catalogo])].map((t) => <button key={t} type="button" className="op opi" aria-pressed={puestas.includes(t)} onClick={() => guardar(puestas.includes(t) ? puestas.filter((x) => x !== t) : [...puestas, t])}>{t}</button>)}
            </div>
            <form className="f" onSubmit={sumar}>
                <input type="text" autoComplete="off" maxLength={60} aria-label="Etiqueta nueva" placeholder="Otra etiqueta…" value={nueva} onChange={(e) => setNueva(e.target.value)} />
                <Boton type="submit" Icono={Plus} disabled={!nueva.trim()}>Sumar</Boton>
            </form>
        </Campo>
    );
}

/** `fijo`: ya está en Meta, así que el nombre y el idioma no cambian. */
export function Datos({ X, poner, fijo, aprobada }) {
    return (
        <>
            <Campo rotulo="Nombre">
                <input type="text" autoComplete="off" spellCheck={false} aria-label="Nombre" placeholder="invitacion_clase_c…" value={X.n} disabled={fijo} onChange={(e) => poner({ n: nombreLimpio(e.target.value) })} />
            </Campo>
            <Campo rotulo="Categoría">
                <div className="k-2c">
                    {CATEGORIAS.map(([id, Icono, para]) => (
                        <button key={id} type="button" className="op" aria-pressed={X.cat === id} disabled={aprobada} onClick={() => poner({ cat: id })}><Ico de={Icono} /><span>{id}<span className="nt k-abajo">{para}</span></span></button>
                    ))}
                </div>
            </Campo>
            <Campo rotulo="Idioma">
                <Grupo lleno nombre="Idioma" ops={IDIOMAS.some(([v]) => v === X.idi) ? IDIOMAS : [...IDIOMAS, [X.idi, X.idi]]} valor={X.idi} disabled={fijo} onCambio={(idi) => poner({ idi })} />
                {fijo && <span className="nt">{aprobada ? 'Aprobada: Meta ya no deja cambiar nombre, categoría ni idioma' : 'Meta no deja cambiar el nombre ni el idioma'}</span>}
            </Campo>
            {fijo && <Etiquetas nombre={X.n} />}
        </>
    );
}

export function Mensaje({ X, poner }) {
    const [subiendo, setSubiendo] = useState(false);
    const texto = useRef(null);
    const n = datosDe(X.tx);
    const subir = async (e) => {
        const [archivo] = e.target.files;
        e.target.value = '';
        if (!archivo) return;
        setSubiendo(true);
        try { const a = await subirArchivo(archivo); poner({ arch: { id: a.id, nombre: a.nombre } }); } catch (error) { toast(mensajeDe(error, 'No se pudo subir el archivo'), 'error'); }
        setSubiendo(false);
    };
    return (
        <>
            <Campo rotulo="Encabezado">
                <div className="enc">
                    {Object.entries(ENCABEZADOS).map(([id, [t, Icono]]) => <button key={id} type="button" className="op" aria-pressed={X.enc === id} onClick={() => id !== X.enc && poner({ enc: id, arch: null })}><Ico de={Icono} />{t}</button>)}
                </div>
                {X.enc === 'texto' && <input type="text" autoComplete="off" maxLength={LARGO_CORTO} aria-label="Texto del encabezado" placeholder={`Hasta ${LARGO_CORTO} caracteres…`} value={X.et} onChange={(e) => poner({ et: e.target.value })} />}
                {ACEPTA[X.enc] && (
                    <label className="b sub"><Ico de={Upload} s /><span className="el">{subiendo ? 'Subiendo…' : X.arch?.nombre || 'Subí el archivo que va arriba'}</span>
                        <input type="file" accept={ACEPTA[X.enc]} disabled={subiendo} aria-label="Archivo del encabezado" onChange={subir} /></label>
                )}
            </Campo>
            <div className="gr">
                <span className="f">Texto<span className="k-sp" /><span className={X.tx.length > LARGO_TEXTO ? 'wa' : ''}>{X.tx.length}/{LARGO_TEXTO}</span></span>
                <textarea ref={texto} aria-label="Texto" placeholder={'Hola {{1}}, ¿cómo estás?…'} value={X.tx} onChange={(e) => poner({ tx: e.target.value })} />
                <div className="f fw">
                    <Boton className="sm2" Icono={Plus} onMouseDown={(e) => e.preventDefault()} onClick={() => poner({ tx: meterEn(texto.current, X.tx, `{{${n + 1}}}`) })}>{`Dato {{${n + 1}}}`}</Boton>
                    <span className="nt">El 1 es siempre el nombre</span>
                </div>
            </div>
            {n > 0 && (
                <Campo rotulo="Ejemplos que pide Meta">
                    <div className="k-2c">
                        {Array.from({ length: n }, (_, i) => (
                            <label key={i}>{`{{${i + 1}}}${i ? '' : ' nombre'}`}<input type="text" autoComplete="off" placeholder={i ? '13:30…' : 'Laura…'} value={X.ej[i] || ''}
                                onChange={(e) => poner({ ej: Array.from({ length: n }, (__, j) => (j === i ? e.target.value : X.ej[j] || '')) })} /></label>
                        ))}
                    </div>
                </Campo>
            )}
            <label>Pie, opcional<input type="text" autoComplete="off" maxLength={LARGO_CORTO} placeholder={`Hasta ${LARGO_CORTO} caracteres…`} value={X.pie} onChange={(e) => poner({ pie: e.target.value })} /></label>
        </>
    );
}

const VALOR = { link: ['Link', 'https://…', 'url'], tel: ['Teléfono', '+55 11 99999 9999…', 'tel'] };

export function Botones({ X, poner }) {
    const cambiar = (i, o) => poner({ bt: X.bt.map((b, j) => (j === i ? { ...b, ...o } : b)) });
    const quitar = (i) => {
        const antes = X.bt;
        poner({ bt: X.bt.filter((_, j) => j !== i) });
        toast('Botón quitado', 'success', { label: 'Deshacer', onClick: () => poner({ bt: antes }) });
    };
    return (
        <>
            <div className="gr">
                <span className="f">Sumá un botón<span className="k-sp" /><span>{X.bt.length}/{MAX_BOTONES}</span></span>
                <div className="k-3c">
                    {Object.entries(BOTONES).map(([tipo, [t, Icono]]) => <button key={tipo} type="button" className="op" disabled={!entraOtro(X.bt, tipo)} onClick={() => poner({ bt: sumarBoton(X.bt, tipo) })}><Ico de={Icono} />{t}</button>)}
                </div>
            </div>
            {X.bt.map((b, i) => {
                const [, Icono] = BOTONES[b.tipo] || BOTONES.resp;
                const [rotulo, pide, modo] = VALOR[b.tipo] || [];
                return (
                    <div key={i} className="k-bl">
                        <Ico de={Icono} s />
                        <label className="k-jun"><span className="f">Botón<span className="k-sp" /><span>{b.t.length}/{LARGO_BOTON}</span></span>
                            <input type="text" autoComplete="off" maxLength={LARGO_BOTON} placeholder="Darme acceso…" value={b.t} disabled={b.tipo === 'otro'} onChange={(e) => cambiar(i, { t: e.target.value })} /></label>
                        {rotulo ? <label className="k-jun">{rotulo}<input type="text" inputMode={modo} autoComplete="off" spellCheck={false} placeholder={pide} value={b.v} onChange={(e) => cambiar(i, { v: e.target.value })} /></label>
                            : <span className="nt">{b.tipo === 'otro' ? 'Este botón se cambia en Meta' : 'Qué contesta lo definís en cada flujo'}</span>}
                        <Boton tono="g" Icono={Trash2} etiqueta="Quitar botón" onClick={() => quitar(i)} />
                    </div>
                );
            })}
        </>
    );
}

/** `lista`: lo que da `revisarFicha`. `freno`: por qué no se puede mandar aunque esté completa. */
export function Enviar({ lista, ir, mandar, mandando, freno, usos }) {
    const bien = lista.every(([, ok]) => ok);
    return (
        <>
            <div className="k-chk">
                {lista.map(([paso, ok, t]) => (
                    <button key={t} type="button" className={`f ${ok ? 'ok' : 'wa'}`} onClick={() => ir(paso)}><Ico de={ok ? Check : AlertTriangle} /><span>{t}</span>{!ok && <b>Completar</b>}</button>
                ))}
            </div>
            <Boton tono="p" Icono={Send} disabled={!bien || !!freno || mandando} onClick={mandar}>{mandando ? 'Mandando…' : 'Mandar a aprobar'}</Boton>
            <p className="nt">{freno || `Meta suele tardar minutos, a veces hasta 24 horas. Te avisamos acá.${usos ? ` Está en ${plural(usos, 'flujo')}: hasta que conteste puede no salir.` : ''}`}</p>
        </>
    );
}
