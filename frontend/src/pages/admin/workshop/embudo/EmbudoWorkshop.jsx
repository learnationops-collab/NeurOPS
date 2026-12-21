import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus } from 'lucide-react';
import { Button, EmptyState, Segmented, Select, Skeleton, SkeletonPanel, toast } from '../../../../components/standard';
import CalendarioEmbudo from './CalendarioEmbudo';
import PopoverMensaje from './PopoverMensaje';
import ModalNuevo from './ModalNuevo';
import { activarMensaje, borrarMensaje, crearMensaje, diaLargo, editarMensaje, guardarComoPlantilla, pedirEmbudo } from './embudoApi';
import './embudo.css';

/**
 * Marketing › Workshop › Funnel (ADR-W615): la semana de mensajes del taller como un Google Calendar. En verde lo que
 * pega Dari en el grupo, en azul lo que sale solo; los dos a la misma hora van en un bloque partido. Se arrastra para
 * mover, un clic en un hueco o «Nuevo» crea, y «Guardar como plantilla» lo deja como el estándar de los próximos.
 */
const error = (e, defecto) => e?.response?.data?.message || defecto;

export default function EmbudoWorkshop({ slot }) {
    const [eventoId, setEventoId] = useState(null);
    const [talleres, setTalleres] = useState(null);
    const [semana, setSemana] = useState(null);
    const [vista, setVista] = useState('semana');
    const [diaSolo, setDiaSolo] = useState(0);
    const [sel, setSel] = useState(null);           // { key, rect }
    const [nuevo, setNuevo] = useState(null);       // { dia, minuto }
    const [ocupado, setOcupado] = useState(false);

    useEffect(() => {
        const ctrl = new AbortController();
        pedirEmbudo(eventoId, ctrl.signal)
            .then((r) => { setTalleres(r.talleres); setSemana(r.semana); })
            .catch((e) => { if (e?.name !== 'CanceledError') { toast(error(e, 'No se pudo cargar el embudo'), 'error'); setTalleres((t) => t || []); } });
        return () => ctrl.abort();
    }, [eventoId]);

    const evento = semana?.taller.id;
    const hacer = useCallback(async (fn, ok) => {
        setOcupado(true);
        try {
            const r = await fn();
            if (r?.semana) setSemana(r.semana);
            if (ok) toast(ok, 'success');
            return r;
        } catch (e) {
            toast(error(e, 'No se pudo guardar'), 'error');
            return null;
        } finally { setOcupado(false); }
    }, []);

    const mover = useCallback((bloque, dia, minuto) => {
        setSel(null);
        // Se ve al instante; si el servidor no acepta, vuelve lo que tiene.
        setSemana((s) => ({ ...s, items: s.items.map((i) => (bloque.items.some((b) => b.id === i.id) ? { ...i, dia, minuto } : i)) }));
        hacer(async () => {
            let r = null;
            for (const it of bloque.items) r = await editarMensaje(evento, it.id, { dia, minuto });
            return r;
        }).then((r) => { if (!r) pedirEmbudo(evento).then((x) => setSemana(x.semana)); });
    }, [evento, hacer]);

    const elegir = useCallback((bloque, rect) => setSel((s) => (s?.key === bloque.key ? null : { key: bloque.key, rect })), []);
    const cerrar = useCallback(() => setSel(null), []);
    const abrirNuevo = useCallback((dia, minuto) => { setSel(null); setNuevo({ dia, minuto }); }, []);

    const crear = async (f) => {
        const r = await crearMensaje(evento, { ...f, titulo: f.titulo.trim() });
        setSemana(r.semana);
        setNuevo(null);
        toast(f.tipo === 'auto' && f.a_quien === 'todos' ? 'Plantilla mandada a Meta: queda en revisión' : 'Mensaje creado', 'success');
    };

    const guardarPlantilla = () => hacer(() => guardarComoPlantilla(evento), 'Guardado como plantilla: los próximos talleres arrancan con esta semana');

    const controles = (
        <div className="emb-controles">
            {talleres?.length > 0 && (
                <Select size="sm" value={evento ? String(evento) : ''} label="Taller" onChange={(v) => { setSel(null); setEventoId(Number(v)); }}
                    options={talleres.map((t) => ({ value: String(t.id), label: `Taller ${diaLargo(t.fecha)}` }))} />
            )}
            <Segmented size="sm" value={vista} label="Vista del calendario" onChange={(v) => { setSel(null); setVista(v); }}
                options={[{ value: 'semana', label: 'Semana' }, { value: 'dia', label: 'Día' }]} />
            <Button size="sm" disabled={!semana || ocupado} onClick={guardarPlantilla}>Guardar como plantilla</Button>
            <Button size="sm" variant="primary" icon={<Plus aria-hidden="true" />} disabled={!semana} onClick={() => abrirNuevo(0, 13 * 60)}>Nuevo</Button>
        </div>
    );

    if (talleres && !semana) {
        return <EmptyState title="No hay talleres próximos">Creá uno en «New Workshop» y su semana aparece acá.</EmptyState>;
    }
    const dias = semana ? (vista === 'semana' ? semana.dias : semana.dias.filter((d) => d.dia === diaSolo)) : [];
    const bloque = sel && semana ? (() => {
        const [dia, minuto] = sel.key.split('|').map(Number);
        const items = semana.items.filter((i) => i.dia === dia && i.minuto === minuto);
        return items.length ? { key: sel.key, dia, minuto, items } : null;
    })() : null;

    return (
        <div className="emb">
            {slot ? createPortal(controles, slot) : controles}
            <div className="emb-leyenda">
                <span><i className="emb-l emb-l--dari" />Para Dari: lo pega en el grupo</span>
                <span><i className="emb-l emb-l--auto" />Automático: sale solo</span>
                <span><i className="emb-l emb-l--ambos" />Los dos a la misma hora</span>
                <span><i className="emb-l emb-l--meta" />Plantilla de Meta (el color es su estado)</span>
                {semana && !semana.meta_ok && <span className="emb-aviso">Meta no respondió: el estado de las plantillas no se ve ahora</span>}
                {semana && !semana.activo && <span className="emb-aviso">Los automáticos de este taller no están activos: se activan en la herramienta del broadcast</span>}
            </div>
            {semana ? (
                <CalendarioEmbudo semana={semana} dias={dias} seleccion={sel?.key} onElegir={elegir} onMover={mover} onNuevo={abrirNuevo}
                    onDia={(d) => { setSel(null); setDiaSolo(d); setVista((v) => (v === 'dia' ? 'semana' : 'dia')); }} />
            ) : (
                <Skeleton label="Cargando la semana del taller…"><SkeletonPanel rows={10} rowHeight={48} /></Skeleton>
            )}
            {bloque && (
                <PopoverMensaje key={sel.key} bloque={bloque} rect={sel.rect} semana={semana} ocupado={ocupado} onCerrar={cerrar}
                    onGuardar={(it, cambios) => hacer(() => editarMensaje(evento, it.id, cambios), 'Guardado')}
                    onBorrar={(it) => hacer(() => borrarMensaje(evento, it.id), 'Borrado').then(cerrar)}
                    onActivar={(it) => hacer(() => activarMensaje(evento, it.id), 'Activado: sale a su hora')} />
            )}
            {nuevo && semana && <ModalNuevo semana={semana} inicial={nuevo} onCerrar={() => setNuevo(null)} onCrear={crear} />}
        </div>
    );
}
