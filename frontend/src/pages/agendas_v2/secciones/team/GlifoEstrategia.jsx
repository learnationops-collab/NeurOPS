// Cómo reparte una estrategia, en un dibujo que se mueve: llenar una agenda y después la otra, todos los horarios
// a la vista, o los leads que se dividen por porcentaje. Se mueve al elegirla y al pasar el mouse por la tarjeta.

const puntos = [0, 1, 2, 3, 4];

export default function GlifoEstrategia({ k, colores }) {
    const [a, b = 'var(--text-muted)'] = colores;
    return (
        <svg key={k} className={'gl gl--' + k} viewBox="0 0 52 36" width="52" height="36" aria-hidden="true" style={{ '--a': a || 'var(--brand-secondary)', '--b': b }}>
            {k === 'llenar' && [0, 1].map(i => (
                <g key={i}>
                    <rect className="gl-caja" x={5 + i * 24} y="4" width="18" height="28" rx="5" />
                    <rect className={'gl-lleno gl-lleno--' + i} x={7.5 + i * 24} y="6.5" width="13" height="23" rx="3" />
                </g>
            ))}
            {k === 'horario' && puntos.concat(5, 6, 7).map(i => (
                <rect key={i} className="gl-hora" x={4 + (i % 4) * 11.5} y={6 + Math.floor(i / 4) * 13} width="9" height="10" rx="3" style={{ '--i': i, fill: [0, 1, 3, 6].includes(i) ? 'var(--a)' : 'var(--b)' }} />
            ))}
            {k === 'repartir' && (
                <>
                    <path className="gl-via" d="M4 18H16C24 18 24 9 32 9H48M16 18C24 18 24 27 32 27H48" />
                    {puntos.map(i => <circle key={i} className={'gl-lead gl-lead--' + (i % 5 === 2 || i === 4 ? 'b' : 'a')} r="3" style={{ '--i': i }} />)}
                </>
            )}
        </svg>
    );
}
