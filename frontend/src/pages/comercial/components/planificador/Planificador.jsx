import { Target } from 'lucide-react';
import { EsqueletoPanel, FalloCarga } from '../Shared';
import Proyeccion from './Proyeccion';
import Simulacion from './Simulacion';
import usePlanificador from './usePlanificador';
import '../tableroCloser.css';
import './planificador.css';
import './planificadorSim.css';
import './planificadorObjetivos.css';

const Vacio = ({ titulo, texto }) => (
    <section className="panel">
        <div className="vacio-grande">
            <span className="vacio-icono"><Target size={24} /></span>
            <h2 className="t-h2">{titulo}</h2>
            <p className="t-sm mut">{texto}</p>
        </div>
    </section>
);

/**
 * Planificador (sección del dock, solo la dirección comercial; 11/12/2026, ADR-W547). Reemplaza al
 * Simulador, en dos pestañas: **Proyección** (cómo cierra el mes, con lo que ya pasó, la tendencia,
 * las cuotas y las señas) y **Simulación** (los meses que vienen, moviendo palancas). El estado vive
 * acá y no en cada pestaña: cambiar de una a otra no borra nada. Las cuentas están en `modelo.js`;
 * los datos, en `GET /comercial/planificador`.
 */
const Planificador = ({ permitido, tab = 'proyeccion' }) => {
    const p = usePlanificador(permitido);
    if (!permitido) return <Vacio titulo="Sin acceso al Planificador" texto="El Planificador es de la dirección comercial." />;
    if (p.falla) return <FalloCarga texto="No se pudo cargar el Planificador" onReintentar={p.cargar} />;
    if (!p.datos) {
        return (
            <>
                <p className="t-cap mut" aria-hidden="true">Calculando con los últimos seis meses. La primera vez tarda unos segundos.</p>
                <EsqueletoPanel rotulo="Cargando el Planificador…" lineas={8} />
            </>
        );
    }
    if (tab === 'simulacion') {
        return p.sim ? <Simulacion p={p} />
            : <Vacio titulo="Todavía no hay datos para simular" texto="Hace falta al menos un día hábil cerrado en la base elegida." />;
    }
    return p.proy ? <Proyeccion p={p} />
        : <Vacio titulo="Todavía no hay datos para proyectar" texto="Hace falta al menos un día hábil cerrado." />;
};

export default Planificador;
