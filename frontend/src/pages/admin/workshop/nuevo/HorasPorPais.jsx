import Bandera from '../../../../components/ficha/tabs/confirmacion/Bandera';
import { aCamposLocales } from '../agendaTaller';
import { PAISES_LANDING, diaEn, diaSemanaEn, horaEn } from './zonas';

/** La hora del taller en cada país, como la muestra la landing. Sin hora cargada, los países quedan en blanco. */
const HorasPorPais = ({ inicio }) => {
    const diaLocal = aCamposLocales(inicio).fecha;

    return (
        <ul className="nw-paises" aria-label="Hora del workshop en cada país">
            {PAISES_LANDING.map((p, i) => {
                const hora = inicio ? horaEn(inicio, p.zona) : '––:––';
                const otroDia = inicio && diaEn(inicio, p.zona) !== diaLocal ? diaSemanaEn(inicio, p.zona) : null;
                return (
                    <li key={p.c} className="nw-pais" data-vacio={inicio ? undefined : '1'}>
                        <span className="nw-pais-cab"><Bandera c={p.c} /><span className="nw-pais-n trunc">{p.n}</span></span>
                        {/* La `key` vuelve a montar la cifra: entra de nuevo cada vez que cambia la hora. */}
                        <span key={hora} className="nw-pais-h num" style={{ animationDelay: `${i * 20}ms` }}>
                            {hora}{otroDia && <small data-tip="En este país cae otro día">{otroDia}</small>}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
};

export default HorasPorPais;
