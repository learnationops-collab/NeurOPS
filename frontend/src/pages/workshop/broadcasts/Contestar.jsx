// Lo que se contesta solo cuando alguien toca un botón: el texto, su link, sus botones, las etiquetas y a quién queda. Lo
// usan el mapa de un flujo y las respuestas de una plantilla. `re`: {tx, esp, pon, sac, asi, lk: {t, url, des}, bt: [{t, va}]}.
import { Check, ExternalLink, MousePointerClick, Plus, Reply, Tag, Trash2, UserCheck, Users } from 'lucide-react';
import { Boton, Ico } from '../piezas';
import Escribir from './Escribir';
import { Plegable, Segundos } from './partes';
import { linkBien } from './revisar';

export const LARGO = 20;   // el botón de un mensaje común; el de una plantilla llega a 25
export const RESPUESTA = { tx: '', esp: 3, pon: '', sac: '', asi: null, her: false, lk: null, bt: [], xy: null };
const SETTER = 'Queda para el setter';

/** Elegir una cosa de una lista corta: [[valor, texto, ícono]]. */
export function Opciones({ ops, valor, onCambio, nombre }) {
    return (
        <div className="k-ops" role="group" aria-label={nombre}>
            {ops.map(([v, texto, Icono]) => (
                <button key={String(v)} type="button" className="k-st fino" aria-pressed={v === valor} onClick={() => onCambio(v)}>
                    <Ico de={Icono} s /><span className="el">{texto}</span>{v === valor ? <Ico de={Check} s /> : <span />}
                </button>
            ))}
        </div>
    );
}

const TextoBoton = ({ valor, onCambio, pide = 'Texto del botón…', etiqueta }) => (
    <input type="text" autoComplete="off" maxLength={LARGO} aria-label={etiqueta} placeholder={pide} value={valor} aria-invalid={!valor.trim()} onChange={(e) => onCambio(e.target.value)} />
);
const Direccion = ({ valor, onCambio, etiqueta = 'Link' }) => (
    <input type="text" inputMode="url" autoComplete="off" spellCheck={false} aria-label={etiqueta} placeholder="https://…" value={valor} aria-invalid={!linkBien(valor)} onChange={(e) => onCambio(e.target.value)} />
);

/** Botones que piden otra respuesta: cada uno sigue a un botón de la plantilla o le queda al setter. */
function BotonesDeRespuesta({ lista, onCambio, destinos, clave = ['t', 'va'], tope = 3 }) {
    const [T, VA] = clave;
    const poner = (i, o) => onCambio(lista.map((b, j) => (j === i ? { ...b, ...o } : b)));
    return (
        <>
            {lista.map((b, i) => (
                <div key={i} className="k-bre">
                    <div className="f"><Ico de={Reply} s /><TextoBoton etiqueta="Texto del botón de respuesta" valor={b[T]} onCambio={(v) => poner(i, { [T]: v })} />
                        <Boton tono="g" Icono={Trash2} etiqueta="Quitar botón" onClick={() => onCambio(lista.filter((_, j) => j !== i))} /></div>
                    <Plegable Icono={MousePointerClick} titulo="Al tocarlo" resumen={b[VA] ? `Contesta lo mismo que «${b[VA]}»` : SETTER}>
                        <Opciones nombre="Al tocarlo" valor={b[VA] || ''} onCambio={(v) => poner(i, { [VA]: v || null })} ops={[['', SETTER, Users], ...destinos.map((d) => [d, `Como «${d}»`, Reply])]} />
                    </Plegable>
                </div>
            ))}
            {lista.length < tope && <div><Boton className="sm2" Icono={Plus} onClick={() => onCambio([...lista, { [T]: '', [VA]: null }])}>Botón de respuesta</Boton></div>}
        </>
    );
}

