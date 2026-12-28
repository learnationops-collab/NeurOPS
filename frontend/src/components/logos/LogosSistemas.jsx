import { useId } from 'react';

// Isotipos de los sistemas (kit «Thalamus y Ágora», Mario 10/12/2026): Ágora es el chat del equipo y Thalamus,
// Agendamiento. Quietos: en navegación no se animan. Cada uno trae su versión chica (Ágora ≤32 px, Thalamus ≤48 px:
// trazos más gruesos y figura más grande) y los calados de Ágora usan el mismo gradiente del tile, nunca otro color.
// Reciben `size` como los íconos de lucide, así entran en cualquier lugar donde va un `Icono`.

const useGradienteId = () => `lg${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

function Gradiente({ id, espacio }) {
    return (
        <defs>
            <linearGradient id={id} {...(espacio ? { gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 100, y2: 100 } : { x1: 0, y1: 0, x2: 1, y2: 1 })}>
                <stop offset="0%" stopColor="#FF3FA4" /><stop offset="100%" stopColor="#FF6AD5" />
            </linearGradient>
        </defs>
    );
}

/** Ágora, «la stoa que habla»: burbuja maciza con el frontón y tres columnas calados. */
export function IsoAgora({ size = 20, className = '', titulo = 'Ágora', ...resto }) {
    const id = useGradienteId();
    const g = `url(#${id})`;
    const chico = size <= 32;
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label={titulo} {...resto}>
            <Gradiente id={id} espacio />
            <rect width="100" height="100" rx="26" fill={g} />
            {chico ? (
                <>
                    <path fill="#FFF" d="M26 16 H74 Q84 16 84 26 V62 Q84 72 74 72 H48 L28 86 L31 72 H26 Q16 72 16 62 V26 Q16 16 26 16 Z" />
                    <path fill={g} stroke={g} strokeWidth="2" strokeLinejoin="round" d="M27 35 L50 23 L73 35 Z" />
                    <rect x="29" y="40" width="10" height="24" rx="2" fill={g} />
                    <rect x="45" y="40" width="10" height="24" rx="2" fill={g} />
                    <rect x="61" y="40" width="10" height="24" rx="2" fill={g} />
                </>
            ) : (
                <>
                    <path fill="#FFF" d="M28 18 H72 Q82 18 82 28 V60 Q82 70 72 70 H48 L31 83 L33 70 H28 Q18 70 18 60 V28 Q18 18 28 18 Z" />
                    <path fill={g} stroke={g} strokeWidth="2" strokeLinejoin="round" d="M31 34 L50 25 L69 34 Z" />
                    <rect x="33" y="38" width="8" height="25" rx="1.5" fill={g} />
                    <rect x="46" y="38" width="8" height="25" rx="1.5" fill={g} />
                    <rect x="59" y="38" width="8" height="25" rx="1.5" fill={g} />
                </>
            )}
        </svg>
    );
}

/** Thalamus, «la theta»: abierta arriba (la puerta), el núcleo y los ejes. */
export function IsoThalamus({ size = 20, className = '', titulo = 'Thalamus', ...resto }) {
    const id = useGradienteId();
    const chico = size <= 48;
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label={titulo} {...resto}>
            <Gradiente id={id} />
            <rect width="100" height="100" rx="26" fill={`url(#${id})`} />
            <path d="M58.03 25.27 A26 26 0 1 1 41.97 25.27" fill="none" stroke="#FFF" strokeWidth={chico ? 9 : 6.5} strokeLinecap="round" />
            {chico
                ? <line x1="29" y1="50" x2="71" y2="50" stroke="#FFF" strokeWidth="9" strokeLinecap="round" />
                : (
                    <g stroke="#FFF" strokeWidth="5.5" strokeLinecap="round">
                        <line x1="30" y1="50" x2="44" y2="50" /><line x1="56" y1="50" x2="70" y2="50" />
                    </g>
                )}
            <circle cx="50" cy="50" r={chico ? 9 : 7} fill="#FFF" />
        </svg>
    );
}

