// Las plantillas de WhatsApp: las de Meta, con su estado, y los borradores. Se tocan para verlas o cambiarlas.
import { useState } from 'react';
import { AlertTriangle, GitBranch, LayoutTemplate, Plus, RefreshCw, Reply, Tag } from 'lucide-react';
import { Boton, Grupo, Hueso, Ico, Vacio, plural } from '../../piezas';
import { useBc } from '../contexto';
import { TarjetaNueva, TarjetaPlantilla } from '../partes';

const FILTROS = [['todas', 'Todas'], ['ok', 'Aprobadas'], ['rev', 'En revisión'], ['otras', 'Para corregir']];
const pasa = (f, filtro) => filtro === 'todas' || f.st === filtro || (filtro === 'otras' && ['no', 'bor'].includes(f.st));
let ultimo = 'todas';   // al volver de una, la lista queda como estaba

export default function Plantillas({ barra }) {
    const { fichas: P, irA } = useBc();
    const [filtro, setFiltro] = useState(ultimo);
    const nueva = () => irA({ bc: 'plantillas', pl: 'nueva' });
    const ver = P.fichas.filter((f) => pasa(f, filtro));
    return (
        <>
            <div className="bh fw">
                {barra}
                <Grupo nombre="Estado de la plantilla" ops={FILTROS} valor={filtro} onCambio={(v) => { ultimo = v; setFiltro(v); }} />
                <span className="k-sp" />
                <Boton tono="p" Icono={Plus} onClick={nueva}>Nueva plantilla</Boton>
            </div>
            {!P.listo && (P.error ? <Vacio Icono={RefreshCw} titulo={P.error}><Boton onClick={P.recargar}>Probar de nuevo</Boton></Vacio> : <section className="gp"><Hueso n={6} /></section>)}
            {P.listo && (
                <div className="k-pla">
                    {P.problema && <p className="pr"><Ico de={AlertTriangle} s /><span>Meta no respondió: solo se ven los borradores</span><Boton Icono={RefreshCw} onClick={P.recargar}>Probar de nuevo</Boton></p>}
                    <section className="gp sc">
                        {ver.map((f) => (
                            <TarjetaPlantilla key={f.id} f={f} onClick={() => irA({ bc: 'plantillas', pl: f.id })}>
                                <span className="f fw t2 sm k-pie">
                                    {f.mot && <span className="wa k-todo">{f.mot}</span>}
                                    <span>{f.cat}</span>
                                    <span className="f" data-tip={plural(f.bt.length, 'botón', 'botones')}><Ico de={Reply} s />{f.bt.length}</span>
                                    <span className="f" data-tip={`En ${plural(P.usos[f.n] || 0, 'flujo')}`}><Ico de={GitBranch} s />{P.usos[f.n] || 0}</span>
                                    {f.st !== 'bor' && P.etiquetas[f.n]?.length > 0 && <span className="f el"><Ico de={Tag} s /><span className="el">{P.etiquetas[f.n].join(', ')}</span></span>}
                                </span>
                            </TarjetaPlantilla>
                        ))}
                        {!ver.length && filtro !== 'todas' && <Vacio Icono={LayoutTemplate} titulo={{ ok: 'Ninguna aprobada todavía', rev: 'Meta no está revisando ninguna', otras: 'No hay nada para corregir' }[filtro]} />}
                        <TarjetaNueva Icono={Plus} texto="Nueva plantilla" onClick={nueva} />
                    </section>
                </div>
            )}
        </>
    );
}
