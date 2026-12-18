// Mis datos del setter (ADR-W601): su dashboard y el historial de su reporte en una sola pantalla. Todo sale de sus
// conversaciones del Inbox y de sus agendas, para el período del Filtro; cada número abre la lista que lo suma.
// Comparar pone al lado el período anterior, otro setter o el promedio del equipo. Ver `calculos.js`.
import { useMemo, useState } from 'react';
import { EmptyState, Skeleton, SkeletonPanel, Tooltip } from '../../../components/standard';
import { Comparar, FILTRO_VACIO, Filtro } from './Controles';
import DiaADia from './DiaADia';
import ListaModal from './ListaModal';
import { Despues, Entrantes, PorCanal, Seguimientos } from './Paneles';
import PorPais from './PorPais';
import Recorrido from './Recorrido';
import Tasas from './Tasas';
import TuMes from './TuMes';
import { diasEntre, medidas, porGrupo, rangoDe, textoRango } from './calculos';
import useMisDatos from './useMisDatos';
import './misDatos.css';

function etiquetaDe(cmp) {
    if (!cmp) return '';
    if (cmp.con === 'anterior') return 'el período anterior';
    if (cmp.con === 'equipo') return 'el promedio del equipo';
    return cmp.nombre || 'otro setter';
}

const Esqueleto = () => (
    <Skeleton label="Cargando tus datos…">
        <div className="md">
            <SkeletonPanel className="md-card" rows={4} rowHeight={60} />
            <SkeletonPanel className="md-card" rows={3} rowHeight={44} step={1} />
        </div>
    </Skeleton>
);

export default function MisDatos() {
    const [filtro, setFiltro] = useState(FILTRO_VACIO);
    const [elegido, setElegido] = useState(null);
    const [abierta, setAbierta] = useState(null);
    const { desde, hasta } = rangoDe(filtro.periodo, filtro.desde, filtro.hasta);
    // Sin nada elegido en Comparar, las diferencias son contra el período anterior.
    const { datos, agregado, cargando, error, cmp } = useMisDatos(desde, hasta, elegido || 'anterior');
    const canal = filtro.canal;
    const comparando = !!elegido && !!cmp && cmp.con === elegido;

    const dias = useMemo(() => (datos ? diasEntre(datos.desde, datos.hasta) : []), [datos]);
    const diasBase = useMemo(() => (cmp ? diasEntre(cmp.desde, cmp.hasta) : []), [cmp]);
    const m = useMemo(() => (agregado ? medidas(agregado, canal) : null), [agregado, canal]);
    const base = useMemo(() => {
        if (!cmp) return null;
        const p = cmp.personas || 1;
        const g = porGrupo(cmp.agregado, 'entrantes', canal);
        Object.keys(g).forEach((k) => { g[k] /= p; });
        return { ...medidas(cmp.agregado, canal, p), grupos: { entrantes: g } };
    }, [cmp, canal]);

    if (error && !datos) return <EmptyState title="No se pudieron cargar tus datos">{error}</EmptyState>;
    if (!datos || !m) return <Esqueleto />;

    const etiqueta = etiquetaDe(cmp);
    const abrir = (lista, opts = {}) => setAbierta({ lista, opts });
    const comunes = { base, comparando, etiqueta, onAbrir: abrir };
    const texto = textoRango(datos.desde, datos.hasta);

    return (
        <div className={`md${cargando ? ' md-cargando' : ''}`}>
            <Tooltip />
            <header className="md-cab">
                <p className="md-cab-t">
                    <span><b>{texto[0].toUpperCase() + texto.slice(1)}</b>{canal && ` · solo ${canal}`} · todo sale de tus conversaciones del Inbox</span>
                    {comparando && (
                        <span className="md-chip-cmp">Comparando con {etiqueta}
                            <button type="button" aria-label="Dejar de comparar" onClick={() => setElegido(null)}>✕</button>
                        </span>
                    )}
                </p>
                <div className="md-controles">
                    <Filtro filtro={filtro} onCambiar={setFiltro} ag={agregado} desde={datos.desde} hasta={datos.hasta} />
                    <Comparar valor={elegido} setters={datos.setters || []} onElegir={setElegido} />
                </div>
            </header>

            <Recorrido m={m} comision={datos.comision} {...comunes} />
            <Tasas m={m} {...comunes} />

            <div className="md-g2">
                <DiaADia ag={agregado} agBase={cmp?.agregado} personas={cmp?.personas || 1} dias={dias} diasBase={diasBase} canal={canal}
                    comparando={comparando} etiqueta={etiqueta} onAbrir={abrir} />
                <TuMes ag={agregado} dias={dias} canal={canal} wins={datos.wins} onAbrir={abrir} />
            </div>

            <div className="md-g2b">
                <Entrantes ag={agregado} canal={canal} m={m} {...comunes} />
                <Despues ag={agregado} canal={canal} m={m} comision={datos.comision} onAbrir={abrir} />
            </div>

            <div className="md-g2b">
                <Seguimientos m={m} {...comunes} />
                <PorCanal ag={agregado} />
            </div>

            <PorPais agendas={datos.listas.agendas} canal={canal} onAbrir={abrir} />

            {abierta && (
                <ListaModal lista={abierta.lista} items={datos.listas[abierta.lista] || []} canal={canal} opts={abierta.opts}
                    dias={dias} desde={datos.desde} hasta={datos.hasta} onClose={() => setAbierta(null)} />
            )}
        </div>
    );
}
