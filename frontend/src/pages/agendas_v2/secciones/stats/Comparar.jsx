// Contra qué se compara el período. Va en la barra porque cambia toda la pantalla: el total, el gráfico y cada
// persona. Con «Desde una fecha», el desplegable queda en su ícono y el día ocupa el
// resto del mismo lugar.

import { Input } from '../../../../components/standard';
import { Sx } from '../../ui/base';
import { aIso, DIAS_ATRAS, medianoche, opcionesComparar, sumarDias } from './periodo';

export default function Comparar({ st, setEst, r, ahora }) {
    const ops = opcionesComparar(r), valor = ops.some(o => o[0] === st.comp) ? st.comp : 'antes', hoy0 = medianoche(ahora);
    return (
        <div className={'est-comp' + (valor === 'rango' ? ' est-comp--dia' : '')}>
            <Sx nav label="Comparar" valor={valor} opciones={ops.map(([v, n]) => ({ v, n, icono: v === 'no' ? 'x' : 'comparar' }))}
                onChange={v => setEst(v === 'rango' ? { comp: v, compDesde: st.compDesde || aIso(sumarDias(r.desde, -r.dias)) } : { comp: v })} />
            {valor === 'rango' && (
                <Input variant="date" type="date" data-nav="" aria-label="Comparar desde" value={st.compDesde} min={aIso(sumarDias(hoy0, -DIAS_ATRAS))} max={aIso(hoy0)}
                    onChange={e => { if (e.target.value) setEst({ compDesde: e.target.value }); }} />
            )}
        </div>
    );
}
