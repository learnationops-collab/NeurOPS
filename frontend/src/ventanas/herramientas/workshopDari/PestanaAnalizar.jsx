// Analizar: cómo le fue a un taller. Costo por lead real (gasto ÷ miembros del grupo nuevo) contra el que dice Meta
// (gasto ÷ clics en «unirme»), costo por agenda y por venta, y ROAS de New Cash y total (con señas y cuotas). Abajo,
// el embudo del taller con los conteos del vivo en magenta.
import { useState } from 'react';
import { Bars, Grid, Kpi, Select } from '../../../components/standard';
import { diaCorto } from './useWorkshopDari';

const MAGENTA = 'var(--brand-secondary, #FF3FA4)';
const AZUL = 'var(--ln-info, #3b7dd8)';
const VERDE = 'var(--ln-success, #1f9d6b)';
const ROJO = 'var(--ln-error, #c8433a)';

const usd = (n) => (n == null ? '—' : `US$ ${n.toLocaleString('es', { maximumFractionDigits: n < 100 ? 2 : 0 })}`);
const div = (a, b) => (b > 0 && a != null ? a / b : null);
const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '—');
const veces = (n) => (n == null ? '—' : `${n.toLocaleString('es', { maximumFractionDigits: 1 })}×`);

function elegirPorDefecto(talleres, actual) {
    const hoy = new Date().toISOString().slice(0, 10);
    // El de ahora si ya pasó; si no, el último que ya se dio.
    if (actual.date < hoy) return actual.id;
    return (talleres.find((t) => t.date < hoy) || actual).id;
}

export default function PestanaAnalizar({ talleres, actual }) {
    const [id, setId] = useState(() => elegirPorDefecto(talleres, actual));
    const t = talleres.find((x) => x.id === id) || actual;
    const gasto = t.inversion || 0;
    const grupo = t.whatsapp_leads || 0;
    const roasNuevo = div(t.cash_ventas, gasto);
    const roasTotal = div(t.cash_collected, gasto);
    const embudo = [
        { key: 'clics', label: 'Clics «unirme» (Meta)', value: t.leads || 0, detail: usd(div(gasto, t.leads)), color: AZUL },
        { key: 'grupo', label: 'Entraron al grupo nuevo', value: grupo, detail: usd(div(gasto, grupo)), color: AZUL },
        { key: 'show', label: 'Show up', value: t.show_up || 0, detail: `${pct(t.show_up, grupo)} del grupo`, color: MAGENTA },
        { key: 'pitch', label: 'Al empezar el pitch', value: t.pitch_leads || 0, detail: `${pct(t.pitch_leads, t.show_up)} del vivo`, color: MAGENTA },
        { key: 'final', label: 'Al terminar el pitch', value: t.pitch_final_leads || 0, detail: `${pct(t.pitch_final_leads, t.pitch_leads)} del pitch`, color: MAGENTA },
        { key: 'aplicaron', label: 'Aplicaron', value: t.aplicaciones_form || 0, detail: usd(div(gasto, t.aplicaciones_form)), color: AZUL },
        { key: 'agendaron', label: 'Agendaron', value: t.agendas_exitosas || 0, detail: usd(div(gasto, t.agendas_exitosas)), color: AZUL },
        { key: 'compraron', label: 'Compraron', value: t.sales || 0, detail: usd(div(gasto, t.sales)), color: VERDE },
    ];
    return (
        <div className="wd-col">
            <div className="wd-fila wd-fila--entre">
                <span className="wd-rotulo">Taller del {diaCorto(t.date)} · gasto {usd(gasto)}{t.inversion_de_meta ? ' (de Meta)' : ''}</span>
                <Select size="sm" label="Taller" value={t.id} onChange={(v) => setId(Number(v))}
                    options={talleres.map((x) => ({ value: x.id, label: diaCorto(x.date) }))} />
            </div>
            <Grid variant="kpis" className="wd-kpis">
                <Kpi label="Costo por lead real" value={usd(div(gasto, grupo))}><small>gasto ÷ {grupo} en el grupo nuevo</small></Kpi>
                <Kpi label="Según Meta" value={usd(div(gasto, t.leads))}><small>gasto ÷ {t.leads || 0} clics · entra el {pct(grupo, t.leads)}</small></Kpi>
                <Kpi label="Costo por agenda" value={usd(div(gasto, t.agendas_exitosas))}><small>{t.agendas_exitosas || 0} agendas</small></Kpi>
                <Kpi label="Costo por venta" value={usd(div(gasto, t.sales))}><small>{t.sales || 0} ventas</small></Kpi>
                <Kpi label="ROAS New Cash" value={<span style={{ color: roasNuevo >= 1 ? VERDE : ROJO }}>{veces(roasNuevo)}</span>} valueText={veces(roasNuevo)}>
                    <small>{usd(t.cash_ventas)} en ventas nuevas</small>
                </Kpi>
                <Kpi label="ROAS total" value={<span style={{ color: roasTotal >= 1 ? VERDE : ROJO }}>{veces(roasTotal)}</span>} valueText={veces(roasTotal)}>
                    <small>{usd(t.cash_collected)} con señas y cuotas</small>
                </Kpi>
            </Grid>
            <div className="wd-caja">
                <span className="wd-rotulo">Embudo del taller · <span style={{ color: MAGENTA }}>■</span> anotado en vivo</span>
                <Bars variant="rows" scale="sqrt" items={embudo} label="Embudo del taller" />
            </div>
        </div>
    );
}
