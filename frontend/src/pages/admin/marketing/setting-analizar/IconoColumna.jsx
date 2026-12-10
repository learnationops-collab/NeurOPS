/**
 * El ícono de una columna de Palabras clave (Mario, 10/12/2026): una ficha en el color de la cifra, con una insignia chica
 * cuando hace falta ($ en los costos, la corona en los cualificados). Va en el encabezado y en el selector de columnas.
 */
const IconoColumna = ({ x, chico = false }) => {
    const { Icono, Insignia } = x;
    return (
        <span className={`sa-ic${chico ? ' sa-ic--chico' : ''}`} style={{ '--t': `var(--${x.tono || 'info'})` }} aria-hidden="true">
            {Icono && <Icono size={chico ? 13 : 16} strokeWidth={2.2} />}
            {Insignia && <span className="sa-ic-ins"><Insignia size={chico ? 7 : 9} strokeWidth={3.2} /></span>}
        </span>
    );
};

export default IconoColumna;
