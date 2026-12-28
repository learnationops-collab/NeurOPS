// Armar o cambiar una plantilla de WhatsApp, de a un paso, con cómo la ve la persona al lado (maqueta de Mario, ADR-W688).
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, HelpCircle, LayoutTemplate, Trash2 } from 'lucide-react';
import { toast } from '../../../../components/standard';
import { Boton, Hueso, Ico, Vacio, plural } from '../../piezas';
import { useWk } from '../../contexto';
import { useBc } from '../contexto';
import { Estado, Pasos, Volver } from '../partes';
import { ESTADO_PLANTILLA } from '../revisar';
import VistaPlantilla from '../VistaPlantilla';
import { Botones, Datos, Enviar, Mensaje } from './Formularios';
import Respuestas from './Respuestas';
import { NUEVA, revisarFicha } from './ficha';

const NOMBRES = { datos: 'Datos', mensaje: 'Mensaje', botones: 'Botones', respuestas: 'Respuestas', enviar: 'Enviar' };
const CAMPOS = ['n', 'cat', 'idi', 'enc', 'et', 'arch', 'tx', 'ej', 'pie', 'bt'];
const contenido = (f) => JSON.stringify(CAMPOS.map((c) => f[c]));
let quedo = null;   // {pl, X}: lo escrito al salir sin guardar, o lo que trae una copia

export default function EditorPlantilla({ pl }) {
    const { fichas: P, irA } = useBc();
    const original = pl === 'nueva' ? NUEVA : P.fichas.find((f) => f.id === pl);
    if (original) return <Editor original={original} pl={pl} />;
    if (!P.listo && !P.error) return <Hueso />;
    return <Vacio Icono={LayoutTemplate} titulo={P.listo ? 'Esa plantilla ya no está' : P.error}><Boton onClick={() => irA({ bc: 'plantillas' })}>Ver plantillas</Boton></Vacio>;
}

