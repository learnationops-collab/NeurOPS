import { useState } from 'react';
import { AlertTriangle, Check, Pause, Upload, Wallet } from 'lucide-react';
import { Button, Modal, ModalHeader, Panel, toast } from '../../../../../components/standard';
import { mensajeDe } from '../datos/api';
import { archivoDe, metaDe, publicar } from './publicar';
import { faltas } from './metaPedidos';
import { presupuestoDe } from './arbol';

/**
 * El resumen de Montaje: cuántos anuncios salen, qué les falta y cuánto gastan por día, y los dos botones (crear en pausa
 * o publicar). `planes`: [{ campana, cfg, conjuntos: [{ v, kw, ads }] }] con lo que va a salir.
 */
export default function Resumen({ planes, criterios, sueltos, eligiendo, onListo }) {
    const [progreso, setProgreso] = useState(null);
    const [confirma, setConfirma] = useState(false);
    const ads = planes.flatMap((p) => p.conjuntos.flatMap((j) => j.ads));
    const conjuntos = planes.reduce((n, p) => n + p.conjuntos.length, 0);
    const porDia = planes.reduce((n, p) => n + presupuestoDe(p.campana, p.cfg, p.conjuntos), 0);
    const sinVideo = ads.filter((a) => !a.videoMeta?.id && !archivoDe(a)).length;
    const falta = [
        ...planes.flatMap((p) => faltas(p.cfg, metaDe(criterios), p.conjuntos, criterios['@salas']).map((f) => `${p.campana.label}: falta ${f}`)),
        ...(sinVideo ? [`${sinVideo} sin video en Drive`] : []),
    ];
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
        <Panel className="prd-resumen">
            <h3>Resumen</h3>
            <p className="prd-resumen__n"><b>{ads.length}</b> {ads.length === 1 ? 'anuncio' : 'anuncios'} por publicar{eligiendo ? ' (los elegidos)' : ''}</p>
            {!ads.length && <p className="prd-check"><AlertTriangle size={15} aria-hidden="true" />{sueltos ? 'Llevá los anuncios a una campaña para publicarlos' : 'Llegan acá cuando en Edición se aprueba un video'}</p>}
            {ads.length > 0 && !falta.length && <p className="prd-check is-ok"><Check size={15} aria-hidden="true" />Todo listo: los videos se suben solos desde Drive</p>}
            {falta.map((t) => <p key={t} className="prd-check is-mal"><AlertTriangle size={15} aria-hidden="true" />{t}</p>)}
            {ads.length > 0 && (
                <p className="prd-check"><Wallet size={15} aria-hidden="true" />
                    {porDia ? `USD ${porDia} por día` : 'Sin presupuesto nuevo'} en {planes.length} {planes.length === 1 ? 'campaña' : 'campañas'} y {conjuntos} {conjuntos === 1 ? 'conjunto' : 'conjuntos'}</p>
            )}
            <Button size="md" icon={<Pause size={15} aria-hidden="true" />} disabled={!puede} onClick={() => salir(false)}>Crear en pausa</Button>
            <Button size="md" variant="primary" icon={<Upload size={15} aria-hidden="true" />} disabled={!puede} onClick={() => setConfirma(true)}>Publicar {ads.length || ''}</Button>
            <p className="prd-chico">La segmentación detallada y los públicos excluidos se cargan en el Administrador de anuncios.</p>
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
                                <small>{p.conjuntos.map((j) => `${j.kw} (${j.ads.length})`).join(' · ')} · USD {presupuestoDe(p.campana, p.cfg, p.conjuntos)} por día nuevos</small>
                            </div>
                        ))}
                        <div className="prd-corregir">
                            <Button variant="primary" onClick={() => salir(true)}>Publicar y activar</Button>
                            <Button variant="ghost" onClick={() => setConfirma(false)}>Todavía no</Button>
                        </div>
                    </div>
                </Modal>
            )}
        </Panel>
    );
}
