import { Navigate, useParams } from 'react-router-dom';

// La página de reservas vieja (`/book/<evento>`) se retiró el 30/12/2026: sus links abren la agenda de
// Thalamus que la reemplaza. Lo que no se reconoce va a la general.
const SESION = '/agendas-v2/agenda';
const GENERAL = `${SESION}/youtube/youtube?o=vsl`;
const DESTINOS = {
    vsl: GENERAL,
    workshop: `${SESION}/workshop/sesion-de-aceleracion`,
    elias: `${SESION}/st/sesion-de-aceleracion?o=elias`,
};

const LinkViejoDeReserva = () => {
    const { event_slug: evento = '' } = useParams();
    return <Navigate to={DESTINOS[evento.toLowerCase()] || GENERAL} replace />;
};

export default LinkViejoDeReserva;
