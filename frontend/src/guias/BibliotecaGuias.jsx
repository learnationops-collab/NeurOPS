import { useMemo, useState } from 'react';
import { BookOpen, Link2, Pencil, Play } from 'lucide-react';
import { Button, Chip, EmptyState, IconButton, Modal, ModalHeader, Segmented, toast } from '../components/standard';
import { useGuias } from './GuiasContext';
import { ROTULO_ROL } from './roles';
import EquipoGuias from './EquipoGuias';
import './guias.css';

// La biblioteca de guías (Herramientas › Guías, en el lugar del Playbook). Quien edita ve todas, por rol.

// El enlace abre Work en la pantalla del primer paso y arranca la guía (?guia=slug).
export const enlaceGuia = (g) => {
    const url = new URL(g.pasos?.find(p => p.ruta)?.ruta || window.location.pathname, window.location.origin);
    url.searchParams.set('guia', g.slug);
    return url.toString();
};

const copiarEnlace = (g) => {
    navigator.clipboard.writeText(enlaceGuia(g))
        .then(() => toast('Enlace copiado: al abrirlo arranca la guía', 'success'))
        .catch(() => toast('No se pudo copiar el enlace', 'error'));
};

const minutos = (g) => Math.max(1, Math.round((g.pasos || []).reduce((n, p) => n + (p.voz || '').split(/\s+/).length, 0) / 150));

// Plazo de 3 días para verla (ADR-W569).
function vencimiento(g) {
    const dias = Math.ceil((new Date(g.vence) - Date.now()) / 86400000);
    if (dias <= 0) return 'Obligatoria';
    return dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`;
}

function Estado({ g }) {
    const total = (g.pasos || []).length;
    if (!g.pendiente) return <Chip color="var(--ln-success, #1f9d6b)" subtle>Vista</Chip>;
    if (g.vistos > 0) return <Chip color="var(--ln-warning, #c98a14)" subtle>Vas por el paso {Math.min(g.vistos + 1, total)}</Chip>;
    return <Chip color="var(--ln-brand, #c0398f)" subtle>Nueva</Chip>;
}

function TarjetaGuia({ g, reproducir }) {
    const secciones = [...new Set((g.pasos || []).map(p => p.sec).filter(Boolean))];
    const desde = g.pendiente && g.vistos > 0 && g.vistos < g.pasos.length ? g.vistos : 0;
    return (
        <article className="guia-card">
            <div className="guia-card-cuerpo">
                <h3>{g.titulo}</h3>
                {g.descripcion && <p>{g.descripcion}</p>}
                <div className="guia-card-meta">
                    <Estado g={g} />
                    <span>{g.pasos.length} pasos · {minutos(g)} min</span>
                    {g.mia && g.pendiente && g.vence && <span>{vencimiento(g)}</span>}
                </div>
                {secciones.length > 1 && (
                    <div className="guia-card-secs">
                        {secciones.map(s => (
                            <button key={s} type="button" onClick={() => reproducir(g, g.pasos.findIndex(p => p.sec === s))}>{s}</button>
                        ))}
                    </div>
                )}
            </div>
            <div className="guia-card-acc">
                <Button variant="primary" icon={<Play size={14} />} onClick={() => reproducir(g, desde)}>{desde ? 'Seguir' : 'Reproducir'}</Button>
                <Button onClick={() => reproducir(g, desde, { auto: false })}>Leer</Button>
                <IconButton icon={<Link2 size={15} />} label="Copiar enlace" onClick={() => copiarEnlace(g)} />
            </div>
        </article>
    );
}

export default function BibliotecaGuias() {
    const { biblioteca, cerrarGuias, guias, edita, reproducir, abrirEditor } = useGuias();
    const [filtro, setFiltro] = useState('mias');
    const [vista, setVista] = useState('guias'); // guias · equipo (solo quien edita)
    const opciones = useMemo(() => {
        const roles = [...new Set(guias.flatMap(g => g.roles || []))];
        return [{ value: 'mias', label: 'Para vos' }, ...roles.map(r => ({ value: r, label: ROTULO_ROL[r] || r }))];
    }, [guias]);
    if (!biblioteca) return null;
    const equipo = edita && vista === 'equipo';
    const visibles = guias.filter(g => (filtro === 'mias' ? g.mia : (g.roles || []).includes(filtro)));
    return (
        <Modal onClose={cerrarGuias} className={equipo ? 'guias-modal guias-modal--editor' : 'guias-modal'} labelledBy="guias-titulo">
            <ModalHeader titleId="guias-titulo" icon={<BookOpen size={20} />} title="Guías"
                subtitle={equipo ? 'Quién vio cada guía. Tocá una celda para asignarla, quitarla o recordarla.'
                    : 'Se reproducen sobre tu pantalla, con voz. Pausá, saltá de paso o leelas sin sonido.'}
                onClose={cerrarGuias}
                actions={edita ? <Button icon={<Pencil size={14} />} onClick={abrirEditor}>Editar guías</Button> : null}>
                {edita && <Segmented className="guias-vista" label="Vista" value={vista} onChange={setVista}
                    options={[{ value: 'guias', label: 'Guías' }, { value: 'equipo', label: 'Equipo' }]} />}
                {!equipo && opciones.length > 1 && <Segmented size="sm" label="Para quién" value={filtro} options={opciones} onChange={setFiltro} />}
            </ModalHeader>
            {equipo ? <EquipoGuias /> : <div className="guias-lista">
                {visibles.length
                    ? visibles.map(g => <TarjetaGuia key={g.id} g={g} reproducir={reproducir} />)
                    : <EmptyState icon={<BookOpen size={22} />} title="Todavía no hay guías para vos">Cuando haya una nueva, te aparece acá con su número en Toolbox.</EmptyState>}
            </div>}
        </Modal>
    );
}
