// Abrir las herramientas de Marketing (ADR-W462) con el período de la pantalla y, en Etiquetar, un filtro:
// null, 'sinClave' o 'clave:<palabra>'. Siempre se pasan todos los datos: la ventana ya abierta los cambia.
import { abrirVentana } from '../../ventanasStore';

export const AVISO_CAMBIO = 'marketing-cambio';

export const abrirConexionMeta = (rango = null) => abrirVentana('meta-conexion', { desde: rango?.desde || null, hasta: rango?.hasta || null });

export const abrirEtiquetar = (rango = null, filtro = null) => abrirVentana('etiquetar-anuncios',
    { desde: rango?.desde || null, hasta: rango?.hasta || null, filtro });

/** Lo cambiado en una ventana (una clave, un embudo, una sincronización) recarga Marketing si está abierta. */
export const avisarCambio = () => window.dispatchEvent(new CustomEvent(AVISO_CAMBIO));
