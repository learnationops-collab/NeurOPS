import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Minus, Plus, Timer, X } from 'lucide-react';
import { Button, IconButton } from '../../../../../components/standard';
import { lista, sinEtiquetas } from '../datos/modelo';
import { esRico } from '../editor/formato';
import { tomasDe } from './tomas';

const ESCALA = 'lm-tele-esc';
const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * El teleprompter: una página por toma, en el orden en que se graban, con la nota de actuación abajo. Arranca en la
 * primera sin grabar. Flechas para moverse; Espacio marca la toma como grabada y pasa a la siguiente; Escape cierra.
 */
export default function Teleprompter({ cid, datos, onClose }) {
    const c = { ...datos.creativos[cid], id: cid };
    const tomas = useMemo(() => tomasDe(c, lista(datos.piezas)), [datos.creativos, datos.piezas, cid]); // eslint-disable-line react-hooks/exhaustive-deps
    const [i, setI] = useState(() => Math.max(0, tomas.findIndex((t) => !t.grabada)));
    const [escala, setEscala] = useState(() => Number(localStorage.getItem(ESCALA)) || 1);
    const [seg, setSeg] = useState(0);
    const [corre, setCorre] = useState(false);
    const toma = tomas[Math.min(i, tomas.length - 1)];

    const marcar = () => {
        if (!toma) return;
        toma.marcar(!toma.grabada);
        if (!toma.grabada) setI((x) => Math.min(tomas.length - 1, x + 1));
    };
    useEffect(() => { localStorage.setItem(ESCALA, String(escala)); }, [escala]);
    useEffect(() => {
        if (!corre) return undefined;
        const t = setInterval(() => setSeg((s) => s + 1), 1000);
        return () => clearInterval(t);
    }, [corre]);
    useEffect(() => {
        const tecla = (e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') setI((x) => Math.min(tomas.length - 1, x + 1));
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') setI((x) => Math.max(0, x - 1));
            else if (e.key === ' ') { e.preventDefault(); marcar(); }
            else return;
            e.stopPropagation();
        };
        window.addEventListener('keydown', tecla);
        return () => window.removeEventListener('keydown', tecla);
    });

    const hechas = tomas.filter((t) => t.grabada).length;

    return (
        <div className="prd-tele" role="dialog" aria-modal="true" aria-label={`Teleprompter de ${c.nombre || 'el creativo'}`}>
            <header className="prd-tele__cab">
                <b>{c.nombre || 'Sin nombre'}</b>
                <span>{toma ? `${toma.parte} · ${i + 1} de ${tomas.length}` : 'Sin tomas'}</span>
                <span className="prd-tele__riel" aria-hidden="true">
                    {tomas.map((t, k) => <i key={t.key} className={`${t.grabada ? 'is-ok' : ''}${k === i ? ' is-aca' : ''}`} />)}
                </span>
                <span className="sp" />
                <span className="prd-tele__avance">{hechas}/{tomas.length} grabadas</span>
                <Button variant="ghost" icon={<Timer size={15} aria-hidden="true" />} onClick={() => setCorre((v) => !v)}
                    onDoubleClick={() => { setSeg(0); setCorre(false); }} title="Doble clic: a cero">{reloj(seg)}</Button>
                <IconButton label="Letra más chica" icon={<Minus size={16} aria-hidden="true" />} onClick={() => setEscala((e) => Math.max(0.6, +(e - 0.1).toFixed(1)))} />
                <IconButton label="Letra más grande" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEscala((e) => Math.min(2.2, +(e + 0.1).toFixed(1)))} />
                <IconButton label="Cerrar" icon={<X size={18} aria-hidden="true" />} onClick={onClose} />
            </header>
            <main className="prd-tele__texto" style={{ '--esc': escala }}>
                {toma ? <p className={toma.grabada ? 'is-ok' : ''}>{(esRico(toma.texto) ? sinEtiquetas(toma.texto) : toma.texto) || 'Esta parte todavía no tiene texto.'}</p> : <p>Escribí el guion para grabarlo.</p>}
            </main>
            {toma?.nota && <aside className="prd-tele__nota">{toma.nota}</aside>}
            <footer className="prd-tele__pie">
                <IconButton label="Anterior" disabled={i === 0} icon={<ChevronLeft size={20} aria-hidden="true" />} onClick={() => setI((x) => Math.max(0, x - 1))} />
                <Button variant={toma?.grabada ? 'secondary' : 'primary'} size="md" icon={<Check size={16} aria-hidden="true" />} onClick={marcar} disabled={!toma}>
                    {toma?.grabada ? 'Grabada · desmarcar' : 'Marcar grabada'}
                </Button>
                <IconButton label="Siguiente" disabled={i >= tomas.length - 1} icon={<ChevronRight size={20} aria-hidden="true" />}
                    onClick={() => setI((x) => Math.min(tomas.length - 1, x + 1))} />
            </footer>
        </div>
    );
}
