import { useEffect, useState } from 'react';
import { FileText, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Chip, IconButton, Modal, ModalHeader, Skeleton, SkeletonPanel } from '../../../../../components/standard';
import * as apiFz from '../finanzasApi';
import { PASARELAS, dia, nCobros } from './modelo';

/**
 * «Ver CSV» de Procesadores (Mario, 04/12/2026): los archivos subidos, que antes eran un bloque al pie de
 * Diferencias. Primero los del período; borrar una carga saca los cobros que entraron con ella.
 */
const CargasCsv = ({ periodo, onCerrar, onCambio }) => {
    const [datos, setDatos] = useState(null);
    const [borrando, setBorrando] = useState(null);
    const cargar = () => apiFz.getConciliacion(periodo).then(setDatos)
        .catch(() => toast.error('No se pudieron cargar los CSV'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { cargar(); }, []);

    const borrar = async (c) => {
        setBorrando(null);
        try {
            await apiFz.borrarCarga(c.id);
            toast.success(`${c.archivo || 'La carga'}: borrada`);
            await cargar();
            onCambio?.();
        } catch {
            toast.error('No se pudo borrar la carga');
        }
    };

    return (
        <Modal onClose={onCerrar} labelledBy="csv-titulo" className="fz-csv">
            <ModalHeader title="CSV subidos" titleId="csv-titulo" icon={<FileText />} onClose={onCerrar}
                subtitle="Volver a subir el mismo no duplica nada." />
            {!datos ? (
                <Skeleton label="Cargando los CSV…"><SkeletonPanel rows={5} rowHeight={44} /></Skeleton>
            ) : (
                <>
                    <div className="fz-csv-cobertura">
                        {Object.entries(PASARELAS).map(([k, label]) => {
                            const p = datos.pasarelas[k];
                            return (
                                <Chip key={k} subtle color={p?.con_csv ? 'var(--success)' : undefined}>
                                    {label} · {p?.con_csv ? `${nCobros(p.movimientos)} del ${dia(p.desde)} al ${dia(p.hasta)}` : 'sin CSV en el mes'}
                                </Chip>
                            );
                        })}
                    </div>
                    {datos.cargas.length ? (
                        <ul className="fz-csv-lista">
                            {datos.cargas.map((c) => (
                                <li key={c.id} className={c.en_periodo ? '' : 'fz-csv-otra'}>
                                    <span className="fz-csv-nom">
                                        <b title={c.archivo || ''}>{c.archivo || 'Sin nombre'}</b>
                                        <small>{PASARELAS[c.pasarela]} · {c.desde ? `${dia(c.desde)} – ${dia(c.hasta)}` : '—'} · {c.subido_por || 'Alguien'}, {dia(c.subido_at)}</small>
                                    </span>
                                    <span className="fz-csv-n">{nCobros(c.movimientos)}</span>
                                    {borrando === c.id ? (
                                        <span className="fz-csv-borrar">
                                            <Button onClick={() => setBorrando(null)}>No</Button>
                                            <Button variant="dangerSolid" onClick={() => borrar(c)}>Borrar</Button>
                                        </span>
                                    ) : (
                                        <IconButton size="sm" danger icon={<Trash2 />} label={`Borrar ${c.archivo || 'la carga'}`}
                                            onClick={() => setBorrando(c.id)} />
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : <p className="fz-csv-vacio">Todavía no se subió ningún CSV.</p>}
                </>
            )}
        </Modal>
    );
};

export default CargasCsv;
