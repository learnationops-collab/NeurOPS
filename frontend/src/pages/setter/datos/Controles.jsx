// Los controles de Mis datos: el Filtro (el bloque estándar, el mismo del Inbox) con período y canal, y Comparar.
import { useEffect, useRef, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { Button, Chip, FilterGroup, FilterMenu, FilterOptions, Input } from '../../../components/standard';
import useEnPantalla from '../../../components/ui/useEnPantalla';
import { PERIODOS, contar, textoRango } from './calculos';

export const CANALES = [{ value: 'anuncios', label: 'Anuncios', color: 'var(--md-info)' }, { value: 'inbound', label: 'Inbound', color: 'var(--md-inb)' }];
export const FILTRO_VACIO = { periodo: 'mes', desde: '', hasta: '', canal: null };

export function Filtro({ filtro, onCambiar, ag, desde, hasta }) {
    const [sec, setSec] = useState('periodo');
    const cambiar = (parte) => onCambiar({ ...filtro, ...parte });
    const per = PERIODOS.find((p) => p.value === filtro.periodo);
    const textoPer = filtro.periodo === 'rango' ? textoRango(desde, hasta) : per.label;
    const canal = CANALES.find((c) => c.value === filtro.canal);
    const summary = [
        filtro.periodo !== 'mes' && { key: 'periodo', text: textoPer, onRemove: () => cambiar({ periodo: 'mes' }) },
        canal && { key: 'canal', text: canal.label, onRemove: () => cambiar({ canal: null }) },
    ].filter(Boolean);
    const entrantes = ag ? contar(ag, 'entrantes', filtro.canal) : null;
    return (
        <FilterMenu count={entrantes} active={summary.length} summary={summary} section={sec} onSection={setSec}
            tip={`Filtro|${textoRango(desde, hasta)}${canal ? ` · ${canal.label.toLowerCase()}` : ''}`}
            sections={[
                { key: 'periodo', label: 'Período', value: textoPer },
                { key: 'canal', label: 'Canal', value: canal?.label || '', count: canal ? 1 : 0 },
            ]}
            onClear={() => onCambiar(FILTRO_VACIO)}
            footer={entrantes != null ? `${entrantes} entrantes · ${textoRango(desde, hasta)}` : null}>
            {sec === 'periodo' ? (
                <FilterGroup title="Período" help="Lo que pasó esos días en tus conversaciones del Inbox.">
                    <FilterOptions required value={filtro.periodo} options={PERIODOS} onChange={(v) => cambiar({ periodo: v, desde: filtro.desde || desde, hasta: filtro.hasta || hasta })} />
                    {filtro.periodo === 'rango' && (
                        <div className="md-fechas">
                            <Input variant="date" type="date" aria-label="Desde" value={filtro.desde || desde} onChange={(e) => cambiar({ desde: e.target.value })} />
                            <span className="md-vs">a</span>
                            <Input variant="date" type="date" aria-label="Hasta" value={filtro.hasta || hasta} onChange={(e) => cambiar({ hasta: e.target.value })} />
                        </div>
                    )}
                </FilterGroup>
            ) : (
                <FilterGroup title="Canal" help="Por dónde entró la conversación. Sin elegir, los dos. Las bienvenidas no se separan.">
                    <FilterOptions value={filtro.canal} onChange={(v) => cambiar({ canal: v })}
                        options={CANALES.map((c) => ({ ...c, count: ag ? contar(ag, 'entrantes', c.value) : null }))} />
                </FilterGroup>
            )}
        </FilterMenu>
    );
}

export function Comparar({ valor, setters, onElegir }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const pop = useEnPantalla();
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);
    const elegir = (v) => { onElegir(v); setAbierto(false); };
    return (
        <div className="md-cmp" ref={caja}>
            <Button icon={<GitCompareArrows size={15} aria-hidden="true" />} aria-expanded={abierto} aria-haspopup="menu"
                onClick={() => setAbierto((a) => !a)}>Comparar</Button>
            {abierto && (
                <div className="md-cmp-pop" ref={pop} role="menu">
                    <span className="md-cmp-t">Comparar con</span>
                    <button type="button" role="menuitem" className={`md-op${valor === 'anterior' ? ' md-op--on' : ''}`} onClick={() => elegir('anterior')}>
                        <span className="md-op-ic">↺</span><span><b>Período anterior</b><small>El mismo largo, justo antes</small></span>
                    </button>
                    <div className={`md-op${valor && !['anterior', 'equipo'].includes(valor) ? ' md-op--on' : ''}`}>
                        <span className="md-op-ic">👤</span>
                        <span><b>Otro setter</b><small>Número por número, el mismo período</small>
                            <span className="md-op-setters">
                                {setters.length ? setters.map((s) => (
                                    <Chip key={s.id} as="button" subtle role="menuitem" color="var(--md-cmp)" aria-pressed={String(valor) === String(s.id)}
                                        onClick={() => elegir(String(s.id))}>{s.nombre}</Chip>
                                )) : <small>No hay otros setters activos.</small>}
                            </span>
                        </span>
                    </div>
                    <button type="button" role="menuitem" className={`md-op${valor === 'equipo' ? ' md-op--on' : ''}`} onClick={() => elegir('equipo')}>
                        <span className="md-op-ic">≈</span><span><b>Promedio del equipo</b><small>El promedio de los setters activos</small></span>
                    </button>
                </div>
            )}
        </div>
    );
}
