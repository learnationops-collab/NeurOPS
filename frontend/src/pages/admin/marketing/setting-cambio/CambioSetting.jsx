import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import Variabilidad from '../../../comercial/components/Variabilidad';

const pedirCambio = (desde, hasta, config = {}) =>
    api.get('/marketing/anuncios/setting/cambio', { params: { desde, hasta }, ...config }).then((r) => r.data);

/**
 * Marketing › Setting › Change (ADR-W502): cada cifra de Setting día por día (gasto, resultados de Meta, entrantes,
 * cualificados, costos, agendas, ventas, cash y ROAS) con el mismo sistema que la Variabilidad de Dirección comercial:
 * Barras, Curva o Mapa; las capas Comparar (período o semana anterior), Picos y caídas, Tendencia y Palabras (qué palabra
 * explica cada día). Arriba de cada serie, el total del período o, en las tasas, el promedio diario. Sigue al Filtro.
 */
const CambioSetting = ({ rango, version, recargar }) => {
    const { datos, error } = useDatosCacheados(`mk:cambio-setting:${rango.desde}:${rango.hasta}`,
        (signal) => pedirCambio(rango.desde, rango.hasta, { signal }), { version });
    return (
        <div className="vista sa-cambio">
            <Variabilidad datos={datos} rol="marketing" irA={null} fallo={!!error && !datos} onReintentar={recargar}
                rotuloPersonas="Palabras" />
        </div>
    );
};

export default CambioSetting;