function Editor({ original, pl }) {
    const { fichas: P, irA, params } = useBc();
    const { acciones } = useWk();
    const [X, setX] = useState(() => (quedo?.pl === pl ? quedo.X : original));
    const [paso, setPaso] = useState(() => (['no', 'bor'].includes(original.st) ? 'datos' : 'mensaje'));
    const [yendo, setYendo] = useState('');
    const poner = (o) => setX((x) => ({ ...x, ...o }));

    // Salir sin guardar no lo pierde: queda para recuperarlo.
    const ultimo = useRef(null);
    const base = useRef(contenido(original));
    const sucio = contenido(X) !== base.current;
    ultimo.current = sucio ? X : null;
    const irARef = useRef(irA);
    irARef.current = irA;
    useEffect(() => {
        if (quedo?.pl === pl) quedo = null;
        const avisar = (e) => { if (ultimo.current) e.preventDefault(); };
        window.addEventListener('beforeunload', avisar);
        return () => {
            window.removeEventListener('beforeunload', avisar);
            if (!ultimo.current) return;
            quedo = { pl, X: ultimo.current };
            toast('La plantilla quedó sin guardar', 'success', { label: 'Recuperar', onClick: () => irARef.current({ bc: 'plantillas', pl }) });
        };
    }, [pl]);

    const st = original.st;
    const fijo = st !== 'bor' || !!X.de;
    const enMeta = X.de ? P.fichas.find((f) => f.id === X.de) : st === 'bor' ? null : original;
    const aprobada = enMeta?.st === 'ok';
    const usos = P.usos[X.n] || 0;
    const lista = useMemo(() => revisarFicha(X, fijo ? [] : P.fichas.filter((f) => f.id !== X.id)), [X, fijo, P.fichas]);
    const freno = (st === 'rev' && 'Meta la está revisando. Cuando conteste, la podés cambiar')
        || (X.bt.some((b) => b.tipo === 'otro') && 'Tiene un botón que acá no se puede armar: se cambia en Meta')
        || (st !== 'bor' && !sucio && 'Todavía no cambiaste nada') || '';
    const pasos = ['datos', 'mensaje', 'botones', ...(st !== 'bor' && original.bt.some((b) => b.tipo === 'resp') ? ['respuestas'] : []), 'enviar'];
    const listo = (id) => (id === 'enviar' || (id === 'botones' && !X.tx.trim()) ? false : lista.filter(([p]) => p === id).every(([, ok]) => ok));
    const i = pasos.indexOf(paso);

    const flujo = params.get('vuelve');
    const salir = () => irA(flujo ? { bc: 'flujos', flujo } : { bc: 'plantillas' });
    const guardar = (que, accion, aviso, error) => {
        setYendo(que);
        accion().then(() => { ultimo.current = null; base.current = contenido(X); toast(aviso, 'success'); salir(); }).catch(acciones.fallo(error)).finally(() => setYendo(''));
    };
    // Lo que se cambia de una que ya está en Meta se guarda aparte: allá sigue la de antes hasta mandarla.
    const borrador = () => guardar('borrador', () => P.borrador(st === 'bor' ? X : { ...X, id: null, de: X.id }), 'Guardada como borrador', 'No se guardó el borrador');
    const mandar = () => guardar('mandar', () => P.mandar(X), 'Mandada a Meta. Cuando la aprueben la usás en los flujos', 'No se pudo mandar');
    const duplicar = () => {
        let n = `${X.n}_copia`;
        for (let k = 2; P.fichas.some((f) => f.n === n); k += 1) n = `${X.n}_copia_${k}`;
        ultimo.current = null;
        quedo = { pl: 'nueva', X: { ...X, id: null, de: null, n, st: 'bor', mot: '', bt: X.bt.filter((b) => b.tipo !== 'otro') } };
        irA({ bc: 'plantillas', pl: 'nueva' });
    };
    const borrar = () => {
        if (st !== 'bor' && usos) { toast(`Está en ${plural(usos, 'flujo')}. Sacala de ahí primero`, 'error'); return; }
        let { id } = X;
        P.borrar(id).then(() => {
            ultimo.current = null;
            base.current = contenido(X);
            if (st === 'bor') acciones.hecho('Plantilla borrada', { deshacer: () => P.borrador({ ...X, id: null }).then((f) => { id = f.id; }), rehacer: () => P.borrar(id) });
            else toast('Plantilla borrada', 'success');
            irA({ bc: 'plantillas' });
        }).catch(acciones.fallo('No se pudo borrar'));
    };

    return (
        <>
            <div className="bh">
                <Volver a={flujo ? 'Volver al flujo' : 'Volver a plantillas'} onClick={salir} />
                <h2 className="el k-tit">{X.n || 'Nueva plantilla'}</h2>
                <Estado de={ESTADO_PLANTILLA[st]} />
                <Pasos lista={pasos.map((id) => [NOMBRES[id], listo(id)])} actual={i} ir={(j) => setPaso(pasos[j])} />
                {(st === 'bor' || sucio) && st !== 'rev' && <Boton disabled={!!yendo} onClick={borrador}>{yendo === 'borrador' ? 'Guardando…' : 'Guardar borrador'}</Boton>}
                {X.id && <Boton tono="g" Icono={Copy} etiqueta="Duplicar plantilla" onClick={duplicar} />}
                {X.id && (st === 'bor' || P.puede_borrar) && <Boton tono="g" Icono={Trash2} etiqueta="Borrar plantilla" onClick={borrar} />}
            </div>
            <section className="ef">
                <div className="pn sc k-form">
                    <div className="ff sc" key={paso}>
                        {original.mot && <p className="pr"><Ico de={AlertTriangle} s />{original.mot}</p>}
                        {aprobada && paso !== 'respuestas' && <p className="f t2 sm"><Ico de={HelpCircle} s />Si la cambiás, vuelve a revisión de Meta</p>}
                        {st === 'rev' && paso !== 'respuestas' && paso !== 'enviar' && <p className="f t2 sm"><Ico de={HelpCircle} s />Meta la está revisando. Cuando conteste, la podés cambiar</p>}
                        <fieldset className="k-fs" disabled={st === 'rev' && ['mensaje', 'botones'].includes(paso)}>
                            {paso === 'datos' && <Datos X={X} poner={poner} fijo={fijo} aprobada={aprobada || st === 'rev'} />}
                            {paso === 'mensaje' && <Mensaje X={X} poner={poner} />}
                            {paso === 'botones' && <Botones X={X} poner={poner} />}
                        </fieldset>
                        {paso === 'respuestas' && <Respuestas ficha={original} />}
                        {paso === 'enviar' && <Enviar lista={lista} ir={setPaso} mandar={mandar} mandando={yendo === 'mandar'} freno={freno} usos={fijo ? usos : 0} />}
                    </div>
                    <div className="f k-pies">
                        {i > 0 && <Boton tono="g" Icono={ChevronLeft} onClick={() => setPaso(pasos[i - 1])}>Atrás</Boton>}
                        <span className="k-sp" />
                        {i < pasos.length - 1 && <Boton tono="p" onClick={() => setPaso(pasos[i + 1])}>Siguiente<Ico de={ChevronRight} s /></Boton>}
                    </div>
                </div>
                <VistaPlantilla X={X} />
            </section>
        </>
    );
}
