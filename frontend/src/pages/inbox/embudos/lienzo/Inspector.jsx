// El panel lateral del lienzo (ADR-W299): lo que se toca en el lienzo se edita acá. Las etapas del setter usan los
// mismos editores de antes (la Guía y los seguimientos van al borrador y se publican juntos); un paso del bot abre
// sus textos o el flujo entero; el disparador muestra y edita las palabras de las campañas que apuntan al flujo.
import { useState } from 'react';
import { FileText, Network, Plus, X } from 'lucide-react';
import { Button, Chip, IconButton, InputGroup, Panel, Select, toast } from '../../../../components/standard';
import { inboxApi } from '../../api';
import EditorEtapa from '../../guia/EditorEtapa';
import PreviaGuia from '../../guia/PreviaGuia';
import EditorSeguimientos from '../EditorSeguimientos';
import { AGENDA, EditorAgenda } from './Agenda';
import { CajaBot } from './Cajas';
import { nodosDe } from '../pasos/orden';
import TextosPaso from '../pasos/TextosPaso';

function Disparador({ campanas, prueba, puede, onCampanas }) {
    const [nueva, setNueva] = useState('');
    const [destino, setDestino] = useState(campanas[0]?.id ?? '');
    const guardar = async (c, palabras) => {
        try {
            await inboxApi.guardarCampana(c.id, { palabras });
            onCampanas();
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo guardar la palabra', 'error');
        }
    };
    const sumar = (e) => {
        e.preventDefault();
        const c = campanas.find((x) => x.id === Number(destino));
        if (!c || !nueva.trim()) return;
        guardar(c, [...c.palabras, nueva.trim()]).then(() => setNueva(''));
    };
    return (
        <div className="lz-insp-grid">
            <p className="lz-nota">Entra quien escribe una de estas palabras. Las de anuncios valen igual por mensaje directo y en comentarios; las de historias, solo al responder una historia.
                Da igual cómo la escriba: tildes, mayúsculas o signos. La campaña de la que vino queda como dato del lead.</p>
            {[['Anuncios y comentarios', campanas.filter((c) => !c.solo_historias)], ['Historias', campanas.filter((c) => c.solo_historias)]]
                .filter(([, lista]) => lista.length).map(([grupo, lista]) => [
                <h3 key={`g:${grupo}`} className="lz-insp-h">{grupo}</h3>,
                ...lista.map((c) => (
                <div key={c.id} className="lz-insp-camp">
                    <div className="lz-insp-fila"><b>{c.nombre}</b><Chip subtle>{c.tipo === 'organico' ? 'Orgánico' : 'Pago'}</Chip></div>
                    <div className="lz-kws">
                        {c.palabras.map((p) => (
                            <span key={p} className="lz-kw">{p}
                                {puede && <IconButton size="xs" icon={<X />} label={`Sacar ${p}`} onClick={() => guardar(c, c.palabras.filter((x) => x !== p))} />}
                            </span>
                        ))}
                    </div>
                </div>
                ))])}
            {!campanas.length && <p className="lz-nota">Ninguna campaña vigente apunta a este flujo. Se arma en Campañas.</p>}
            {puede && campanas.length > 0 && (
                <form className="lz-insp-grid" onSubmit={sumar}>
                    <InputGroup as="div" prefix={<Plus size={14} />}>
                        <input value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder="Agregar palabra" aria-label="Palabra nueva" />
                    </InputGroup>
                    {campanas.length > 1 && (
                        <Select size="sm" label="En la campaña" value={String(destino)} onChange={setDestino}
                            options={campanas.map((c) => ({ value: String(c.id), label: c.nombre }))} />
                    )}
                    <Button type="submit" disabled={!nueva.trim()}>Agregar</Button>
                </form>
            )}
            {prueba.length > 0 && <p className="lz-nota">Palabras de prueba (se cambian en el flujo): {prueba.join(' · ')}</p>}
        </div>
    );
}

