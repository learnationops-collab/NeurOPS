// Cómo se dice el estado y el plazo de una guía (ADR-W658): lo comparten el aviso al entrar, la biblioteca y Equipo.
const DIA = 86400000;
export const DIAS = { critica: 3, normal: 7 };
const VERDE = 'var(--ln-success, #1f9d6b)', AMBAR = 'var(--ln-warning, #c98a14)', MARCA = 'var(--ln-brand, #c0398f)';

const diasPara = (iso) => Math.ceil((new Date(iso) - Date.now()) / DIA);
export const dentroDe = (iso) => (diasPara(iso) <= 1 ? 'menos de un día' : `${diasPara(iso)} días`);

/** El plazo de una guía mía pendiente, con lo que pasa al vencer; '' si no corre ninguno. */
export function plazoDe(g) {
    if (!g.mia || !g.pendiente || !g.vence) return '';
    if (diasPara(g.vence) <= 0) return g.importancia === 'critica' ? 'Obligatoria: ya venció el plazo' : 'Ya venció el plazo';
    return `Vence en ${dentroDe(g.vence)}${g.importancia === 'critica' ? '; después se abre sola' : ''}`;
}
/** Lo mismo, corto, para la tarjeta de la biblioteca. */
export function vencimiento(g) {
    if (!g.mia || !g.pendiente || !g.vence) return '';
    if (diasPara(g.vence) <= 0) return g.importancia === 'critica' ? 'Obligatoria' : 'Venció';
    return `Vence en ${dentroDe(g.vence)}`;
}

/** `estado`, como lo manda el servidor (guias.estado_de) → lo que se lee y su color. */
export function estadoDe(g) {
    if (g.estado === 'vista') return { texto: 'Vista', color: VERDE };
    if (g.estado === 'aprobada') return { texto: 'Aprobada', color: VERDE };
    if (g.estado === 'aprobada_ayuda') return { texto: 'Aprobada con ayuda', color: VERDE };
    if (g.estado === 'practicando') return { texto: `Practicando ${g.misiones.length} de ${g.misiones_total}`, color: AMBAR };
    if (g.vistos > 0) return { texto: `Vas por el paso ${Math.min(g.vistos + 1, g.pasos.length)}`, color: AMBAR };
    return { texto: 'Nueva', color: MARCA };
}
