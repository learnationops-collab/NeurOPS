// Paso 4 (ADR-W522): qué le decimos y cuándo sale. Las plantillas aprobadas, filtradas por etiqueta; con más de una
// elegida, cada número recibe una al azar (para compararlas). «Nueva plantilla» va a revisión de Meta.
import { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Button, Chip, EmptyState, Input, Segmented, Skeleton, SkeletonBlock, toast } from '../../../components/standard';
import ElegirPlantilla from '../broadcastTaller/ElegirPlantilla';
import { Vista } from './Mandar';
import { useBroadcast } from './useBroadcast';
import { mensajeDe } from './useBroadcasts';

const TODAS = '__todas__';
const aLocal = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function PasoMensaje({ b, abierto }) {
    const wa = useBroadcast();
    const [filtro, setFiltro] = useState(TODAS);
    const [hoja, setHoja] = useState(false);
    const [vista, setVista] = useState(null);
    const [cuando, setCuando] = useState(b.programado_para ? 'prog' : 'ahora');
    const elegidas = b.plantillas.map((p) => p.nombre);
    const lista = useMemo(() => (wa.plantillas || [])
        .filter((p) => filtro === TODAS || (wa.etiquetas[p.name] || []).includes(filtro))
        .sort((x, y) => elegidas.includes(y.name) - elegidas.includes(x.name)), [wa.plantillas, wa.etiquetas, filtro]); // eslint-disable-line react-hooks/exhaustive-deps
    const guardar = (cambios) => abierto.guardar(cambios).catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error'));
    const alternar = (p) => guardar({ plantillas: elegidas.includes(p.name)
        ? b.plantillas.filter((x) => x.nombre !== p.name)
        : [...b.plantillas, { nombre: p.name, idioma: p.language }] });
    const previa = (wa.plantillas || []).find((p) => p.name === (vista || elegidas[0]));
    const filtros = [TODAS, ...(wa.catalogo || [])];
    return (
        <div className="bwz-col">
            <h2 className="bwz-q">¿Qué le decimos?</h2>
            <p className="bwz-hint">A quien no te escribió en las últimas 24 h solo le llega una plantilla aprobada por Meta. Sin links de pago: Meta lo prohíbe por WhatsApp.</p>
            <div className="bwz-split bwz-split--msg">
                <div className="bwz-col">
                    <span className="bwz-chips">
                        {filtros.map((f) => (
                            <Chip key={f} as="button" subtle={filtro !== f} color="var(--ln-brand, #FF3FA4)" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
                                {f === TODAS ? 'Todas' : f}
                            </Chip>
                        ))}
                        <span className="bwz-pie-sp" />
                        <Button icon={<Plus />} onClick={() => setHoja(true)}>Nueva plantilla</Button>
                    </span>
                    {wa.plantillas == null ? (
                        <Skeleton label="Trayendo las plantillas de Meta…" className="bwz-tpls">
                            {[0, 1, 2].map((k) => <SkeletonBlock key={k} width="100%" height={62} radius={12} step={k} />)}
                        </Skeleton>
                    ) : !lista.length ? (
                        <EmptyState title={filtro === TODAS ? 'Sin plantillas aprobadas' : `Ninguna aprobada con «${filtro}»`}
                            action={<Button icon={<Plus />} onClick={() => setHoja(true)}>Nueva plantilla</Button>} />
                    ) : (
                        <div className="bwz-tpls">
                            {lista.map((p) => {
                                const on = elegidas.includes(p.name);
                                const cuerpo = (p.components || []).find((c) => c.type === 'BODY')?.text || '';
                                return (
                                    <button key={`${p.name}|${p.language}`} type="button" className="bwz-tpl" aria-pressed={on} data-on={on || undefined}
                                        onClick={() => alternar(p)} onMouseEnter={() => setVista(p.name)} onFocus={() => setVista(p.name)}>
                                        <span className="bwz-box">{on && <Check aria-hidden="true" />}</span>
                                        <span className="bwz-tpl-t"><b>{p.name}</b><small>{cuerpo}</small></span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                    <span className="bwz-cuando">
                        <span className="bwz-lbl">Cuándo sale</span>
                        <Segmented size="sm" label="Cuándo sale" value={cuando} options={[
                            { value: 'ahora', label: 'Al tocar «Mandar»' }, { value: 'prog', label: 'Programarlo' }]}
                            onChange={(v) => { setCuando(v); if (v === 'ahora' && b.programado_para) guardar({ programado_para: null }); }} />
                        {cuando === 'prog' && (
                            <Input type="datetime-local" aria-label="Día y hora" defaultValue={aLocal(b.programado_para)}
                                onChange={(e) => e.target.value && guardar({ programado_para: new Date(e.target.value).toISOString() })} />
                        )}
                        <small className="bwz-hint">Sale de 9 a 21 h de Argentina.</small>
                    </span>
                </div>
                <aside className="bwz-aside bwz-aside--wa" aria-label="Lo que ve la persona">
                    <span className="bwz-lbl">{elegidas.length > 1 ? `Al azar entre ${elegidas.length}` : 'Lo que ve la persona'}</span>
                    {previa ? <Vista plantilla={previa} /> : <p className="bwz-hint">Elegí una plantilla para verla como le llega.</p>}
                </aside>
            </div>
            {hoja && (
                <ElegirPlantilla wa={wa} actual={elegidas[0]} onCerrar={() => setHoja(false)}
                    onUsar={(p) => { if (!elegidas.includes(p.name)) alternar(p); setHoja(false); }} />
            )}
        </div>
    );
}
