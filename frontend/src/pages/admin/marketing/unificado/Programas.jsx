import ProgramasSegmentos from '../../../programas/ProgramasSegmentos';
import { abrirEtiquetar } from '../../../../ventanas/herramientas/marketing/abrir';

/** Marketing › Resumen › Programas y segmentos (ADR-W692): qué deja cada programa y cada segmento en el período. */
const Programas = ({ rango, version, tablero }) => (
    <ProgramasSegmentos periodo={rango} version={version} moneda={tablero.datos?.moneda} onEtiquetar={() => abrirEtiquetar(rango)} />
);

export default Programas;