export default function Inspector({ sel, modelo, embudo, borrador, publicado, guia, puede, flujo, campanas, prueba,
    onEtapa, onCopiar, onProponer, onAbrirFlujo, onTextos, onCampanas, onCerrar, onRecargar, onRecargarFlujo }) {
    const caja = modelo.cajas.find((c) => c.id === sel.id);
    if (!caja) return null;
    let titulo, tipo, cuerpo;
    if (caja.tipo === 'disparador') {
        [tipo, titulo] = ['Cuando…', 'Entra un mensaje'];
        cuerpo = <Disparador campanas={campanas} prueba={prueba} puede={puede} onCampanas={onCampanas} />;
    } else if (caja.tipo === 'agenda') {
        [tipo, titulo] = ['Automático · Agenda', AGENDA[caja.agenda].titulo];
        cuerpo = <EditorAgenda key={caja.agenda} tipo={caja.agenda} agenda={embudo.agenda} puede={puede} onGuardado={onRecargar} />;
    } else if (caja.tipo === 'bot') {
        [tipo, titulo] = ['Lo manda el bot', caja.nodo.nombre || 'Paso del bot'];
        cuerpo = (
            <div className="lz-insp-grid">
                <div className="lz-caja lz-caja--plana"><CajaBot id={`insp:${caja.id}`} nodo={caja.nodo} metricas={flujo?.metricas?.nodos} principal={new Set()} /></div>
                {flujo?.id && <TextosPaso key={`${flujo.id}:${caja.id}`} flujoId={flujo.id} ids={nodosDe(caja)} onPublicado={onRecargarFlujo} />}
                <div className="lz-insp-fila">
                    <Button icon={<FileText />} onClick={onTextos}>Todos los textos</Button>
                    <Button icon={<Network />} onClick={() => onAbrirFlujo(caja.nodo.id)}>{puede ? 'Abrir el flujo' : 'Proponer un cambio'}</Button>
                </div>
                <p className="lz-nota">Los textos se publican al tocar Publicar. Los botones, y agregar, sacar o reconectar pasos, se hacen en el flujo{puede ? '' : ' y van como propuesta'}.</p>
            </div>
        );
    } else {
        const fase = caja.fase;
        const etapa = borrador.etapas[fase];
        const n = embudo.fases.findIndex((f) => f.id === fase) + 1;
        const editados = new Set((etapa.pasos || []).filter((p) => {
            const antes = (publicado?.etapas?.[fase]?.pasos || []).find((x) => x.id === p.id);
            return JSON.stringify(antes) !== JSON.stringify(p);
        }).map((p) => p.id));
        const segs = (
            <EditorSeguimientos lista={etapa.seguimientos} puedeAuto={puede} uso={guia.seguimientos_uso} claveBase={`${embudo.id}:${fase}`}
                variables={embudo.variables} otras={embudo.fases.filter((f) => f.id !== fase)}
                onCambiar={(l) => onEtapa(fase, { ...etapa, seguimientos: l })} onCopiar={(dest) => onCopiar(fase, dest)} />
        );
        tipo = sel.modo === 'seg' ? 'Si no contesta' : caja.salida ? 'Salida del embudo' : 'Lo manda el setter';
        titulo = modelo.nombre[fase];
        cuerpo = sel.modo === 'seg' ? (
            <div className="lz-insp-grid">
                <p className="lz-nota">Se cuenta desde el último mensaje del lead, si lo último es nuestro. Si contesta, se corta.
                    {embudo.seguimientos_activos ? '' : ' Hoy están apagados: se prenden arriba, en «Seguimientos».'}</p>
                {segs}
            </div>
        ) : (
            <div className="lz-insp-grid">
                <EditorEtapa key={`${embudo.id}:${fase}`} fase={fase} etapa={etapa} guia={guia} cabecera={false} editados={editados}
                    info={embudo.conversion ? undefined : { n, label: modelo.nombre[fase], tramo: caja.salida ? 'manual' : embudo.fases[n - 1]?.tramo, siguiente: embudo.fases[n]?.nombre }}
                    onCambiar={(e) => onEtapa(fase, e)} onProponer={() => onProponer(fase)} />
                {!caja.salida && <><h3 className="lz-insp-h">Si no contesta</h3>{segs}</>}
                <h3 className="lz-insp-h">Cómo lo ve el lead</h3>
                <PreviaGuia key={`previa:${embudo.id}:${fase}`} pasos={etapa.pasos} />
            </div>
        );
    }
    return (
        <Panel size="sm" className="lz-insp">
            <div className="lz-insp-cab">
                <span className="lz-insp-tt"><span>{tipo}</span><b>{titulo}</b></span>
                {onCerrar && <IconButton icon={<X />} label="Cerrar" onClick={onCerrar} />}
            </div>
            <div className="lz-insp-cuerpo">{cuerpo}</div>
        </Panel>
    );
}
