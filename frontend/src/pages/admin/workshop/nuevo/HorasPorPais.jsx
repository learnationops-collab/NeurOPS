import { useMemo } from 'react';
import Bandera from '../../../../components/ficha/tabs/confirmacion/Bandera';
import { aCamposLocales, formatearInicio, nombreZona } from '../agendaTaller';
import { PAISES_LANDING, diaEn, diaSemanaEn, horaEn } from './zonas';

/** Los países que comparten hora van juntos: de oeste a este, como un riel de husos. */
const husosDe = (instante) => {
    const porHora = new Map();
    PAISES_LANDING.forEach((p) => {
        const clave = `${diaEn(instante, p.zona)} ${horaEn(instante, p.zona)}`;
        if (!porHora.has(clave)) porHora.set(clave, { clave, dia: diaEn(instante, p.zona), hora: horaEn(instante, p.zona), zona: p.zona, paises: [] });
        porHora.get(clave).paises.push(p);
    });
    return [...porHora.values()].sort((a, b) => a.clave.localeCompare(b.clave));
};

/**
 * La hora del taller en cada país, como la muestra la landing: arriba el día y la hora de quien lo carga, abajo un
 * riel con cada hora distinta y las banderas de los países que la ven. Sin hora cargada, el riel queda en blanco.
 */
const HorasPorPais = ({ inicio }) => {
    // Sin hora, los husos se arman con el momento de ahora: se ve el riel, no las cifras.
    const referencia = useMemo(() => inicio || new Date().toISOString(), [inicio]);
    const husos = husosDe(referencia);
    const local = aCamposLocales(referencia);
    const [dia, hora] = inicio ? formatearInicio(inicio).split(' · ') : [];

    return (
        <div className="nw-horas" data-vacio={inicio ? undefined : '1'}>
            <p className="nw-cuando" aria-live="polite">
                {inicio
                    ? <><b key={dia}>{dia}</b><b key={hora} className="num">{hora}</b><span className="mut">{nombreZona()}</span></>
                    : <span className="mut">Elegí el día y la hora</span>}
            </p>
            <ol className="nw-riel" aria-label="Hora del workshop en cada país">
                {husos.map((h, i) => {
                    const tuya = Boolean(inicio) && h.dia === local.fecha && h.hora === local.hora;
                    const otroDia = inicio && h.dia !== local.fecha ? diaSemanaEn(inicio, h.zona) : null;
                    return (
                        <li key={i} className="nw-huso" data-tuya={tuya ? '1' : undefined} style={{ '--i': i }}
                            aria-label={`${inicio ? h.hora : 'Sin hora'}: ${h.paises.map((p) => p.n).join(', ')}`}>
                            {/* La `key` vuelve a montar la cifra: entra de nuevo cada vez que cambia la hora. */}
                            <span key={inicio ? h.hora : 'vacia'} className="nw-huso-h num" aria-hidden="true">
                                {inicio ? h.hora : '--:--'}
                                {otroDia && <small data-tip="En estos países cae otro día">{otroDia}</small>}
                            </span>
                            <i className="nw-huso-p" aria-hidden="true" />
                            <span className="nw-huso-b" aria-hidden="true">
                                {h.paises.map((p) => <span key={p.c} className="nw-bandera" data-tip={p.n}><Bandera c={p.c} /></span>)}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
};

export default HorasPorPais;
