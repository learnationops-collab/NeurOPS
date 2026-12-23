// Las cuatro tasas en anillos. Con algo para comparar, un punto marca dónde está eso en el anillo.
import { Delta, fmt } from './Piezas';

const R = 26, C = 2 * Math.PI * R;

function Anillo({ v, c, b, comparando }) {
    const ang = ((b ?? 0) / 100) * 360 - 90;
    return (
        <svg className="md-anillo" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r={R} fill="none" stroke="var(--md-suave)" strokeWidth="7" />
            <circle cx="32" cy="32" r={R} fill="none" stroke={c} strokeWidth="7" strokeLinecap="round"
                strokeDasharray={`${(C * (v ?? 0)) / 100} ${C}`} transform="rotate(-90 32 32)" />
            {comparando && b != null && (
                <circle cx={32 + R * Math.cos((ang * Math.PI) / 180)} cy={32 + R * Math.sin((ang * Math.PI) / 180)} r="4.5"
                    fill="var(--md-cmp)" stroke="var(--md-card)" strokeWidth="2" />
            )}
        </svg>
    );
}

export default function Tasas({ m, base, comparando, etiqueta, onAbrir }) {
    const tb = base?.tasas || {};
    const tasas = [
        { k: 'cualificacion', l: 'Cualificación', c: 'var(--md-cual)', de: (x) => `${fmt(x.cualificados)} de ${fmt(x.entrantes)}`, que: 'entrantes',
            abrir: () => onAbrir('entrantes', { filtro: ['cual'] }) },
        { k: 'apertura', l: 'Apertura', c: 'var(--md-info)', de: (x) => `${fmt(x.aperturas)} de ${fmt(x.entrantes)}`, que: 'entrantes',
            abrir: () => onAbrir('aperturas') },
        { k: 'respuesta', l: 'Respuesta a aperturas', c: 'var(--md-link)', de: (x) => `${fmt(x.apResp)} de ${fmt(x.aperturas)}`, que: 'respondieron',
            abrir: () => onAbrir('aperturas', { filtro: ['resp'] }) },
        { k: 'bienvenidas', l: 'Bienvenidas', c: 'var(--md-bnv)', de: (x) => `${fmt(x.bnvResp)} de ${fmt(x.bnv)}`, que: 'respondieron',
            abrir: () => onAbrir('bienvenidas') },
    ];
    return (
        <section className="md-tasas" aria-label="Tus tasas">
            {tasas.map((t) => {
                const v = m.tasas[t.k], b = tb[t.k];
                return (
                    <button key={t.k} type="button" className="md-card md-tasa" onClick={t.abrir} aria-label={`${t.l}: ${v ?? '—'}%. Ver la lista`}>
                        <Anillo v={v} c={t.c} b={b} comparando={comparando} />
                        <span className="md-rot">{t.l}</span>
                        <span className="md-tasa-v"><b className="num">{v == null ? '—' : `${v}%`}</b><Delta actual={v} base={b} puntos /></span>
                        <small>{t.de(m)} {t.que}{comparando && b != null && <em>{etiqueta}: {b}% · {t.de(base)}</em>}</small>
                    </button>
                );
            })}
        </section>
    );
}
