// El riel del protocolo: cuántas personas hay en cada etapa. Tocar una filtra la lista; tocarla de nuevo muestra todas.
// «Para hoy» va primero: es la bandeja que hay que bajar.
import { ETAPAS, PARA_HOY, ayudaDe } from './modelo';

export default function Riel({ casos, etapa, onEtapa }) {
    const cuenta = { toca: 0 };
    casos.forEach((c) => { cuenta[c.etapa] = (cuenta[c.etapa] || 0) + 1; if (c.toca) cuenta.toca += 1; });
    const max = Math.max(1, ...ETAPAS.map((e) => cuenta[e.id] || 0));
    const pasos = [PARA_HOY, ...ETAPAS.filter((e) => e.id !== 'salio' || cuenta.salio)];
    return (
        <nav className="pt-riel" aria-label="Etapas del protocolo">
            {pasos.map((e, i) => {
                const n = cuenta[e.id] || 0, activa = etapa === e.id;
                return (
                    <button key={e.id} type="button" className={'pt-paso' + (e.id === 'toca' ? ' pt-paso--hoy' : '') + (n ? '' : ' pt-paso--cero')}
                        style={{ '--c': e.color, '--d': i * 40 + 'ms', '--w': (e.id === 'toca' ? (n ? 1 : 0) : n / max) }}
                        aria-pressed={activa} data-tip={`${e.label}|${ayudaDe(e.id)}`} onClick={() => onEtapa(activa ? 'todas' : e.id)}>
                        <span className="pt-paso-ico" aria-hidden="true"><e.Icono size={15} /></span>
                        <b className="num" key={n}>{n}</b>
                        <span className="pt-paso-n">{e.label}</span>
                        <i className="pt-paso-barra" aria-hidden="true" />
                    </button>
                );
            })}
        </nav>
    );
}
