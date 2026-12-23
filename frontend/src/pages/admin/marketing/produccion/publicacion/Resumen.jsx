import { useState } from 'react';
import { AlertTriangle, BarChart3, Check, ChevronRight, Film, PanelRight, Pause, Upload, Wallet, X } from 'lucide-react';
import { Button, IconButton, Modal, ModalHeader, toast } from '../../../../../components/standard';
import { mensajeDe } from '../datos/api';
import { archivoDe, metaDe, publicar } from './publicar';
import { faltas } from './metaPedidos';
import { porDiaDe, presupuestoDe } from './arbol';
import { usd } from './Rama';

const COLORES = ['#2FBF8F', '#5B7CFF', '#FF3FA4', '#9B7BFF', '#2BB3C4', '#E0A93F'];

/**
 * El panel Resumen de Montaje: cuánto gasta por día cada campaña, qué conjuntos esperan algo, los videos y los dos botones
 * (crear en pausa o publicar). `planes`: [{ campana, cfg, conjuntos: [{ v, kw, cfg, ads }] }] con lo que va a salir.
 */
export default function Resumen({ campanas, planes, criterios, sueltos, eligiendo, esperan, onVer, onClose, onListo }) {
    const [progreso, setProgreso] = useState(null);
    const [confirma, setConfirma] = useState(false);
    const ads = planes.flatMap((p) => p.conjuntos.flatMap((j) => j.ads));
    const conjuntos = planes.reduce((n, p) => n + p.conjuntos.length, 0);
    const porDia = planes.reduce((n, p) => n + presupuestoDe(p.campana, p.cfg, p.conjuntos), 0);
    const sinVideo = ads.filter((a) => !a.videoMeta?.id && !archivoDe(a)).length;
    const falta = [
        ...new Set(planes.flatMap((p) => p.conjuntos.flatMap((j) => faltas(j.cfg, metaDe(criterios), [j], criterios['@salas']).map((f) => `${p.campana.label}: falta ${f}`)))),
        ...(sinVideo ? [`${sinVideo} sin video en Drive`] : []),
    ];
    const dia = campanas.map((c, i) => ({ id: c.v.id, label: c.v.label, n: porDiaDe(c.cfg, c.conjuntos), color: COLORES[i % COLORES.length] }));
    const total = dia.reduce((n, d) => n + d.n, 0);
    const mayor = Math.max(1, ...dia.map((d) => d.n));
    const corriendo = progreso && !progreso.error && progreso.fase !== 'listo';
    const puede = ads.length > 0 && !falta.length && !corriendo;

    const salir = async (activar) => {
        setConfirma(false);
        let hechos = 0;
        try {
            for (const p of planes) {
                setProgreso({ fase: 'videos', campana: p.campana.label });
                const r = await publicar({ campana: p.campana, activar, alPaso: (x) => setProgreso((y) => ({ ...y, ...x })),
                    conjuntos: p.conjuntos.map((j) => ({ id: j.v?.id, metaId: j.v?.metaId, kw: j.kw, ads: j.ads })) });
                hechos += r.anuncios;
            }
            toast(activar ? `Listo: ${hechos} anuncios activos en Meta` : `Listo: ${hechos} anuncios creados en pausa`);
            onListo();
        } catch (e) {
            setProgreso((x) => ({ ...x, error: mensajeDe(e, 'Meta rechazó un paso') }));
        }
    };

    return (
        <aside className="prd-resumen" aria-label="Resumen">
            <header><h3><PanelRight size={16} aria-hidden="true" />Resumen</h3><IconButton size="sm" label="Cerrar el resumen" icon={<X size={15} aria-hidden="true" />} onClick={onClose} /></header>
            <section>
                <h4><BarChart3 size={13} aria-hidden="true" />Por día</h4>
                <p className="prd-resumen__n"><b>{usd(total)}</b> /día</p>
                {total > 0 && <span className="prd-resumen__barra" aria-hidden="true">{dia.filter((d) => d.n).map((d) => <i key={d.id} style={{ flexGrow: d.n, background: d.color }} />)}</span>}
                <ul>{dia.map((d) => <li key={d.id} style={{ '--c': d.color }}><span><i />{d.label}</span><b>{usd(d.n)}</b><s><u style={{ width: `${(d.n / mayor) * 100}%` }} /></s></li>)}</ul>
            </section>
            <section>
                <h4><AlertTriangle size={13} aria-hidden="true" />En espera{esperan.length > 0 && <em>{esperan.length}</em>}</h4>
                {!esperan.length && <p className="prd-check is-ok"><Check size={15} aria-hidden="true" />Nada en espera</p>}
                {esperan.map((e) => (
                    <button key={e.id} type="button" className="prd-espera" onClick={() => onVer(e)}>
                        <AlertTriangle size={13} aria-hidden="true" /><span><b>{e.conjunto}</b><small>{e.campana.label} · {e.falta}</small></span><ChevronRight size={13} aria-hidden="true" />
                    </button>
                ))}
            </section>
            <section>
            <h4><Film size={13} aria-hidden="true" />Para publicar<em>{ads.length}</em></h4>
            {eligiendo && <p className="prd-chico">Salen solo los elegidos.</p>}
            {!ads.length && <p className="prd-check"><AlertTriangle size={15} aria-hidden="true" />{sueltos ? 'Llevá los anuncios a una campaña para publicarlos' : 'Llegan acá cuando en Edición se aprueba un video'}</p>}
            {ads.length > 0 && !falta.length && <p className="prd-check is-ok"><Check size={15} aria-hidden="true" />Todo listo: los videos se suben solos desde Drive</p>}
            {falta.map((t) => <p key={t} className="prd-check is-mal"><AlertTriangle size={15} aria-hidden="true" />{t}</p>)}
            {ads.length > 0 && (
                <p className="prd-check"><Wallet size={15} aria-hidden="true" />
                    {porDia ? `${usd(porDia)} nuevos por día` : 'Sin presupuesto nuevo'} en {planes.length} {planes.length === 1 ? 'campaña' : 'campañas'} y {conjuntos} {conjuntos === 1 ? 'conjunto' : 'conjuntos'}</p>
            )}
            <Button size="md" icon={<Pause size={15} aria-hidden="true" />} disabled={!puede} onClick={() => salir(false)}>Crear en pausa</Button>
            <Button size="md" variant="primary" icon={<Upload size={15} aria-hidden="true" />} disabled={!puede} onClick={() => setConfirma(true)}>Publicar {ads.length || ''}</Button>
            <p className="prd-chico">La segmentación detallada y los públicos excluidos se cargan en el Administrador de anuncios.</p>
            </section>
            {progreso && (
                <div className="prd-progreso" role="status">
                    <b>{progreso.error ? 'Se frenó' : progreso.fase === 'listo' ? 'Listo' : `Publicando ${progreso.campana || ''}…`}</b>
                    {progreso.total ? <span>{progreso.hechos || 0} de {progreso.total} {progreso.fase === 'videos' ? 'videos' : 'anuncios'}</span> : null}
                    {progreso.texto && <small>{progreso.texto}</small>}
                    {progreso.error && <p className="prd-check is-mal">{progreso.error}</p>}
                </div>
            )}
            {confirma && (
                <Modal onClose={() => setConfirma(false)} labelledBy="prd-confirma" className="prd-modal">
                    <ModalHeader titleId="prd-confirma" title={`¿Publicar ${ads.length} ${ads.length === 1 ? 'anuncio' : 'anuncios'}?`} subtitle="Empiezan a gastar en Meta apenas se aprueben"
                        icon={<Upload size={18} aria-hidden="true" />} onClose={() => setConfirma(false)} />
                    <div className="prd-papelera">
                        {planes.map((p) => (
                            <div key={p.campana.id} className="prd-papelera__fila">
                                <b>{p.campana.label}</b>
                                <small>{p.conjuntos.map((j) => `${j.kw} (${j.ads.length})`).join(' · ')} · {usd(presupuestoDe(p.campana, p.cfg, p.conjuntos))} por día nuevos</small>
                            </div>
                        ))}
                        <div className="prd-corregir">
                            <Button variant="primary" onClick={() => salir(true)}>Publicar y activar</Button>
                            <Button variant="ghost" onClick={() => setConfirma(false)}>Todavía no</Button>
                        </div>
                    </div>
                </Modal>
            )}
        </aside>
    );
}
