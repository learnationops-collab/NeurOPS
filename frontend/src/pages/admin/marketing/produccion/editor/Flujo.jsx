import { Fragment, useState } from 'react';
import { AlignLeft, Anchor, ArrowRight, Import, Merge, MousePointerClick, Plus, Scissors, Video } from 'lucide-react';
import { IconButton } from '../../../../../components/standard';
import { Celda } from '../comun/Celda';
import { useArrastre } from '../comun/useArrastre';
import { borrarPieza, duplicarPieza, nuevaPieza, ponerPieza, reordenar } from '../datos/acciones';
import { COLOR_PARTE, bloquesCrudos, ctasDeTramo, estructurasDe, piezasDe, tramosCrudos } from '../datos/modelo';
import { agregarBloque, borrarBloque, cambiarBody, cortarEn, duplicarBloque, moverBloque, unirTramo } from './cuerpo';
import { marcarBloque } from '../grabacion/tomas';
import Pieza, { Variable, marcasDe } from './Pieza';
import Traer from './Traer';

const PARTE = {
    hook: { titulo: 'Hook', Icono: Anchor, una: 'versión', varias: 'versiones', escribir: 'Escribir el hook', otra: 'Otra versión' },
    body: { titulo: 'Body', Icono: AlignLeft, una: 'bloque', varias: 'bloques', escribir: 'Escribir el body', otra: 'Otro bloque' },
    cta: { titulo: 'CTA', Icono: MousePointerClick, una: 'versión', varias: 'versiones', escribir: 'Escribir la CTA', otra: 'Otra versión' },
};

/** Una columna: su cabecera de color, las piezas y los dos botones de abajo. */
function Columna({ tipo, numero, cuantas, grabadas, onAgregar, onTraer, extra, children }) {
    const p = PARTE[tipo];
    return (
        <section className="prd-col" style={{ '--c': COLOR_PARTE[tipo] }} aria-label={`${p.titulo}${numero ? ` ${numero}` : ''}`}>
            <header className="prd-col__cab">
                <span className="prd-icono"><p.Icono size={15} aria-hidden="true" /></span>
                <h3>{p.titulo}{numero ? ` ${numero}` : ''}</h3>
                {extra}
                {grabadas == null ? <em>{cuantas} {cuantas === 1 ? p.una : p.varias}</em>
                    : <em data-tip="Partes grabadas"><Video size={12} aria-hidden="true" />{grabadas}/{cuantas}</em>}
            </header>
            {children}
            <div className="prd-col__mas">
                <button type="button" onClick={onAgregar}><Plus size={14} aria-hidden="true" />{cuantas ? p.otra : p.escribir}</button>
                <button type="button" onClick={onTraer} data-tip="Traer de otro creativo"><Import size={14} aria-hidden="true" />Traer</button>
            </div>
        </section>
    );
}

function Piezas({ tipo, tramo = 0, numero, c, piezas, capas, onTraer }) {
    const propias = tipo === 'hook' ? piezasDe(piezas, c.id, 'hook') : ctasDeTramo(piezas, c.id, tramo);
    const { manija, zona } = useArrastre(propias.map((p) => p.id), (id, hasta) => reordenar('piezas', propias, id, hasta));
    const marcas = tipo === 'hook' ? marcasDe(c, piezas) : [];
    return (
        <Columna tipo={tipo} numero={numero} cuantas={propias.length} grabadas={c.estado === 'grabacion' ? propias.filter((p) => p.grabado).length : null} onAgregar={() => nuevaPieza(c.id, tipo, tramo)} onTraer={() => onTraer({ tipo, tramo })}>
            {propias.map((p, i) => {
                const nombre = `${PARTE[tipo].titulo} ${i + 1}`;
                return (
                    <Pieza key={p.id} cid={c.id} n={i + 1} nombre={nombre} color={COLOR_PARTE[tipo]} capas={capas} grabada={p.grabado} onGrabada={c.estado === 'grabacion' ? (v) => ponerPieza(p.id, { grabado: v }) : null} conFormato={c.app === 'organico'}
                        texto={p.texto} onTexto={(v) => ponerPieza(p.id, { texto: v })} acting={p.acting} onActing={(v) => ponerPieza(p.id, { acting: v })}
                        post={p.post} onPost={(v) => ponerPieza(p.id, { post: v })} placeholder={tipo === 'hook' ? 'La primera frase' : 'Lo que le pedís que haga'}
                        variable={tipo === 'cta'} arrastre={{ manija: manija(p.id, nombre), zona: zona(p.id) }}
                        onDuplicar={() => duplicarPieza(p.id)} onBorrar={() => borrarPieza(p.id)}>
                        {marcas.map((k) => <Variable key={k} hook={p} k={k} />)}
                    </Pieza>
                );
            })}
        </Columna>
    );
}

