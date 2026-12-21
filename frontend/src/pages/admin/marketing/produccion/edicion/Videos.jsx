import { useState } from 'react';
import { Check, ExternalLink, FolderSearch, RotateCcw, X } from 'lucide-react';
import { Button, Chip, IconButton, Input, Panel, toast } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { combosDe } from '../datos/modelo';
import { mensajeDe } from '../datos/api';
import { linkDeArchivo, repartir, videosDeCarpeta } from './drive';
import { ponerVideo, revisar, revisionDe, videoDe } from './acciones';

function Corregir({ onListo, onCancelar }) {
    const [nota, setNota] = useState('');
    const [loom, setLoom] = useState('');
    return (
        <div className="prd-corregir">
            <Input autoFocus placeholder="Qué hay que corregir" value={nota} onChange={(e) => setNota(e.target.value)} />
            <Input placeholder="Link de Loom (opcional)" value={loom} onChange={(e) => setLoom(e.target.value)} />
            <Button variant="primary" disabled={!nota.trim() && !loom.trim()} onClick={() => onListo({ nota: nota.trim(), loom: loom.trim() })}>Marcar para corregir</Button>
            <Button variant="ghost" onClick={onCancelar}>Cancelar</Button>
        </div>
    );
}

function Fila({ c, k, puedeRevisar }) {
    const video = videoDe(c, k.clave);
    const rev = revisionDe(c, k.clave);
    const [corrigiendo, setCorrigiendo] = useState(false);
    const link = useCampo(video?.u || '', (u) => ponerVideo(c.id, k.clave, u.trim() ? { u: u.trim(), n: video?.n || '' } : null));
    const estado = rev?.e === 'ok' ? <Chip color="#2FBF8F" subtle>Aprobado</Chip>
        : rev?.e === 'mal' ? <Chip color="#E85C4A" subtle data-tip={`Para corregir|${rev.n || ''}`}>Para corregir</Chip>
            : video ? <Chip subtle>Sin revisar</Chip> : <Chip subtle>Falta el video</Chip>;
    return (
        <div className="prd-video">
            <b>Hook {String(k.h).padStart(2, '0')} · CTA {String(k.r).padStart(2, '0')}</b>
            <span className="prd-video__link">
                <Input placeholder="Link del video en Drive" {...link} />
                {video && <a href={video.u} target="_blank" rel="noreferrer" aria-label="Ver el video"><ExternalLink size={14} aria-hidden="true" /></a>}
            </span>
            {estado}
            {puedeRevisar && video && !corrigiendo && (
                <span className="prd-video__acc">
                    <IconButton size="sm" label="Aprobar" pressed={rev?.e === 'ok'} icon={<Check size={15} aria-hidden="true" />} onClick={() => revisar(c.id, k.clave, 'ok')} />
                    <IconButton size="sm" danger label="Para corregir" pressed={rev?.e === 'mal'} icon={<X size={15} aria-hidden="true" />} onClick={() => setCorrigiendo(true)} />
                </span>
            )}
            {video?.n && <small className="prd-video__nombre">{video.n}</small>}
            {rev?.e === 'mal' && (rev.n || rev.loom) && (
                <small className="prd-video__nota">{rev.n}{rev.loom && <> · <a href={rev.loom} target="_blank" rel="noreferrer">Loom</a></>}</small>
            )}
            {corrigiendo && <Corregir onCancelar={() => setCorrigiendo(false)} onListo={(fb) => { revisar(c.id, k.clave, 'mal', fb); setCorrigiendo(false); }} />}
        </div>
    );
}

/** Los videos del creativo: uno por hook y recorrido de CTA, con su link de Drive y su revisión. */
export default function Videos({ c, piezas, puedeRevisar }) {
    const [leyendo, setLeyendo] = useState(false);
    const combos = combosDe(c, piezas);
    const leerCarpeta = async () => {
        setLeyendo(true);
        try {
            const videos = await videosDeCarpeta(c.entrega);
            const reparto = repartir(videos, combos.filter((k) => !videoDe(c, k.clave)));
            const n = Object.keys(reparto).length;
            Object.entries(reparto).forEach(([clave, f]) => ponerVideo(c.id, clave, { u: linkDeArchivo(f), n: f.title, id: f.id }));
            toast(n ? `Se cargaron ${n} videos de la carpeta` : `La carpeta tiene ${videos.length} videos y no quedó ninguno libre para asignar`);
        } catch (e) {
            toast(mensajeDe(e, 'No se pudo leer la carpeta'), 'error');
        } finally {
            setLeyendo(false);
        }
    };
    return (
        <Panel className="prd-videos">
            <header>
                <h3>Videos <span>{combos.length}</span></h3>
                <span className="sp" />
                <Button icon={leyendo ? <RotateCcw size={15} className="mk-gira" aria-hidden="true" /> : <FolderSearch size={15} aria-hidden="true" />}
                    disabled={!c.entrega || leyendo} onClick={leerCarpeta}
                    data-tip={c.entrega ? 'Toma los videos de la carpeta del material|Los asigna por H01 y C01 en el nombre, o por orden' : 'Falta la carpeta|Pegá el link en «Material» del costado'}>
                    Leer la carpeta
                </Button>
            </header>
            {!combos.length && <p className="prd-vacio">Este guion todavía no tiene hooks y CTA para armar videos.</p>}
            {combos.map((k) => <Fila key={k.clave} c={c} k={k} puedeRevisar={puedeRevisar} />)}
        </Panel>
    );
}
