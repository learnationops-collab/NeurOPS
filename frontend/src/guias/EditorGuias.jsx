import { useEffect, useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import api from '../services/api';
import { Button, Chip, EmptyState, Input, LinkButton, Modal, ModalHeader, Switch, TextArea, toast } from '../components/standard';
import { useGuias } from './GuiasContext';
import { ROLES_GUIA, ROTULO_ROL } from './roles';
import EditorPaso from './EditorPaso';
import AjustesGuia from './AjustesGuia';
import { escenarioDe } from './practica/escenarios';
import './guias.css';

// El editor de guías (dirección comercial, admin, operador). Un retoque no se la vuelve a pedir a quien ya la terminó,
// salvo que se prenda al guardar (ADR-W660).

const PASO_NUEVO = { sec: '', titulo: '', voz: '', ruta: '', abrir: '', objetivo: '' };
const NUEVA = { titulo: 'Guía nueva', descripcion: '', roles: [], activa: true, importancia: 'normal', practica: '', impacto: '', pasos: [{ ...PASO_NUEVO }] };

export default function EditorGuias() {
    const { editor, cerrarEditor, reproducir } = useGuias();
    const [lista, setLista] = useState(null);
    const [borrador, setBorrador] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const [volverAPedir, setVolverAPedir] = useState(false);

    useEffect(() => {
        if (!editor) return;
        api.get('/guias/todas').then(r => {
            setLista(r.data);
            setBorrador(b => b || (r.data[0] ? structuredClone(r.data[0]) : null));
        }).catch(() => setLista([]));
    }, [editor]);
    if (!editor) return null;

    const elegir = (g) => { setVolverAPedir(false); setBorrador(structuredClone(g)); };
    const esperas = escenarioDe(borrador)?.esperas;
    const set = (cambio) => setBorrador(b => ({ ...b, ...cambio }));
    const setPaso = (n, paso) => set({ pasos: borrador.pasos.map((p, k) => (k === n ? paso : p)) });
    const mover = (n, d) => {
        const pasos = [...borrador.pasos];
        [pasos[n], pasos[n + d]] = [pasos[n + d], pasos[n]];
        set({ pasos });
    };
    const alternarRol = (r) => set({ roles: borrador.roles.includes(r) ? borrador.roles.filter(x => x !== r) : [...borrador.roles, r] });

    const guardar = async () => {
        setGuardando(true);
        try {
            const r = borrador.id ? await api.put(`/guias/${borrador.id}`, { ...borrador, volver_a_pedir: volverAPedir }) : await api.post('/guias', borrador);
            elegir(r.data);
            setLista(l => (borrador.id ? l.map(g => (g.id === r.data.id ? r.data : g)) : [...l, r.data]));
            toast('Guía guardada', 'success');
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo guardar la guía', 'error');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal onClose={cerrarEditor} className="guias-modal guias-modal--editor" labelledBy="guias-ed-titulo">
            <ModalHeader titleId="guias-ed-titulo" icon={<BookOpen size={20} />} title="Editar guías"
                subtitle="Un paso: lo que dice la voz y el botón que se resalta."
                onClose={cerrarEditor} />
            <div className="guia-ed">
                <nav className="guia-ed-lista" aria-label="Guías">
                    {(lista || []).map(g => (
                        <button key={g.id} type="button" className={borrador?.id === g.id ? 'on' : undefined}
                            onClick={() => elegir(g)}>
                            {g.titulo}{!g.activa && <small> · archivada</small>}
                        </button>
                    ))}
                    <LinkButton icon={<Plus size={14} />} onClick={() => elegir(NUEVA)}>Guía nueva</LinkButton>
                </nav>
                {!borrador ? (
                    <EmptyState icon={<BookOpen size={22} />} title={lista ? 'No hay guías' : 'Cargando…'}>Creá la primera con «Guía nueva».</EmptyState>
                ) : (
                    <div className="guia-ed-form">
                        <div className="guia-ed-fila">
                            <Input aria-label="Título" value={borrador.titulo} onChange={e => set({ titulo: e.target.value })} />
                            <span className="guia-ed-activa"><Switch label="Activa" checked={borrador.activa} onChange={v => set({ activa: v })} />Activa</span>
                        </div>
                        <TextArea placeholder="Para qué sirve, en una línea" value={borrador.descripcion || ''} onChange={e => set({ descripcion: e.target.value })} />
                        <div className="guia-ed-roles">
                            <span>La ven</span>
                            {ROLES_GUIA.map(r => (
                                <Chip key={r} as="button" aria-pressed={borrador.roles.includes(r)} subtle={!borrador.roles.includes(r)}
                                    color={borrador.roles.includes(r) ? 'var(--ln-brand-2, #2b2f6b)' : undefined}
                                    onClick={() => alternarRol(r)}>{ROTULO_ROL[r]}</Chip>
                            ))}
                            {!borrador.roles.length && <small>Sin roles: la ven todos.</small>}
                        </div>
                        <AjustesGuia guia={borrador} onChange={set} />
                        {borrador.pasos.map((p, n) => (
                            <EditorPaso key={n} paso={p} n={n} total={borrador.pasos.length} esperas={esperas}
                                onChange={paso => setPaso(n, paso)} onMover={d => mover(n, d)}
                                onBorrar={() => set({ pasos: borrador.pasos.filter((_, k) => k !== n) })}
                                onProbar={() => reproducir(borrador, n, { prueba: true })} />
                        ))}
                        <div className="guia-ed-pie">
                            <LinkButton icon={<Plus size={14} />} onClick={() => set({ pasos: [...borrador.pasos, { ...PASO_NUEVO, sec: borrador.pasos.at(-1)?.sec || '' }] })}>Agregar paso</LinkButton>
                            <span className="guia-sp" />
                            {borrador.id && <span className="guia-ed-activa"><Switch label="Volver a pedírsela a quien ya la terminó" checked={volverAPedir} onChange={setVolverAPedir} />Volver a pedírsela a quien ya la terminó</span>}
                            <Button variant="primary" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
                        </div>
                    </div>
                )}
            </div>
        </Modal>
    );
}
