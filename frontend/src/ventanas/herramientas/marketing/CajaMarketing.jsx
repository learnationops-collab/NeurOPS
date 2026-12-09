import { diaLocal } from '../../../pages/admin/marketing/anuncios/metricas';
import { pedirTablero } from '../../../pages/admin/marketing/anuncios/marketingApi';
import { useDatosCacheados } from '../../../services/cacheDeVistas';
import '../../../pages/comercial/comercial.css';
import '../../../components/dashboard/pareja.css';
import '../../../pages/admin/marketing/anuncios/anuncios.css';
import './marketingVentana.css';

/**
 * Lo común a las herramientas de Marketing en ventana (ADR-W462): el `.dc-shell` donde viven los estilos de
 * Marketing, el período (el de la pantalla que la abrió o, desde Herramientas, este mes) y el tablero de ese
 * período, que da los leads de cada palabra clave, la moneda y las cuentas de Meta.
 */

const corto = (iso) => iso.split('-').reverse().slice(0, 2).join('/');

export const periodoDe = (item) => {
    if (item?.desde && item?.hasta) return { desde: item.desde, hasta: item.hasta, propio: false };
    const hoy = new Date();
    return { desde: diaLocal(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: diaLocal(hoy), propio: true };
};

export const useTableroDe = ({ desde, hasta }, version = 0) => useDatosCacheados(`mk:tablero-ventana:${desde}:${hasta}`,
    (signal) => pedirTablero(desde, hasta, { signal }), { version }).datos;

export const textoPeriodo = ({ desde, hasta, propio }) => `${propio ? 'Este mes' : 'El período de la pantalla'}: ${corto(desde)} al ${corto(hasta)}`;

const CajaMarketing = ({ children }) => (
    <div className="dc-shell dc-shell--embebido mk-espacio mk-ventana">{children}</div>
);

export default CajaMarketing;
