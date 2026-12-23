import { useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../../../components/standard';
import Panel from '../tabla/Panel';
import { COMPARAR, RANGOS, dia, diasEntre, fechasDe, haceDias, rotuloDe, textoDe } from './periodos';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function Mes({ inicio, marca, onDia, onPasar }) {
    const [y, m] = [inicio.getFullYear(), inicio.getMonth()];
    const dias = new Date(y, m + 1, 0).getDate();
    const hoy = haceDias(0);
    return (
        <div className="prd-mes">
            <b>{MESES[m]} <span>{y}</span></b>
            <div>
                {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((x) => <small key={x}>{x}</small>)}
                {Array.from({ length: (inicio.getDay() + 6) % 7 }, (_, i) => <span key={`v${i}`} />)}
                {Array.from({ length: dias }, (_, i) => {
                    const f = dia(new Date(y, m, i + 1));
                    const en = marca.a && f >= marca.a && f <= (marca.b || marca.a);
                    return <button key={f} type="button" disabled={f > hoy} aria-label={textoDe(f, f)} aria-pressed={!!en} data-punta={f === marca.a || f === marca.b || undefined} data-hoy={f === hoy || undefined}
                        onClick={() => onDia(f)} onMouseEnter={() => onPasar(f)}>{i + 1}</button>;
                })}
            </div>
        </div>
    );
}

function Cuerpo({ valor, onCambio, cerrar }) {
    const [marca, setMarca] = useState(() => { const p = fechasDe(valor); return { a: p?.desde || '', b: p?.hasta || '' }; });
    const [pasa, setPasa] = useState('');
    const [atras, setAtras] = useState(1); // cuántos meses atrás está el de la izquierda
    const hoy = new Date();
    const elegirDia = (f) => setMarca((x) => (!x.a || x.b ? { a: f, b: '' } : f < x.a ? { a: f, b: x.a } : { a: x.a, b: f }));
    // Mientras se elige el último día, el tramo se ve al pasar el mouse.
    const vista = marca.a && !marca.b && pasa ? { a: pasa < marca.a ? pasa : marca.a, b: pasa < marca.a ? marca.a : pasa } : marca;
    const listo = marca.a && marca.b;
    const aplicar = () => {
        const igual = RANGOS.find(([id]) => { const p = fechasDe({ rango: id }); return p && p.desde === marca.a && p.hasta === marca.b; });
        onCambio(igual ? { rango: igual[0] } : { rango: 'custom', desde: marca.a, hasta: marca.b }); cerrar();
    };
    return (
        <div className="prd-cal">
            <div className="prd-cal__rapidos">
                {RANGOS.map(([id, t]) => <button key={id} type="button" aria-pressed={valor.rango === id} onClick={() => { onCambio({ rango: id }); cerrar(); }}>{t}</button>)}
            </div>
            <div className="prd-cal__der">
                <div className="prd-cal__nav">
                    <button type="button" aria-label="Mes anterior" onClick={() => setAtras((n) => n + 1)}><ChevronLeft size={15} aria-hidden="true" /></button>
                    <button type="button" aria-label="Mes siguiente" disabled={atras <= 1} onClick={() => setAtras((n) => n - 1)}><ChevronRight size={15} aria-hidden="true" /></button>
                </div>
                <div className="prd-cal__meses">
                    {[atras, atras - 1].map((n) => <Mes key={n} inicio={new Date(hoy.getFullYear(), hoy.getMonth() - n, 1)} marca={vista} onDia={elegirDia} onPasar={setPasa} />)}
                </div>
                <div className="prd-cal__comp">
                    <span>Comparar</span>
                    {COMPARAR.filter(([id]) => !(id === 'anterior' && valor.rango === 'max')).map(([id, t]) => <button key={id} type="button" aria-pressed={valor.comp === id} onClick={() => onCambio({ comp: id })}>{t}</button>)}
                </div>
                <footer>
                    <span>{!marca.a ? 'Tocá el primer día' : !marca.b ? 'Ahora tocá el último día' : `${textoDe(marca.a, marca.b)} · ${diasEntre(marca.a, marca.b)} ${diasEntre(marca.a, marca.b) === 1 ? 'día' : 'días'}`}</span>
                    <Button variant="primary" disabled={!listo} onClick={aplicar}>Aplicar</Button>
                </footer>
            </div>
        </div>
    );
}

/** El período de las métricas: los rápidos, un calendario de dos meses y contra qué se compara. */
export default function Periodo({ valor, onCambio }) {
    return (
        <Panel titulo="Período" ancho={680}
            boton={(p) => <Button size="md" className="prd-nuevo" icon={<Calendar size={15} aria-hidden="true" />} {...p}>{rotuloDe(valor)}<ChevronDown size={14} aria-hidden="true" /></Button>}>
            {(cerrar) => <Cuerpo valor={valor} onCambio={onCambio} cerrar={cerrar} />}
        </Panel>
    );
}