/**
 * Toolbox, «la caja que se abre» (kit de logos, sección 11): caja de herramientas maciza con el cierre calado.
 * Quieta en navegación (≤32 px va la versión chica). Con `abierta` (true o false) es la animada de la ventana
 * Toolbox: la tapa sube y salen tres herramientas, círculo → cuadrado → triángulo (herramientasModal.css, .tb-tile).
 */
export function IsoToolbox({ size: pedido = 20, className = '', titulo = 'Toolbox', abierta, ...resto }) {
    const size = Math.max(pedido, 20); // la familia no baja de 20 px
    const id = useGradienteId();
    const g = `url(#${id})`;
    const animada = abierta !== undefined;
    const chico = size <= 32 && !animada;
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" className={`${animada ? 'tb-tile ' : ''}${className}`.trim()}
            data-estado={animada ? (abierta ? 'abierta' : 'cerrada') : undefined} role="img" aria-label={titulo} {...resto}>
            <Gradiente id={id} espacio />
            <rect width="100" height="100" rx="26" fill={g} />
            {chico ? (
                <>
                    <path d="M38 28 V23 Q38 18 43 18 H57 Q62 18 62 23 V28" fill="none" stroke="#FFF" strokeWidth="8" strokeLinecap="round" />
                    <rect x="16" y="28" width="68" height="16" rx="5" fill="#FFF" />
                    <rect x="16" y="48" width="68" height="36" rx="6" fill="#FFF" />
                    <rect x="43" y="53" width="14" height="9" rx="2" fill={g} />
                </>
            ) : (
                <>
                    {animada && (
                        <g fill="#FFF">
                            <circle className="tb-h h1" cx="32" cy="39" r="4.5" />
                            <rect className="tb-h h2" x="45.5" y="34.5" width="9" height="9" rx="1.5" />
                            <path className="tb-h h3" d="M63 44 L73 44 L68 35 Z" stroke="#FFF" strokeWidth="1.5" strokeLinejoin="round" />
                        </g>
                    )}
                    <g className="tb-tapa">
                        <path d="M40 30 V25 Q40 21 44 21 H56 Q60 21 60 25 V30" fill="none" stroke="#FFF" strokeWidth="6" strokeLinecap="round" />
                        <rect x="20" y="30" width="60" height="14" rx="4" fill="#FFF" />
                    </g>
                    <rect x="20" y="47" width="60" height="33" rx="5" fill="#FFF" />
                    <rect x="45" y="51" width="10" height="7" rx="1.5" fill={g} />
                </>
            )}
        </svg>
    );
}

/** Talent, «la gema» (biblioteca de logos, sección 9): quieta, con las tres facetas; ≤32 px va la versión chica. */
export function IsoTalent({ size = 20, className = '', titulo = 'Talent', ...resto }) {
    const id = useGradienteId();
    const g = `url(#${id})`;
    const chico = size <= 32;
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label={titulo} {...resto}>
            <Gradiente id={id} espacio />
            <rect width="100" height="100" rx="26" fill={g} />
            <path d={chico ? 'M20 40 L35 21 H65 L80 40 L50 84 Z' : 'M26 40 L38 25 H62 L74 40 L50 79 Z'} fill="#FFF" stroke="#FFF" strokeWidth="2" strokeLinejoin="round" />
            <g stroke={g} strokeWidth={chico ? 5 : 2.6} fill="none" strokeLinecap="round" strokeLinejoin="round">
                {(chico ? ['M20 40 H80', 'M50 40 V84'] : ['M26 40 H74', 'M38 25 L45 40 L50 79', 'M62 25 L55 40 L50 79']).map((d) => <path key={d} d={d} />)}
            </g>
        </svg>
    );
}

/** Learnito, «nodos que convergen» (sección 2): la versión quieta, el destello en trazo. */
export function IsoLearnito({ size = 20, className = '', titulo = 'Learnito', ...resto }) {
    const id = useGradienteId();
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label={titulo} {...resto}>
            <Gradiente id={id} espacio />
            <rect width="100" height="100" rx="26" fill={`url(#${id})`} />
            <g transform="translate(15 15) scale(.7)" fill="none" stroke="#FFF" strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round">
                <path d="M50 26 Q54.3 45.7 74 50 Q54.3 54.3 50 74 Q45.7 54.3 26 50 Q45.7 45.7 50 26 Z" />
            </g>
        </svg>
    );
}
