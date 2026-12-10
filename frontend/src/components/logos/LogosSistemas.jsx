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
