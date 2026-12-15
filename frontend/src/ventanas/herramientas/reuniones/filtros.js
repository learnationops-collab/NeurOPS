// Los filtros de Reuniones se aplican al momento sobre la lista que ya llegó (sin pedir de nuevo).

export const ESTADOS_FILTRO = [
    { value: '', label: 'Cualquier estado' },
    { value: 'revisar', label: 'Propuestas por revisar' },
    { value: 'abiertas', label: 'Con tareas abiertas' },
    { value: 'trabadas', label: 'Vencidas o sin dueño' },
    { value: 'preguntas', label: 'Con preguntas sin responder' },
    { value: 'hecho', label: 'Todo hecho' },
    { value: 'error', label: 'Learnito no pudo leerla' },
];

export const ESTADO_TAREA = {
    sin_aceptar: { t: 'Sin aceptar', c: 'var(--ln-brand)' },
    por_definir: { t: 'Por definir', c: 'var(--ln-brand)' },
    abierta: { t: 'Abierta', c: 'var(--ln-warning)' },
    hecha: { t: 'Hecha', c: 'var(--ln-success)' },
    vencida: { t: 'Vencida', c: 'var(--ln-danger)' },
    en_espera: { t: 'En espera', c: 'var(--ln-text-faint)' },
    no_es_mia: { t: 'No es mía', c: 'var(--ln-danger)' },
    sin_crear: { t: 'Sin dueño', c: 'var(--ln-danger)' },
    propuesta: { t: 'Propuesta', c: 'var(--ln-info)' },
    descartada: { t: 'Descartada', c: 'var(--ln-text-faint)' },
    eliminada: { t: 'Eliminada', c: 'var(--ln-text-faint)' },
};

export const ESTADO_PREGUNTA = {
    abierta: { t: 'Sin responder', c: 'var(--ln-warning)' },
    respondida: { t: 'Respondida', c: 'var(--ln-success)' },
    proxima: { t: 'A la próxima reunión', c: 'var(--ln-brand)' },
};

export const TIPO_PREGUNTA = { dueno: 'Sin dueño', aclarar: 'Para aclarar', colgado: 'Quedó colgado' };

export function pasa(r, f) {
    const c = r.cuentas || {};
    if (f.serie === 'looms' && r.origen !== 'loom') return false;
    if (f.serie && f.serie !== 'looms' && r.serie !== f.serie) return false;
    if (f.persona && !(r.gente || []).includes(f.persona)) return false;
    if (f.estado === 'revisar' && !c.propuestas) return false;
    if (f.estado === 'abiertas' && !c.abiertas) return false;
    if (f.estado === 'trabadas' && !c.vencidas && !c.sin_dueno) return false;
    if (f.estado === 'preguntas' && !c.preguntas) return false;
    if (f.estado === 'hecho' && (c.abiertas || c.preguntas || !c.tareas)) return false;
    if (f.estado === 'error' && r.estado !== 'error') return false;
    const q = (f.q || '').trim().toLowerCase();
    return !q || `${r.titulo} ${r.serie || ''} ${r.resumen || ''}`.toLowerCase().includes(q);
}

export const fechaCorta = (iso) => (iso ? new Date(iso).toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '');
export const diaCorto = (ymd) => (ymd ? new Date(`${ymd}T12:00:00`).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : '');
