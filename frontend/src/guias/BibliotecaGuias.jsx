import { useMemo, useState } from 'react';
import { BookOpen, Link2, Pencil, Play } from 'lucide-react';
import { Button, Chip, EmptyState, IconButton, Modal, ModalHeader, Segmented, toast } from '../components/standard';
import { useGuias } from './GuiasContext';
import { ROTULO_ROL } from './roles';
import EquipoGuias from './EquipoGuias';
import { estadoDe, vencimiento } from './estados';
import { escenarioDe } from './practica/escenarios';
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

function Estado({ g }) {
    const { texto, color } = estadoDe(g);
    return <Chip color={color} subtle>{texto}</Chip>;
}
const accion = (g, desde) => {
    if (!g.practica) return desde ? 'Seguir' : 'Reproducir';
    return !g.pendiente ? 'Repasar' : g.estado === 'practicando' ? 'Seguir' : escenarioDe(g)?.enVivo ? 'Empezar' : 'Practicar';
};

function TarjetaGuia({ g, reproducir }) {
    const secciones = [...new Set((g.pasos || []).map(p => p.sec).filter(Boolean))];
    const desde = !g.practica && g.pendiente && g.vistos > 0 && g.vistos < g.pasos.length ? g.vistos : 0;
    return (
        <article className="guia-card">
            <div className="guia-card-cuerpo">
                <h3>{g.titulo}</h3>
                {g.descripcion && <p>{g.descripcion}</p>}
                <div className="guia-card-meta">
                    <Estado g={g} />
                    <span>{escenarioDe(g)?.enVivo ? `${g.misiones_total} partes, en tu cuenta` : g.practica ? `${g.misiones_total} ${g.misiones_total === 1 ? 'misión' : 'misiones'} y una evaluación` : `${g.pasos.length} pasos · ${minutos(g)} min`}</span>
                    {vencimiento(g) && <span>{vencimiento(g)}</span>}
                </div>
                {secciones.length > 1 && (
                    <div className="guia-card-secs">
                        {secciones.map(s => (
                            <button key={s} type="button" onClick={() => reproducir(g, g.pasos.findIndex(p => p.sec === s), { directo: true })}>{s}</button>
                        ))}
                    </div>
                )}
            </div>
            <div className="guia-card-acc">
                <Button variant="primary" icon={<Play size={14} />} onClick={() => reproducir(g, desde)}>{accion(g, desde)}</Button>
                {!g.practica && <Button onClick={() => reproducir(g, desde, { auto: false })}>Leer</Button>}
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
                subtitle={equipo ? 'Tocá una guía para ver si se usa, o una celda para asignarla, quitarla o recordarla.'
                    : 'Se abren sobre tu pantalla, con voz. Algunas se practican con leads de ejemplo y se evalúan.'}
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