function Bloques({ t, numero, c, capas, estructuras, onTraer }) {
    const bloques = bloquesCrudos(c);
    const ids = bloques.map((_, i) => i).filter((i) => i >= t.desde && i <= t.hasta);
    const { manija, zona } = useArrastre(ids, (i, hasta) => moverBloque(c.id, i, t.desde + hasta));
    const poner = (capa, i) => (v) => cambiarBody(c.id, (l) => { l[capa][i] = v; });
    return (
        <Columna tipo="body" numero={numero} cuantas={ids.length} grabadas={c.estado === 'grabacion' ? ids.filter((i) => (c.bloquesGrabados || []).includes(i)).length : null} onAgregar={() => agregarBloque(c.id, t.i)} onTraer={() => onTraer({ tipo: 'body', tramo: t.i })}
            extra={t.i > 0 && <IconButton size="xs" label="Unir con el tramo de antes" icon={<Merge size={13} aria-hidden="true" />} onClick={() => unirTramo(c.id, t.i)} />}>
            {ids.map((i) => {
                const papel = estructuras.find((e) => e.id === (c.bodyEstructura || [])[i]);
                return (
                    <Fragment key={`${i}-${bloques.length}`}>
                        <Pieza cid={c.id} n={i + 1} nombre={`Bloque ${i + 1}`} color={papel?.color || COLOR_PARTE.body} capas={capas} conFormato={c.app === 'organico'}
                            grabada={(c.bloquesGrabados || []).includes(i)} onGrabada={c.estado === 'grabacion' ? (v) => marcarBloque(c.id, i, v) : null} variable placeholder="Lo que decís en este bloque"
                            texto={bloques[i]} onTexto={poner('bloques', i)} acting={(c.bodyActing || [])[i]} onActing={poner('acting', i)}
                            post={(c.bodyPost || [])[i]} onPost={poner('post', i)} arrastre={{ manija: manija(i, `el bloque ${i + 1}`), zona: zona(i) }}
                            onDuplicar={() => duplicarBloque(c.id, i)} onBorrar={() => borrarBloque(c.id, i)}
                            papel={(
                                <Celda label="Papel del bloque" color={papel?.color} vacia={!papel} value={papel?.id || ''}
                                    options={[{ value: '', label: 'Sin papel' }, ...estructuras.map((e) => ({ value: e.id, label: e.label, icon: <i className="prd-punto" />, iconColor: e.color }))]}
                                    onChange={(v) => cambiarBody(c.id, (l) => { l.estructura[i] = v || null; })} />
                            )} />
                        {i < t.hasta && (
                            <button type="button" className="prd-corte" data-tip="Cortar acá|El guion pide una CTA y después sigue" onClick={() => cortarEn(c.id, i)}>
                                <Scissors size={12} aria-hidden="true" /><span className="sr-only">Cortar después del bloque {i + 1}</span>
                            </button>
                        )}
                    </Fragment>
                );
            })}
        </Columna>
    );
}

const Via = () => <div className="prd-via" aria-hidden="true"><ArrowRight size={14} /></div>;

/** El guion de punta a punta: Hook → Body → CTA. Con el body cortado, sigue Body 2 → CTA 2, y así. */
export default function Flujo({ c, piezas, capas, datos }) {
    const [trae, setTrae] = useState(null);
    const tramos = tramosCrudos(c);
    const estructuras = estructurasDe(datos.criterios);
    const varios = tramos.length > 1;
    const columnas = `minmax(230px,.85fr) ${tramos.map(() => '26px minmax(290px,1.25fr) 26px minmax(230px,.85fr)').join(' ')}`;
    return (
        <div className="prd-flujo" style={{ gridTemplateColumns: columnas }}>
            <Piezas tipo="hook" c={c} piezas={piezas} capas={capas} onTraer={setTrae} />
            {tramos.map((t) => (
                <Fragment key={t.i}>
                    <Via />
                    <Bloques t={t} numero={varios ? t.i + 1 : null} c={c} capas={capas} estructuras={estructuras} onTraer={setTrae} />
                    <Via />
                    <Piezas tipo="cta" tramo={t.i} numero={varios ? t.i + 1 : null} c={c} piezas={piezas} capas={capas} onTraer={setTrae} />
                </Fragment>
            ))}
            {trae && <Traer c={c} datos={datos} piezas={piezas} {...trae} onClose={() => setTrae(null)} />}
        </div>
    );
}