/** «Al abrirlo»: el mensaje que sale cuando la persona abre un link. */
export function AlAbrir({ des, onCambio, destinos }) {
    const poner = (o) => onCambio({ ...des, ...o });
    const resumen = des ? `Manda otro mensaje${des.demora_segundos ? ` a los ${des.demora_segundos} s` : ''}` : 'No manda nada más';
    return (
        <Plegable Icono={ExternalLink} titulo="Al abrir el link" resumen={resumen}>
            {!des && <div><Boton className="sm2" Icono={Plus} onClick={() => onCambio({ texto: '', demora_segundos: 3, titulo: '', url: '', botones: [] })}>Mandar un mensaje</Boton></div>}
            {des && (
                <>
                    <Segundos antes="Sale a los" valor={des.demora_segundos} onCambio={(v) => poner({ demora_segundos: v })} />
                    <Escribir etiqueta="Mensaje al abrir el link" pide="Agendala así no te la perdés 👇" valor={des.texto || ''} onCambio={(v) => poner({ texto: v })} />
                    {des.titulo || des.url || des.conLink
                        ? <><TextoBoton etiqueta="Texto del botón con link" valor={des.titulo || ''} onCambio={(v) => poner({ titulo: v })} />
                            <div className="f"><Direccion valor={des.url || ''} onCambio={(v) => poner({ url: v })} /><Boton tono="g" Icono={Trash2} etiqueta="Quitar link" onClick={() => poner({ titulo: '', url: '', conLink: false })} /></div></>
                        : <div><Boton className="sm2" Icono={Plus} onClick={() => poner({ conLink: true })}>Botón con link</Boton></div>}
                    <BotonesDeRespuesta lista={des.botones || []} clave={['titulo', 'va_a']} destinos={destinos} onCambio={(botones) => poner({ botones })} />
                    <div><Boton tono="g" Icono={Trash2} onClick={() => onCambio(null)}>Quitar este mensaje</Boton></div>
                </>
            )}
        </Plegable>
    );
}

/** `destinos`: los otros botones de la plantilla, para los que «contestan lo mismo que». */
export default function Contestar({ re, onCambio, destinos = [], asignables = [] }) {
    const poner = (o) => onCambio({ ...re, ...o });
    const lk = re.lk;
    const quien = asignables.find((a) => a.id === re.asi)?.nombre;
    return (
        <>
            <Segundos antes="Contesta a los" valor={re.esp} onCambio={(esp) => poner({ esp })} />
            <Escribir etiqueta="Respuesta" pide="Qué le contestás…" valor={re.tx} onCambio={(tx) => poner({ tx })} />
            {lk && (
                <div className="gr">
                    <span>Botón con link</span>
                    <TextoBoton etiqueta="Texto del botón con link" valor={lk.t} onCambio={(t) => poner({ lk: { ...lk, t } })} />
                    <div className="f"><Direccion valor={lk.url} onCambio={(url) => poner({ lk: { ...lk, url } })} /><Boton tono="g" Icono={Trash2} etiqueta="Quitar link" onClick={() => poner({ lk: null })} /></div>
                    <AlAbrir des={lk.des} destinos={destinos} onCambio={(des) => poner({ lk: { ...lk, des } })} />
                </div>
            )}
            {!lk && <div><Boton className="sm2" Icono={Plus} onClick={() => poner({ lk: { t: '', url: '', des: null } })}>Botón con link</Boton></div>}
            <BotonesDeRespuesta lista={re.bt || []} destinos={destinos} onCambio={(bt) => poner({ bt })} />
            {lk && re.bt?.length > 0 && <p className="nt">WhatsApp los manda en dos mensajes seguidos: primero el link</p>}
            <Plegable Icono={Tag} titulo="Etiquetas" resumen={[re.pon && `+ ${re.pon}`, re.sac && `− ${re.sac}`].filter(Boolean).join('  ') || 'No cambia ninguna'}>
                <label>Pone<input type="text" autoComplete="off" placeholder="Confirmado, WS 02/01…" value={re.pon} onChange={(e) => poner({ pon: e.target.value })} /></label>
                <label>Saca<input type="text" autoComplete="off" value={re.sac} onChange={(e) => poner({ sac: e.target.value })} /></label>
            </Plegable>
            {asignables.length > 0 && (
                <Plegable Icono={UserCheck} titulo="Asignar a" resumen={quien || 'Sin cambios'}>
                    <Opciones nombre="Asignar a" valor={re.asi || null} onCambio={(asi) => poner({ asi })} ops={[[null, 'Sin cambios', Users], ...asignables.map((a) => [a.id, a.nombre, UserCheck])]} />
                </Plegable>
            )}
        </>
    );
}
