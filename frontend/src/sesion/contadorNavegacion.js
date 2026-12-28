// El contador general de navegación (ADR-W686): suma una apertura de la sección o la herramienta, por día y rol,
// sin guardar quién fue. Si falla no se avisa: contar nunca molesta a quien trabaja.
import api from '../services/api';

const REPETIDA_MS = 60000;
let ultima = { clave: '', en: 0 };

const contar = (espacio, seccion) => {
    if (!seccion) return;
    const clave = `${espacio}|${seccion}`;
    // Volver a montar la misma pantalla no es otra apertura.
    if (clave === ultima.clave && Date.now() - ultima.en < REPETIDA_MS) return;
    ultima = { clave, en: Date.now() };
    api.post('/navegacion', { espacio, seccion }, { skipBugReport: true })
        ?.catch?.((e) => console.warn('Contador de navegación:', e?.message));
};

export const contarSeccion = (seccion) => contar(window.location.pathname.replace(/\/+$/, '') || '/inicio', seccion);
export const contarHerramienta = (clave) => contar('herramienta', clave);
